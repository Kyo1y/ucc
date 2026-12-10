import { db } from "@/db";
import { tasks } from "../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type UpdateTaskInput = Pick<typeof tasks.$inferSelect, "projectId" | "taskNo">
    & Partial<Pick<typeof tasks.$inferInsert, "description" | "status">>;

export async function updateTask(input: UpdateTaskInput): Promise<WriteRes> {
    const { projectId, taskNo, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    const [task] = await db.update(tasks)
        .set(fields)
        .where(and(
            eq(tasks.projectId, projectId),
            eq(tasks.taskNo, taskNo),
        ))
        .returning();
    // if task doesn't exist
    if (!task)
        return {
            ok: false as const,
            res: "task_not_found" as const
        };
    return { ok: true as const, res: task };
}
