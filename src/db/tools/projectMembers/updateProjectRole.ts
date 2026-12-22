import { db } from "@/db";
import { projectMembers } from "@/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type UpdateProjectRoleInput = Pick<
    typeof projectMembers.$inferSelect,
    "projectId" | "memberId" | "projectRole"
>;

// changes the role of someone already on the project; never adds anyone
export async function updateProjectRole(input: UpdateProjectRoleInput): Promise<WriteRes> {
    const [updated] = await db.update(projectMembers)
        .set({ projectRole: input.projectRole })
        .where(and(
            eq(projectMembers.projectId, input.projectId),
            eq(projectMembers.memberId, input.memberId),
            isNull(projectMembers.leftAt),
        ))
        .returning();
    // if the member isn't on this project now
    if (!updated)
        return {
            ok: false as const,
            res: "not_in_project" as const
        };
    return {
        ok: true as const,
        res: updated
    };
}
