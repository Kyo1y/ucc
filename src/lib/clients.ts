import { db } from "@/db";
import { cacheTag } from "next/cache";
import { clients } from "@/db/schema";
import { asc, isNull } from "drizzle-orm";

export async function listActiveClients() {
    "use cache";
    cacheTag("clients");

    return await db.select()
        .from(clients)
        .where(isNull(clients.archivedAt))
        .orderBy(asc(clients.name));
};
