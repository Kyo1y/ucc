"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { auth } from "@/auth";
import { authorize } from "@/lib/auth";
import { listAllProjects } from "@/lib/projects";
import { getFile } from "@/db/tools/drive/getFile";
import { trashFile } from "@/db/tools/drive/trashFile";
import { createFile } from "@/db/tools/files/createFile";
import { attachSignedSow } from "@/db/tools/sow/signedSow/attachSignedSow";
import type { sow } from "@/db/schema";

const MAX_SIGNED_SOW_BYTES = 10 * 1024 * 1024;
// session URLs from createUploadUrl look like this; anything else must not be fetched by the server
const UPLOAD_URL_PREFIX = "https://www.googleapis.com/upload/drive/v3/files?";

const zFinishSignedSowUpload = z.object({
    projectId: z.uuid(),
    // the URL startSignedSowUploadAction returned
    uploadUrl: z.string().startsWith(UPLOAD_URL_PREFIX),
    // the size the upload was started with
    sizeBytes: z.int().min(1).max(MAX_SIGNED_SOW_BYTES),
});

type FinishSignedSowUploadInput = z.input<typeof zFinishSignedSowUpload>;
type FieldErrors = Partial<Record<keyof FinishSignedSowUploadInput, string[]>>;

export type FinishSignedSowUploadResult =
    | { ok: true; res: typeof sow.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "upload_incomplete"
            | "invalid_file"
            | "project_not_found"
            | "sow_not_found"
            | "sow_not_ready"
            | "sow_already_signed"
            | "file_already_exists"
            | "drive_error"
            | FieldErrors;
      };

// thrown inside the transaction so it rolls back, carrying the tool's error out
class Rollback {
    constructor(readonly res: string) {}
}

export async function finishSignedSowUploadAction(input: FinishSignedSowUploadInput): Promise<FinishSignedSowUploadResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zFinishSignedSowUpload.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, uploadUrl, sizeBytes } = parsed.data;

    // the PM or e-board, same as starting the upload
    if (!(await authorize("project:sow", projectId))) {
        return { ok: false, res: "unauthorized" };
    }
    // authorize passed, so there is a session
    const uploadedBy = (await auth())!.user.memberId;

    // the browser can't read Google's reply (CORS), so ask Google how the upload went:
    // an empty PUT asking for the status answers 200 with the file once it's complete, 308 before
    const status = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Range": `bytes */${sizeBytes}` },
        body: "",
    });
    if (status.status === 308) return { ok: false, res: "upload_incomplete" };
    if (!status.ok) return { ok: false, res: "drive_error" };
    const { id: driveFileId } = (await status.json()) as { id: string };

    // Drive's own details, not the browser's: where the file is, what it is, how big
    const file = await getFile({ action: "getFile", issuedAt: Date.now(), fileId: driveFileId });
    if (!file.ok) return { ok: false, res: "drive_error" };
    const details = file.res as {
        name: string; mimeType: string; size: number | null; parents: string[]; webViewLink: string; trashed: boolean;
    };

    const project = (await listAllProjects()).find((p) => p.id === projectId);
    if (!project) return { ok: false, res: "project_not_found" };

    const drop = () => trashFile({ action: "trash", issuedAt: Date.now(), fileId: driveFileId });

    // the session URL could point to any upload; only accept this project's signed SOW
    if (
        !project.driveFolderId || !details.parents.includes(project.driveFolderId) || details.trashed ||
        details.mimeType !== "application/pdf" || !details.size || details.size > MAX_SIGNED_SOW_BYTES
    ) {
        await drop();
        return { ok: false, res: "invalid_file" };
    }

    // the file row and the SOW link are saved together or not at all
    try {
        const signed = await db.transaction(async (tx) => {
            const created = await createFile({
                scope: "sow",
                projectId,
                url: details.webViewLink,
                driveFileId,
                name: details.name,
                mimeType: details.mimeType,
                sizeBytes: details.size,
                uploadedBy,
            }, tx);
            if (!created.ok) throw new Rollback(created.res);

            const attached = await attachSignedSow({ projectId, fileId: created.res.id }, tx);
            if (!attached.ok) throw new Rollback(attached.res);
            return attached.res as typeof sow.$inferSelect;
        });

        updateTag(`project:${projectId}:sow`);
        updateTag(`project:${projectId}:files`);
        updateTag(`member:${uploadedBy}:uploaded-files`);
        return { ok: true, res: signed };
    } catch (e) {
        // already saved by an earlier finish of the same upload (e.g. a double click): keep it
        if (e instanceof Rollback && e.res === "file_already_exists") {
            return { ok: false, res: "file_already_exists" };
        }
        // nothing was saved, so the Drive file belongs to nothing
        await drop();
        if (e instanceof Rollback) {
            return { ok: false, res: e.res as "sow_not_found" | "sow_not_ready" | "sow_already_signed" };
        }
        throw e;
    }
}
