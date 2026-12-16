import { db } from "@/db";
import { cacheTag } from "next/cache";
import { members } from "@/db/schema";
import { asc, ne } from "drizzle-orm";

// everyone who can still be picked in a dropdown; callers filter by role or status
export async function listMembers() {
    "use cache";
    cacheTag("members");

    return await db.select({
        id: members.id,
        name: members.name,
        email: members.email,
        phone: members.phone,
        role: members.role,
        status: members.status,
    })
    .from(members)
    .where(ne(members.status, "disabled"))
    .orderBy(asc(members.name));
}
