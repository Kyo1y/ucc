import { db } from "@/db";
import { tasks } from "../../schema";
import { and, DrizzleQueryError, eq, sql } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type UpdateTaskInput = Pick<typeof tasks.$inferSelect, "projectId" | "taskNo">
    & Partial<Pick<typeof tasks.$inferInsert, "title" | "description" | "deadline" | "milestoneId" | "deliverableId" | "status">>;

export async function updateTask(input: UpdateTaskInput): Promise<WriteRes> {
    const { projectId, taskNo, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    try {
        const [task] = await db.update(tasks)
            .set({
                ...fields,
                // preserve the original completion date on repeated updates
                ...(fields.status !== undefined ? {
                    completedAt: fields.status === "completed"
                        ? sql`coalesce(${tasks.completedAt}, now())`
                        : null,
                } : {}),
            })
            .where(and(
                eq(tasks.projectId, projectId),
                eq(tasks.taskNo, taskNo),
            ))
            .returning();
        if (!task)
            return {
                ok: false as const,
                res: "task_not_found" as const
            };
        return { ok: true as const, res: task };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        if (pg?.code === "23514" && pg.constraint_name === "one_parent")
            return { ok: false as const, res: "deliverable_needs_milestone" as const };
        if (pg?.code === "23503" && pg.constraint_name === "deliverable_fk")
            return { ok: false as const, res: "deliverable_not_found" as const };
        if (pg?.code === "23503" && pg.constraint_name === "milestone_fk")
            return { ok: false as const, res: "milestone_not_found" as const };

        throw e;
    }
}
