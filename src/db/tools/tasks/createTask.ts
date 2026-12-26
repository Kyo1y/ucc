import { db } from '@/db';
import { taskAssignments, tasks } from '../../schema';
import { WriteRes } from '../types/writeRes';
import { DrizzleQueryError } from 'drizzle-orm';
import { onTeamNow } from '../projectMembers/onTeamNow';
import postgres from 'postgres';

// a task belongs to the project, a milestone, or a deliverable (which needs its milestone too)
type CreateTaskInput = Pick<
    typeof tasks.$inferInsert,
    "projectId" | "milestoneId" | "deliverableId" | "title" | "description" | "deadline"
> & { assignees?: string[] };

export async function createTask(input: CreateTaskInput): Promise<WriteRes> {
    // a deliverable is keyed by (project, milestone, id), so it can't be found without its milestone
    if (input.deliverableId && !input.milestoneId)
        return {
            ok: false as const,
            res: "deliverable_needs_milestone" as const
        };

    try {
        const { assignees = [], ...fields } = input;
        return await db.transaction(async (tx) => {
            // someone who left still has their row, so the foreign key would let them in
            if (!(await onTeamNow(tx, fields.projectId, assignees)))
                return { ok: false as const, res: "member_not_in_project" as const };
            const [task] = await tx.insert(tasks).values(fields).returning();
            if (assignees.length) {
                await tx.insert(taskAssignments).values(
                    [...new Set(assignees)].map((memberId) => ({
                        projectId: task.projectId,
                        taskNo: task.taskNo,
                        memberId,
                    })),
                );
            }
            return { ok: true as const, res: task };
        });
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if the deliverable doesn't exist in this project's milestone
        if (pg?.code === "23503" && pg.constraint_name === "deliverable_fk")
            return {
                ok: false as const,
                res: "deliverable_not_found" as const
            };
        // if the milestone doesn't exist in this project
        if (pg?.code === "23503" && pg.constraint_name === "milestone_fk")
            return {
                ok: false as const,
                res: "milestone_not_found" as const
            };
        if (pg?.code === "23503" && pg.constraint_name === "tasks_project_id_projects_id_fk")
            return {
                ok: false as const,
                res: "project_not_found" as const
            };

        if (pg?.code === "23503" && pg.constraint_name === "task_assignments_project_id_member_id_project_members_project_i")
            return { ok: false as const, res: "member_not_in_project" as const };

        // unexpected
        throw e;
    }
}
