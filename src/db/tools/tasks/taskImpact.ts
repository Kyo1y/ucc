import { and, eq } from "drizzle-orm";
import { files, tasks } from "../../schema";
import type { Executor } from "../types/executor";

// What deleting a task takes with it: the task row and its files (the database
// cascades). The preview shows this list; deleteTask collects it again and
// compares tokens, so nobody deletes more than they saw

type Input = Pick<typeof tasks.$inferSelect, "projectId" | "taskNo">;

// lock: inside deleteTask's transaction, lock the task and its files (FOR UPDATE)
// so no file can be attached to the task until it commits
export async function taskImpact(ex: Executor, input: Input, lock = false) {
    const { projectId, taskNo } = input;

    const taskQuery = ex.select()
        .from(tasks)
        .where(and(eq(tasks.projectId, projectId), eq(tasks.taskNo, taskNo)));
    const [task] = await (lock ? taskQuery.for("update") : taskQuery);
    if (!task)
        return { ok: false as const, res: "task_not_found" as const };

    // pasted links included: their rows are deleted too, they just have no Drive file
    const filesQuery = ex.select({ id: files.id, name: files.name, driveFileId: files.driveFileId, uploadedBy: files.uploadedBy })
        .from(files)
        .where(and(eq(files.projectId, projectId), eq(files.taskNo, taskNo)));
    const fileRows = await (lock ? filesQuery.for("update") : filesQuery);

    return { ok: true as const, res: { task, files: fileRows } };
}
