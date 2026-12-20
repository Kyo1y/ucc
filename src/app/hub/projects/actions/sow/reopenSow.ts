"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { reopenSow } from "@/db/tools/sow/reopenSow";
import { trashFile } from "@/db/tools/drive/trashFile";
import type { sow } from "@/db/schema";

const zReopenSow = z.object({
    projectId: z.uuid(),
});

type ReopenSowInput = z.input<typeof zReopenSow>;
type FieldErrors = Partial<Record<keyof ReopenSowInput, string[]>>;

export type ReopenSowResult =
    | { ok: true; res: typeof sow.$inferSelect }
    | {
        ok: false;
        res: "unauthorized" | "sow_not_found" | "sow_already_draft" | FieldErrors;
      };

// ready → draft, so the SOW can be edited again. Works before and after the
// signed copy is uploaded: if there is one, its row goes and its Drive file is
// trashed. The client sends only the project; the file comes from the SOW
// itself, so nobody can get another file trashed through this
export async function reopenSowAction(input: ReopenSowInput): Promise<ReopenSowResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zReopenSow.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId } = parsed.data;

    // the PM or e-board, the same people who mark it ready
    if (!(await authorize("project:sow", projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const reopened = await reopenSow({ projectId });
    if (!reopened.ok) {
        return { ok: false, res: reopened.res };
    }
    const signedFile = reopened.res.signedFile as { driveFileId: string | null; uploadedBy: string | null } | null;

    // the row is gone, so now trash the Drive file; skipped when there was no
    // signed copy (still at "mark ready") or it was a pasted link. A failed trash
    // leaves an orphan in Drive but must not fail the reopen that already happened
    if (signedFile?.driveFileId) {
        const trashed = await trashFile({ action: "trash", issuedAt: Date.now(), fileId: signedFile.driveFileId })
            .catch((e: unknown) => ({ ok: false, res: e }));
        if (!trashed.ok) {
            console.error("Trashing the reopened SOW's signed copy failed", trashed.res);
        }
    }

    // the SOW is editable again and has no signed copy
    updateTag(`project:${projectId}:sow`);
    if (signedFile) {
        updateTag(`project:${projectId}:files`);
        if (signedFile.uploadedBy) updateTag(`member:${signedFile.uploadedBy}:uploaded-files`);
    }
    // an ongoing project went back to open; the project lists hold its status
    updateTag("projects");

    return { ok: true, res: reopened.res.sow };
}
