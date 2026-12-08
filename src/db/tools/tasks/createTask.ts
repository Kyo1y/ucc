import { db } from '@/db';
import { tasks } from '../../schema';
import { WriteRes } from '../types/writeRes';
import { DrizzleQueryError } from 'drizzle-orm';
import postgres from 'postgres';

type CreateTaskInput = Pick<
    typeof tasks.$inferInsert,
    "projectId" | "deliverableNo" | "title" | "description" | "deadline" 
>;

export async function createTask(input: CreateTaskInput): Promise<WriteRes> {
    try {
        const inserted = await db.insert(tasks).values(input).returning();
        return { ok: true as const, res: inserted };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if deliverable doesn't exist
        if (pg?.code === "23503" && pg.constraint_name === "tasks_project_deliverable_fk")
        return { 
            ok: false as const, 
            res: "deliverable_not_found" as const 
        };
        if (pg?.code === "23503" && pg.constraint_name === "tasks_project_id_projects_id_fk")
        return { 
            ok: false as const, 
            res: "project_not_found" as const 
        };
        throw(e);
    }

}