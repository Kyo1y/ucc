import { db } from "@/db";
import { tasks } from "../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type UpdateDescriptionInput = Pick<
    typeof tasks.$inferSelect,
    "projectId" | "taskNo" | "description"
>;

export async function updateTaskDescription(input: UpdateDescriptionInput): Promise<WriteRes> {
    const updated = await db.update(tasks)
        .set({ description: input.description })
        .where(and(
            eq(tasks.projectId, input.projectId),
            eq(tasks.taskNo, input.taskNo),
        ))
        .returning();
    // if task doesn't exist
    if (updated.length === 0)
        return {
            ok: false as const,
            res: "task_not_found" as const
        };
    return {
        ok: true as const,
        res: updated
    };
}
