import { db } from "@/db";
import { members } from "../../schema";
import { eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type SelectMemberInput = Pick<
    typeof members.$inferInsert,
    "email" | "id" | "googleSub"
>;

export async function selectMember(input: SelectMemberInput): Promise<WriteRes> {
    try {
        const query = input.id ? eq(members.id, input.id) : input.googleSub ? eq(members.googleSub, input.googleSub) : eq(members.email, input.email.toLowerCase());
        const [member] = await db.select({
            id: members.id, 
            status: members.status
        }).from(members).where(query);

        if (!member) {
            return {
                ok: false as const,
                res: "Such Member Does Not Exist" as const
            };
        };
        return { ok: true as const, res: member };
    } catch (e) {
        // unexpected
        console.error("Selecting Member Failed", e);
        throw e;
    }
}
