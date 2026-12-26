import { db } from "@/db";
import { clients } from "../../schema";
import { eq } from "drizzle-orm";
import { WriteRes } from "../types/writeRes";

type UpdateClientInput = Pick<typeof clients.$inferSelect, "id">
    & Partial<Pick<
        typeof clients.$inferInsert,
        "name" | "email" | "phone" | "contactName"
        | "secondaryContactName" | "secondaryEmail" | "secondaryPhone"
    >>;

export async function updateClient(input: UpdateClientInput): Promise<WriteRes> {
    const { id, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    // one UPDATE statement, so all fields change together or not at all
    const [client] = await db.update(clients).set(fields).where(eq(clients.id, id)).returning();
    // if client doesn't exist
    if (!client)
        return {
            ok: false as const,
            res: "client_not_found" as const
        };
    return { ok: true as const, res: client };
}
