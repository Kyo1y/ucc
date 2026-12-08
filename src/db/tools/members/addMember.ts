import { db } from "@/db";
import { members } from "../../schema";
import { DrizzleQueryError } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type AddMemberInput = Pick<
    typeof members.$inferInsert,
    "name" | "email" | "phone" | "role"
>;

export async function addMember(input: AddMemberInput): Promise<WriteRes> {
    const { email, ...fields } = input;
    try {
        const [member] = await db.insert(members).values({ email: email.toLowerCase(), ...fields}).returning();
        return {
            ok: true as const,
            res: member
        };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if a member with this email already exists
        if (pg?.code === "23505" && pg.constraint_name === "members_email_lower_unique")
            return {
                ok: false as const,
                res: "email_taken" as const
            };

        // unexpected
        console.error("Adding Member Failed", e);
        throw e;
    }
}
