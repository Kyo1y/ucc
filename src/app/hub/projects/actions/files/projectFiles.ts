"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize, getCurrentMember } from "@/lib/auth";
import { listAllProjects } from "@/lib/projects";
import { createFile } from "@/db/tools/files/createFile";
import { createUploadUrl } from "@/db/tools/drive/uploadFile";
import { getFile } from "@/db/tools/drive/getFile";
import { trashFile } from "@/db/tools/drive/trashFile";
import type { files } from "@/db/schema";

const project = z.object({ projectId: z.uuid() });
const zTarget = z.discriminatedUnion("scope", [
    project.extend({ scope: z.literal("project") }),
    project.extend({ scope: z.literal("milestone"), milestoneId: z.uuid() }),
    project.extend({ scope: z.literal("deliverable"), milestoneId: z.uuid(), deliverableId: z.uuid() }),
    project.extend({ scope: z.literal("task"), taskNo: z.uuid() }),
]);

export type ProjectFileTarget = z.input<typeof zTarget>;
type FileResult = { ok: true; res: typeof files.$inferSelect } | { ok: false; res: unknown };

const zLink = z.object({
    target: zTarget,
    name: z.string().trim().min(1, "A name is required"),
    url: z.url().refine((url) => /^https?:\/\//.test(url), "Enter an HTTP or HTTPS link"),
});
const zUpload = z.object({
    target: zTarget,
    fileName: z.string().trim().min(1),
    mimeType: z.string().min(1),
    sizeBytes: z.int().positive(),
});
const zFinish = z.object({
    target: zTarget,
    uploadUrl: z.string().startsWith("https://www.googleapis.com/upload/drive/v3/files?"),
    sizeBytes: z.int().positive(),
});

async function canUpload(target: ProjectFileTarget) {
    return target.scope === "task"
        ? authorize("project:task-upload", target.projectId, target.taskNo)
        : authorize("project:wide-upload", target.projectId);
}

async function ongoingProject(id: string) {
    return (await listAllProjects()).find((p) => p.id === id && p.status === "ongoing");
}

function invalidate(projectId: string, uploadedBy: string) {
    updateTag(`project:${projectId}:files`);
    updateTag(`member:${uploadedBy}:uploaded-files`);
}

export async function addProjectLinkAction(input: z.input<typeof zLink>): Promise<FileResult> {
    const parsed = zLink.safeParse(input);
    if (!parsed.success) return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    const { target, name, url } = parsed.data;
    if (!(await canUpload(target))) return { ok: false, res: "unauthorized" };
    if (!(await ongoingProject(target.projectId))) return { ok: false, res: "project_not_ongoing" };

    const uploadedBy = (await getCurrentMember())!.id;
    const created = await createFile({ ...target, name, url, uploadedBy });
    if (!created.ok) return { ok: false, res: created.res };
    invalidate(target.projectId, uploadedBy);
    return { ok: true, res: created.res };
}

export async function startProjectUploadAction(input: z.input<typeof zUpload>): Promise<{ ok: true; res: string } | { ok: false; res: unknown }> {
    const parsed = zUpload.safeParse(input);
    if (!parsed.success) return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    const { target, fileName, mimeType, sizeBytes } = parsed.data;
    if (!(await canUpload(target))) return { ok: false, res: "unauthorized" };

    // An ongoing project already has a Drive folder from its signed SOW.
    const project = await ongoingProject(target.projectId);
    if (!project) return { ok: false, res: "project_not_ongoing" };
    if (!project.driveFolderId) return { ok: false, res: "drive_error" };
    const upload = await createUploadUrl({
        action: "upload", issuedAt: Date.now(), folderId: project.driveFolderId, fileName, mimeType, sizeBytes,
    });
    return upload.ok ? { ok: true, res: upload.res } : { ok: false, res: "drive_error" };
}

export async function finishProjectUploadAction(input: z.input<typeof zFinish>): Promise<FileResult> {
    const parsed = zFinish.safeParse(input);
    if (!parsed.success) return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    const { target, uploadUrl, sizeBytes } = parsed.data;
    if (!(await canUpload(target))) return { ok: false, res: "unauthorized" };
    const project = await ongoingProject(target.projectId);
    if (!project) return { ok: false, res: "project_not_ongoing" };

    const status = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Range": `bytes */${sizeBytes}` },
        body: "",
    });
    if (status.status === 308) return { ok: false, res: "upload_incomplete" };
    if (!status.ok) return { ok: false, res: "drive_error" };
    const { id: driveFileId } = await status.json() as { id: string };

    const result = await getFile({ action: "getFile", issuedAt: Date.now(), fileId: driveFileId });
    if (!result.ok) return { ok: false, res: "drive_error" };
    const file = result.res as { name: string; mimeType: string; size: number | null; parents: string[]; webViewLink?: string; trashed: boolean };
    // Accept only an actual upload into this project's folder.
    if (!project.driveFolderId || !file.parents.includes(project.driveFolderId) || file.trashed ||
        file.size !== sizeBytes || !file.mimeType || !file.name) {
        return { ok: false, res: "invalid_project_file" };
    }

    const uploadedBy = (await getCurrentMember())!.id;
    const created = await createFile({
        ...target,
        driveFileId,
        name: file.name,
        url: file.webViewLink || `https://drive.google.com/open?id=${encodeURIComponent(driveFileId)}`,
        mimeType: file.mimeType,
        sizeBytes,
        uploadedBy,
    });
    if (!created.ok) {
        // A retry can point to a file already attached by an earlier successful finish.
        if (created.res !== "file_already_exists") {
            await trashFile({ action: "trash", issuedAt: Date.now(), fileId: driveFileId });
        }
        return { ok: false, res: created.res };
    }
    invalidate(target.projectId, uploadedBy);
    return { ok: true, res: created.res };
}
