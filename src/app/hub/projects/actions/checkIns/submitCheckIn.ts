"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { auth } from "@/auth";
import { authorize } from "@/lib/auth";
import { submitCheckIn } from "@/db/tools/checkIns/submitCheckIn";
import { zDoneItem } from "@/db/tools/types/doneItem";
import { checkInStatus, type checkIns } from "@/db/schema";

// blank text is stored as null
const zOptionalText = z.string().trim().optional().transform((s) => s || null);

const zSubmitCheckIn = z.object({
    projectId: z.uuid(),
    status: z.enum(checkInStatus.enumValues, "Pick how it's going"),
    report: zOptionalText,
    blockers: zOptionalText,
    // "2026-12-18", as a date input gives it
    lastClientContact: z.iso.date("Last client contact is required"),
    // which of the suggested done items to keep; the tool rebuilds them from the database
    keep: z.array(zDoneItem.pick({ kind: true, id: true })).max(500).default([]),
});

type SubmitCheckInInput = z.input<typeof zSubmitCheckIn>;
type FieldErrors = Partial<Record<keyof SubmitCheckInInput, string[]>>;

export type SubmitCheckInResult =
    | { ok: true; res: typeof checkIns.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "project_not_found"
            | "project_not_ongoing"
            | "sow_not_signed"
            | "client_contact_in_future"
            | "check_in_exists"
            | FieldErrors;
      };

export async function submitCheckInAction(input: SubmitCheckInInput): Promise<SubmitCheckInResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zSubmitCheckIn.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    // the PM, or e-board
    if (!(await authorize("project:check-in", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }
    // authorize passed, so there is a session
    const authorId = (await auth())!.user.memberId;

    const submitted = await submitCheckIn({ ...parsed.data, authorId });
    if (!submitted.ok) {
        return { ok: false, res: submitted.res };
    }

    updateTag(`project:${parsed.data.projectId}:check-ins`);

    return { ok: true, res: submitted.res };
}
