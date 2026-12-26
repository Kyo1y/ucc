import { db } from "@/db";
import { sow } from "../../schema";
import { DrizzleQueryError, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type GetOrCreateSowInput = Pick<typeof sow.$inferSelect, "projectId">;

export async function getOrCreateSow(input: GetOrCreateSowInput): Promise<WriteRes> {
    try {
        // creates an empty draft the first time; does nothing if the SOW already exists
        const [created] = await db.insert(sow).values(input).onConflictDoNothing().returning();
        if (created)
            return {
                ok: true as const,
                res: created
            };

        const [existing] = await db.select().from(sow).where(eq(sow.projectId, input.projectId));
        return {
            ok: true as const,
            res: existing
        };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if project doesn't exist
        if (pg?.code === "23503" && pg.constraint_name === "sow_project_id_projects_id_fk")
            return {
                ok: false as const,
                res: "project_not_found" as const
            };

        // unexpected
        throw e;
    }
}
