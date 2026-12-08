import { db } from "@/db";
import { members } from "../../schema";
import { DrizzleQueryError, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type UpdateMemberInput = Pick<typeof members.$inferSelect, "id">
    & Partial<Pick<typeof members.$inferInsert, "name" | "email" | "phone" | "role" | "status" | "googleSub">>;

export async function updateMember(input: UpdateMemberInput): Promise<WriteRes> {
    const { id, email, ...fields } = input;
    // drizzle throws on an empty set()
    if (email === undefined && Object.values(fields).every(v => v === undefined)) {
        return { ok: false, res: "nothing_to_update" };
    };

    try {
        const [member] = await db.update(members).set({ email: email?.toLowerCase(), ...fields}).where(eq(members.id, id)).returning();
        // if member doesn't exist
        if (!member)
            return {
                ok: false as const,
                res: "member_not_found" as const
            };
        return {
            ok: true as const,
            res: member
        };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if another member already has this email
        if (pg?.code === "23505" && pg.constraint_name === "members_email_lower_unique")
            return {
                ok: false as const,
                res: "email_taken" as const
            };

        // unexpected
        console.error("Updating Member Failed", e);
        throw e;
    }
}
