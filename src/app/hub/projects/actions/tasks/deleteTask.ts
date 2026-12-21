"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { deleteTask } from "@/db/tools/tasks/deleteTask";
import { trashFile } from "@/db/tools/drive/trashFile";
import type { tasks } from "@/db/schema";

const zDeleteTask = z.object({
    projectId: z.uuid(),
    taskNo: z.uuid(),
    token: z.string().optional(),
});

type DeleteTaskInput = z.input<typeof zDeleteTask>;
type FieldErrors = Partial<Record<keyof DeleteTaskInput, string[]>>;

export type DeleteTaskResult =
    | { ok: true; res: typeof tasks.$inferSelect }
    | { ok: false; res: "unauthorized" | "task_not_found" | "confirm_required" | "impact_changed" | FieldErrors };

export async function deleteTaskAction(input: DeleteTaskInput): Promise<DeleteTaskResult> {
    const parsed = zDeleteTask.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId } = parsed.data;

    if (!(await authorize("project:delete-task", projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const deleted = await deleteTask(parsed.data);
    if (!deleted.ok) {
        return { ok: false, res: deleted.res };
    }
    const { task, assignments, taskFiles } = deleted.res;

    updateTag(`project:${projectId}:tasks`);
    updateTag(`project:${projectId}:task-assignments`);
    updateTag(`project:${projectId}:files`);
    for (const { memberId } of assignments) {
        updateTag(`member:${memberId}:task-assignments`);
    }
    for (const uploadedBy of new Set(taskFiles.flatMap((f) => f.uploadedBy ? [f.uploadedBy] : []))) {
        updateTag(`member:${uploadedBy}:uploaded-files`);
    }

    // the DB rows are gone; a failed Drive trash must not fail the completed delete
    const driveFileIds = taskFiles.flatMap((f) => f.driveFileId ? [f.driveFileId] : []);
    const results = await Promise.allSettled(driveFileIds.map((fileId) =>
        trashFile({ action: "trash", issuedAt: Date.now(), fileId }),
    ));
    for (const r of results) {
        if (r.status === "rejected" || !r.value.ok) {
            console.error("Trashing a removed task's file failed", r);
        }
    }

    return { ok: true, res: task };
}
