import { db } from "@/db";
import { taskAssignments } from "../../schema";
import { DrizzleQueryError } from "drizzle-orm";
import { onTeamNow } from "../projectMembers/onTeamNow";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type AssignmentInput = Pick<
    typeof taskAssignments.$inferInsert,
    "projectId" | "taskNo" | "memberId"
>;

export async function assignToTask(input: AssignmentInput[]): Promise<WriteRes> {
    try {
        return await db.transaction(async (tx) => {
            // someone who left still has their row, so the foreign key would let them in
            const byProject = Map.groupBy(input, (a) => a.projectId);
            for (const [projectId, rows] of byProject) {
                if (!(await onTeamNow(tx, projectId, rows.map((r) => r.memberId))))
                    return {
                        ok: false as const,
                        res: "member_not_in_project" as const
                    };
            }
            const inserted = await tx.insert(taskAssignments).values(input).onConflictDoNothing().returning();
            return {
                ok: true as const,
                res: inserted
            };
        });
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
