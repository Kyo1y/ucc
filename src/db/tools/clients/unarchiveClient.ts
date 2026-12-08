import { db } from "@/db";
import { clients } from "../../schema";
import { eq } from "drizzle-orm";
import { WriteRes } from "../types/writeRes";

type UnarchiveClientInput = Pick<typeof clients.$inferSelect, "id">;

export async function unarchiveClient(input: UnarchiveClientInput): Promise<WriteRes> {
    const [client] = await db.update(clients)
        .set({ archivedAt: null })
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
