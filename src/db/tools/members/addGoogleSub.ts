import { db } from "@/db";
import { members } from "../../schema";
import { DrizzleQueryError } from "drizzle-orm";
import { eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type AddGoogleSubInput = Pick<
    typeof members.$inferInsert,
    "id" | "googleSub"
>;

export async function addGoogleSub(input: AddGoogleSubInput): Promise<WriteRes> {
    try {
        const [member] = await db.update(members).set({ googleSub: input.googleSub }).where(eq(members.id, input.id!)).returning();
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
