import { db } from "@/db";
import { taskAssignments } from "../../schema";
import { DrizzleQueryError } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type AssignmentInput = Pick<
    typeof taskAssignments.$inferInsert,
    "projectId" | "taskNo" | "memberId"
>;

export async function assignToTask(input: AssignmentInput[]): Promise<WriteRes> {
    try {
        const inserted = await db.insert(taskAssignments).values(input).onConflictDoNothing().returning();
        return {
            ok: true as const,
            res: inserted
        };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if task doesn't exist in this project
        if (pg?.code === "23503" && pg.constraint_name === "task_assignments_project_task_fk")
            return {
                ok: false as const,
                res: "task_not_found" as const
            };
        // if member isn't on this project (name is Postgres-truncated to 63 chars)
        if (pg?.code === "23503" && pg.constraint_name === "task_assignments_project_id_member_id_project_members_project_i")
            return {
                ok: false as const,
                res: "member_not_in_project" as const
            };
        // if project doesn't exist
        if (pg?.code === "23503" && pg.constraint_name === "task_assignments_project_id_projects_id_fk")
            return {
                ok: false as const,
                res: "project_not_found" as const
            };

        // unexpected
        throw e;
    }
}
