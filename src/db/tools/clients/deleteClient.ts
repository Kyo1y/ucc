import { db } from "@/db";
import { clients } from "../../schema";
import { DrizzleQueryError, eq } from "drizzle-orm";
import { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type DeleteClientInput = Pick<typeof clients.$inferSelect, "id">;

export async function deleteClient(input: DeleteClientInput): Promise<WriteRes> {
    try {
        const [client] = await db.delete(clients).where(eq(clients.id, input.id)).returning();
        // if client doesn't exist
        if (!client)
            return {
                ok: false as const,
                res: "client_not_found" as const
            };
        return { ok: true as const, res: client };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if client has projects
        if (pg?.code === "23503" && pg.constraint_name === "projects_client_id_clients_id_fk")
            return {
                ok: false as const,
                res: "client_has_projects" as const
            };

        // unexpected
        throw e;
    }
}
