import { db } from "@/db";
import { projectMembers } from "../../schema";
import { DrizzleQueryError } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type AssignmentInput = Pick<
    typeof projectMembers.$inferInsert,
    "projectId" | "memberId" | "projectRole"
>;

export async function assignToProject(input: AssignmentInput[]): Promise<WriteRes> {
    try {
        const inserted = await db.insert(projectMembers).values(input).onConflictDoNothing().returning();
        return { 
            ok: true as const, 
            res: inserted 
        };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if member doesn't exist
        if (pg?.code === "23503" && pg.constraint_name === "project_members_member_id_members_id_fk")
            return { 
                ok: false as const, 
                res: "member_not_found" as const 
            };
        // if project doens't exist
        if (pg?.code === "23503" && pg.constraint_name === "project_members_project_id_projects_id_fk")
            return { 
                ok: false as const, 
                res: "project_not_found" as const 
            };
            
        // unexpected
        throw e; 
    }
}
