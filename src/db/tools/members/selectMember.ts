import { db } from "@/db";
import { members } from "../../schema";
import { eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import { addGoogleSub } from "./addGoogleSub";

type SelectMemberInput = Partial<Pick<
    typeof members.$inferInsert,
    "email" | "id" | "googleSub"
>>;

export async function selectMember(input: SelectMemberInput): Promise<WriteRes> {
    try {
        const query = input.id ? eq(members.id, input.id) 
        : input.googleSub ? eq(members.googleSub, input.googleSub) 
        : input.email ? eq(members.email, input.email.toLowerCase()) 
        : null;
        if (!query) {
            return { ok: false as const, res: 'No input provided' };
        }
        const [member] = await db.select().from(members).where(query);

        if (!member && input.id) {
            return {
                ok: false as const,
                res: "Such Member Does Not Exist" as const
            };
        };
        if (!member && input.googleSub) {
            if (input.email) {
                const [member] = await db.select().from(members).where(eq(members.email, input.email.toLowerCase()));

                if (!member) return { ok: false as const, res: "Such Member Does Not Exist" as const };

                await addGoogleSub({ id: member.id, googleSub: input.googleSub });
                return { ok: true as const, res: member };
            }
            return { ok: false as const, res: 'User with such sub not found. Check if they are still "invited"' }
        };
        
        if(!member) {
            return { ok: false as const, res: 'Such Member Does Not Exist' as const }
        }

        return { ok: true as const, res: member };
    } catch (e) {
        // unexpected
        console.error("Selecting Member Failed", e);
        throw e;
    }
}
