"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { updateTask } from "@/db/tools/tasks/updateTask";
import { taskStatus, type tasks } from "@/db/schema";

const zUpdateTask = z.object({
    projectId: z.uuid(),
    taskNo: z.uuid(),
    title: z.string().trim().min(1, "Title is required").optional(),
    description: z.string().trim().nullable().optional(),
    deadline: z.iso.date("Invalid deadline").transform((s) => new Date(s)).nullable().optional(),
    milestoneId: z.uuid().nullable().optional(),
    deliverableId: z.uuid().nullable().optional(),
    status: z.enum(taskStatus.enumValues).optional(),
});

type UpdateTaskInput = z.input<typeof zUpdateTask>;
type FieldErrors = Partial<Record<keyof UpdateTaskInput, string[]>>;

export type UpdateTaskResult =
    | { ok: true; res: typeof tasks.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "nothing_to_update"
            | "task_not_found"
            | "deliverable_needs_milestone"
            | "deliverable_not_found"
            | "milestone_not_found"
            | FieldErrors;
      };

export async function updateTaskAction(input: UpdateTaskInput): Promise<UpdateTaskResult> {
    const parsed = zUpdateTask.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, taskNo } = parsed.data;

    // the project's manager or a member assigned to this task
    if (!(await authorize("project:update-task", projectId, taskNo))) {
        return { ok: false, res: "unauthorized" };
    }

    const updated = await updateTask(parsed.data);
    if (!updated.ok) {
        return { ok: false, res: updated.res };
    }

    updateTag(`project:${projectId}:tasks`);

    return { ok: true, res: updated.res };
}
