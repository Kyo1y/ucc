import { db } from "@/db";
import { cacheTag } from "next/cache";
import { members } from "@/db/schema";
import { asc, eq, ne } from "drizzle-orm";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// one person's own fields, for their profile. Tagged both ways: a change to this person
// clears `member:${id}`, and anything that already clears every member clears this too
export async function getMember(memberId: string) {
    "use cache";
    cacheTag(`member:${memberId}`, "members");
    // a URL like /hub/members/abc would make Postgres throw on the uuid column
    if (!UUID.test(memberId)) return undefined;

    const [member] = await db.select({
        id: members.id,
        name: members.name,
        email: members.email,
        phone: members.phone,
        role: members.role,
        status: members.status,
        majors: members.majors,
        classYear: members.classYear,
        createdAt: members.createdAt,
    })
    .from(members)
    .where(eq(members.id, memberId));
    // undefined if there's no such member
    return member;
}

// everyone who can still be picked in a dropdown or listed on People; callers filter by role or status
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
        majors: members.majors,
        classYear: members.classYear,
    })
    .from(members)
    .where(ne(members.status, "disabled"))
    .orderBy(asc(members.name));
}

// people the e-board disabled; only the e-board's Disabled tab on People shows them
export async function listDisabledMembers() {
    "use cache";
    cacheTag("members");

    return await db.select({
        id: members.id,
        name: members.name,
        email: members.email,
        phone: members.phone,
        role: members.role,
        status: members.status,
        majors: members.majors,
        classYear: members.classYear,
    })
    .from(members)
    .where(eq(members.status, "disabled"))
    .orderBy(asc(members.name));
}
