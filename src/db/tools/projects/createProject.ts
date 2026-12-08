import { db } from "@/db";
import { projects } from "@/db/schema";
import { DrizzleQueryError } from "drizzle-orm";
import postgres from "postgres";
import { WriteRes } from "../types/writeRes";

type CreateProjectInput = Pick<
  typeof projects.$inferInsert,
  "clientId" | "name" | "description"
>;

export async function createProject(input: CreateProjectInput): Promise<WriteRes> {
    try {
        const [project] = await db.insert(projects).values(input).returning();
        return { ok: true as const, res: project }
    } catch(e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        
        // if such client doesn't exist
        if (pg?.code == "23503" && pg.constraint_name == "projects_client_id_clients_id_fk") {
            return { ok: false as const, res: "client_not_found" }
        }
        // unexpected
        throw (e);
    }
}
