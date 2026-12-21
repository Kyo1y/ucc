"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { createTask } from "@/db/tools/tasks/createTask";
import type { tasks } from "@/db/schema";

const zCreateTask = z.object({
    projectId: z.uuid(),
    title: z.string().trim().min(1, "Title is required"),
    description: z.string().trim().nullable().optional(),
    deadline: z.iso.date("Invalid deadline").transform((s) => new Date(s)).nullable().optional(),
    milestoneId: z.uuid().nullable().optional(),
    deliverableId: z.uuid().nullable().optional(),
    assignees: z.array(z.uuid()).default([]),
});

type CreateTaskInput = z.input<typeof zCreateTask>;
type FieldErrors = Partial<Record<keyof CreateTaskInput, string[]>>;

export type CreateTaskResult =
    | { ok: true; res: typeof tasks.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "project_not_found"
            | "deliverable_needs_milestone"
            | "deliverable_not_found"
            | "milestone_not_found"
            | "member_not_in_project"
            | FieldErrors;
      };

export async function createTaskAction(input: CreateTaskInput): Promise<CreateTaskResult> {
    const parsed = zCreateTask.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    if (!(await authorize("project:create-task", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const { projectId, assignees } = parsed.data;
    if (assignees.length && !(await authorize("project:assign-task", projectId))) {
        return { ok: false, res: "unauthorized" };
    }
    const created = await createTask(parsed.data);
    if (!created.ok) {
        return { ok: false, res: created.res };
    }

    updateTag(`project:${projectId}:tasks`);
    if (assignees.length) {
        updateTag(`project:${projectId}:task-assignments`);
        for (const memberId of new Set(assignees)) updateTag(`member:${memberId}:task-assignments`);
    }

    return { ok: true, res: created.res };
}
