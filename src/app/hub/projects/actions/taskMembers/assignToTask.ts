"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { assignToTask } from "@/db/tools/taskMembers/assignToTask";
import type { taskAssignments } from "@/db/schema";

const zAssignToTask = z.object({
    projectId: z.uuid(),
    taskNo: z.uuid(),
    memberId: z.uuid(),
});

type AssignToTaskInput = z.input<typeof zAssignToTask>;
type FieldErrors = Partial<Record<keyof AssignToTaskInput, string[]>>;

export type AssignToTaskResult =
    | { ok: true; res: typeof taskAssignments.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "task_not_found"
            | "member_not_in_project"
            | "project_not_found"
            | "already_assigned"
            | FieldErrors;
      };

export async function assignToTaskAction(input: AssignToTaskInput): Promise<AssignToTaskResult> {
    const parsed = zAssignToTask.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, memberId } = parsed.data;

    if (!(await authorize("project:assign-task", projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const assigned = await assignToTask([parsed.data]);
    if (!assigned.ok) {
        return { ok: false, res: assigned.res };
    }
    const [row] = assigned.res;
    if (!row) {
        return { ok: false, res: "already_assigned" };
    }

    updateTag(`project:${projectId}:task-assignments`);
    // getAssignedTasks determines the assignee's permissions
    updateTag(`member:${memberId}:task-assignments`);

    return { ok: true, res: row };
}
