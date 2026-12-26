"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { updateSow } from "@/db/tools/sow/updateSow";
import type { sow } from "@/db/schema";
import { WEEKDAYS, toIcal, weekdayOf } from "@/lib/meetingSchedule";

// a bullet list: every item must have text
const zBullets = z.array(z.string().trim().min(1, "A bullet can't be empty"));
// a picked e-board member; null clears the field
const zMemberId = z.uuid().nullable();

// a recurring meeting; stored as an RFC 5545 string
const zSchedule = z.object({
    firstDate: z.iso.date(),
    time: z.iso.time({ precision: -1 }), // HH:MM
    minutes: z.int().min(5).max(480),
    days: z.array(z.enum(WEEKDAYS)).min(1, "Pick at least one day"),
    interval: z.union([z.literal(1), z.literal(2)]),
})
    // otherwise the first meeting wouldn't follow its own repeat rule
    .refine((s) => s.days.includes(weekdayOf(s.firstDate)), "The first meeting must fall on one of the days")
    .transform(toIcal);

// every field except projectId is optional: send only what changed
const zUpdateSow = z.object({
    projectId: z.uuid(),
    execManager: zMemberId.optional(),
    directorGa: zMemberId.optional(),
    execDirector: zMemberId.optional(),
    // an empty input means no advisor
    advisor: z.string().trim().transform((s) => s || null).optional(),
    clientGoals: zBullets.optional(),
    studentGoals: zBullets.optional(),
    clientResponsibilities: zBullets.optional(),
    clientSync: zSchedule.optional(),
    teamSync: zSchedule.optional(),
});

type UpdateSowInput = z.input<typeof zUpdateSow>;
type FieldErrors = Partial<Record<keyof UpdateSowInput, string[]>>;

export type UpdateSowResult =
    | { ok: true; res: typeof sow.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_draft"
            | "member_not_found"
            | "same_person_twice"
            | "nothing_to_update"
            | FieldErrors;
      };

export async function updateSowAction(input: UpdateSowInput): Promise<UpdateSowResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zUpdateSow.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    if (!(await authorize("project:sow", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const updated = await updateSow(parsed.data);
    if (!updated.ok) {
        return { ok: false, res: updated.res };
    }

    // the cached SOW read for this project will use this tag
    updateTag(`project:${parsed.data.projectId}:sow`);

    return { ok: true, res: updated.res };
}
