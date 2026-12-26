"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { removeFromTask } from "@/db/tools/taskMembers/removeFromTask";
import type { taskAssignments } from "@/db/schema";

const zRemoveFromTask = z.object({
    projectId: z.uuid(),
    taskNo: z.uuid(),
    memberId: z.uuid(),
});

type RemoveFromTaskInput = z.input<typeof zRemoveFromTask>;
type FieldErrors = Partial<Record<keyof RemoveFromTaskInput, string[]>>;

export type RemoveFromTaskResult =
    | { ok: true; res: typeof taskAssignments.$inferSelect }
    | { ok: false; res: "unauthorized" | "not_assigned" | FieldErrors };

export async function removeFromTaskAction(input: RemoveFromTaskInput): Promise<RemoveFromTaskResult> {
    const parsed = zRemoveFromTask.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, memberId } = parsed.data;

    if (!(await authorize("project:unassign-task", projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const removed = await removeFromTask([parsed.data]);
    const [row] = removed.res;
    if (!row) {
        return { ok: false, res: "not_assigned" };
    }

    updateTag(`project:${projectId}:task-assignments`);
    updateTag(`member:${memberId}:task-assignments`);

    return { ok: true, res: row };
}
