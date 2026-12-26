"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { appendCheckIn } from "@/db/tools/checkIns/appendCheckIn";
import type { checkIns } from "@/db/schema";

// blank text is nothing to add
const zOptionalText = z.string().trim().optional().transform((s) => s || null);

const zAppendCheckIn = z.object({
    projectId: z.uuid(),
    id: z.uuid(),
    report: zOptionalText,
    blockers: zOptionalText,
});

type AppendCheckInInput = z.input<typeof zAppendCheckIn>;
type FieldErrors = Partial<Record<keyof AppendCheckInInput, string[]>>;

export type AppendCheckInResult =
    | { ok: true; res: typeof checkIns.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "nothing_to_update"
            | "check_in_not_found"
            | FieldErrors;
      };

// adds "Added later: …" to a sent check-in's report or blockers
export async function appendCheckInAction(input: AppendCheckInInput): Promise<AppendCheckInResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zAppendCheckIn.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    // the same people who send check-ins: the PM, or e-board
    if (!(await authorize("project:check-in", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const appended = await appendCheckIn(parsed.data);
    if (!appended.ok) {
        return { ok: false, res: appended.res };
    }

    updateTag(`project:${parsed.data.projectId}:check-ins`);

    return { ok: true, res: appended.res };
}
