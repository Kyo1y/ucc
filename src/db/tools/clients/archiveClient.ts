import { db } from "@/db";
import { clients } from "../../schema";
import { eq, sql } from "drizzle-orm";
import { WriteRes } from "../types/writeRes";

type ArchiveClientInput = Pick<typeof clients.$inferSelect, "id">;

export async function archiveClient(input: ArchiveClientInput): Promise<WriteRes> {
    // coalesce keeps the original date if the client is already archived
    const [client] = await db.update(clients)
        .set({ archivedAt: sql`coalesce(${clients.archivedAt}, now())` })
        .where(eq(clients.id, input.id))
        .returning();
    // if client doesn't exist
    if (!client)
        return {
            ok: false as const,
            res: "client_not_found" as const
        };
    return { ok: true as const, res: client };
}
