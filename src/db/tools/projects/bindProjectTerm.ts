import { db } from '@/db';
import { projectTerms, terms } from '../../schema';
import { DrizzleQueryError } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";
import { eq } from 'drizzle-orm';
import { createTerm } from '../terms/createTerm';

type BindProjectTermInput = Pick<
    typeof projectTerms.$inferInsert,
    "projectId" | "termId"
>;

export async function bindProjectTerm(input: BindProjectTermInput): Promise<WriteRes> {
    try {
        const [term] = await db.select({ id: terms.id })
        .from(terms).where(eq(terms.id, input.termId)).limit(1);
        if (!term) {
            await createTerm({ id: input.termId });
        }
        const inserted = await db.insert(projectTerms).values(input);
        return { ok: true as const, res: inserted }
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if roject doesn't exist
        if (pg?.code === "23503" && pg.constraint_name === "project_terms_project_id_projects_id_fk")
            return { 
                ok: false as const, 
                res: "project_not_found" as const 
            };
        // unexpected
        console.error("Bind Project with a Term Failed", { cause: e })
        throw e; 
    }
}