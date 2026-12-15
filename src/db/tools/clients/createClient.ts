import { db } from "@/db";
import { clients } from "../../schema";
import { WriteRes } from "../types/writeRes";

type CreateClientInput = Pick<
    typeof clients.$inferInsert,
    "name" | "email" | "phone" | "contactName"
    | "secondaryContactName" | "secondaryEmail" | "secondaryPhone"
>;

export async function createClient(input: CreateClientInput): Promise<WriteRes> {
    try {
        const [client] = await db.insert(clients).values(input).returning();
        return { ok: true as const, res: client };
    } catch (e) {
        // unexpected
        console.error("Create Client Failed", { cause: e });
        throw e;
    }
}
