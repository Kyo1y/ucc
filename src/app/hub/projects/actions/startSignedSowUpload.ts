"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { getProjectSow } from "@/lib/sow";
import { listAllProjects, listProjectMembers } from "@/lib/projects";
import { listMembers } from "@/lib/members";
import { createProjectFolder } from "@/db/tools/drive/createProjectFolder";
import { updateProject } from "@/db/tools/projects/updateProject";
import { shareFile } from "@/db/tools/drive/shareFile";
import { updateMember } from "@/db/tools/members/updateMember";
import { createUploadUrl } from "@/db/tools/drive/uploadFile";

const MAX_SIGNED_SOW_BYTES = 10 * 1024 * 1024;

// what the browser knows about the picked file; the bytes go straight to Google afterwards
const zStartSignedSowUpload = z.object({
    projectId: z.uuid(),
    fileName: z.string().trim().min(1, "The file needs a name"),
    // a string in the input type, since that's what a browser File gives
    mimeType: z.string().refine((t) => t === "application/pdf", "The signed SOW must be a PDF"),
    sizeBytes: z.int().min(1, "The file is empty").max(MAX_SIGNED_SOW_BYTES, "The signed SOW must be 10 MB or smaller"),
});

type StartSignedSowUploadInput = z.input<typeof zStartSignedSowUpload>;
type FieldErrors = Partial<Record<keyof StartSignedSowUploadInput, string[]>>;

export type StartSignedSowUploadResult =
    // the resumable upload URL to PUT the file to
    | { ok: true; res: string }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_ready"
            | "sow_already_signed"
            | "project_not_found"
            | "drive_error"
            | FieldErrors;
      };

export async function startSignedSowUploadAction(input: StartSignedSowUploadInput): Promise<StartSignedSowUploadResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zStartSignedSowUpload.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, fileName, mimeType, sizeBytes } = parsed.data;

    // the PM or e-board, same as editing the SOW
    if (!(await authorize("project:sow", projectId))) {
        return { ok: false, res: "unauthorized" };
    }
    
    // fail before the upload, not after it; the finish action checks again in its transaction
    const sow = await getProjectSow(projectId);
    if (!sow) return { ok: false, res: "sow_not_found" };
    if (sow.status !== "ready") return { ok: false, res: "sow_not_ready" };
    if (sow.signedFileId) return { ok: false, res: "sow_already_signed" };

    // the project's Drive folder is created on its first upload
    const project = (await listAllProjects()).find((p) => p.id === projectId);
    if (!project) return { ok: false, res: "project_not_found" };
    let folderId = project.driveFolderId;
    if (!folderId) {
        const folder = await createProjectFolder({
            action: "createProjectFolder",
            issuedAt: Date.now(),
            projectId,
            projectName: project.name,
        });
        if (!folder.ok) return { ok: false, res: "drive_error" };
        folderId = folder.res as string;

        const saved = await updateProject({ id: projectId, driveFolderId: folderId });
        if (!saved.ok) return { ok: false, res: "project_not_found" };
        // listAllProjects is cached under this tag and now has a folder id
        updateTag("projects");

        // everyone on the project can read the folder, so every file added later is readable by them too
        // PMs and analysts are project members; the SOW's e-board people can't be, so they come from the SOW
        const [projectMembers, allMembers] = await Promise.all([listProjectMembers(projectId), listMembers()]);
        const sowPeopleIds = [sow.execManager, sow.directorGa, sow.execDirector];
        const team = [
            ...projectMembers.map((m) => ({ memberId: m.memberId, email: m.email })),
            ...allMembers.filter((m) => sowPeopleIds.includes(m.id)).map((m) => ({ memberId: m.id, email: m.email })),
        ];
        if (team.length > 0) {
            const shared = await shareFile({
                action: "share",
                issuedAt: Date.now(),
                fileId: folderId,
                scope: "reader",
                emails: team.map((m) => m.email),
            });
            // a missing share doesn't block the upload; performRequest logs a failed request,
            // and Apps Script reports each email that couldn't be added
            const results = shared.ok
                ? (shared.res as ({ ok: true; res: { email: string; permissionId: string } } | { ok: false; res: unknown })[])
                : [];
            const failed = results.filter((r) => !r.ok);
            if (failed.length > 0) console.error("Sharing the project folder failed for", failed);

            // Drive gives a person the same permission id on every file; it's needed later to change or remove access
            await Promise.all(results.filter((r) => r.ok).map((r) => {
                const member = team.find((m) => m.email === r.res.email);
                return member && updateMember({ id: member.memberId, googlePermissionId: r.res.permissionId });
            }));
        }
    }

    const upload = await createUploadUrl({
        action: "upload",
        issuedAt: Date.now(),
        folderId,
        fileName,
        mimeType,
        sizeBytes,
    });
    if (!upload.ok) return { ok: false, res: "drive_error" };

    return { ok: true, res: upload.res };
}
