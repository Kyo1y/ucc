"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { markSowReady } from "@/db/tools/sow/markSowReady";
import type { sow } from "@/db/schema";

const zMarkSowReady = z.object({
    projectId: z.uuid(),
});

type MarkSowReadyInput = z.input<typeof zMarkSowReady>;
type FieldErrors = Partial<Record<keyof MarkSowReadyInput, string[]>>;

export type MarkSowReadyResult =
    | { ok: true; res: typeof sow.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_draft"
            // the SOW isn't complete yet: the first check that failed
            | "missing_exec_director"
            | "missing_director_ga"
            | "missing_exec_manager"
            | "missing_client_goals"
            | "missing_student_goals"
            | "missing_client_responsibilities"
            | "missing_client_sync"
            | "missing_team_sync"
            | "exec_director_not_active_eboard"
            | "director_ga_not_active_eboard"
            | "exec_manager_not_active_eboard"
            | "missing_project_manager"
            | "missing_milestones"
            | "milestone_without_deliverables"
            | "milestone_missing_description"
            | "deliverable_missing_description"
            | FieldErrors;
      };

export async function markSowReadyAction(input: MarkSowReadyInput): Promise<MarkSowReadyResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zMarkSowReady.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    // the PM or e-board, same as editing the SOW
    if (!(await authorize("project:sow", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const ready = await markSowReady(parsed.data);
    if (!ready.ok) {
        return { ok: false, res: ready.res };
    }

    // the SOW's status changed, and with it who can edit it
    updateTag(`project:${parsed.data.projectId}:sow`);

    return { ok: true, res: ready.res };
}
