import { db } from "@/db";
import { projectMembers } from "@/db/schema";
import { and, eq, isNull } from "drizzle-orm";

type IsInProjectInput = Pick<typeof projectMembers.$inferSelect, "memberId" | "projectId">;

export async function isInProject(input: IsInProjectInput) {
    try {
        const [response] = await db.select().from(projectMembers)
        .where(and(
            eq(projectMembers.memberId, input.memberId), 
            eq(projectMembers.projectId, input.projectId),
            // on the team now; someone who left isn't
            isNull(projectMembers.leftAt),
        ));
        if (!response) {
            return { ok: false as const, res: 'Project Member Pair Not Found' };
        };
        return { ok: true as const, res: response };
    } catch (e) {
        console.error("isInProject Failed", e);
        throw(e);
    };
};