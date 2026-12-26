import { db } from "@/db";
import { members, projectMembers } from "../../schema";
import { DrizzleQueryError, inArray, isNotNull, sql } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type AssignmentInput = Pick<
    typeof projectMembers.$inferInsert,
    "projectId" | "memberId" | "projectRole"
>;

export async function assignToProject(input: AssignmentInput[]): Promise<WriteRes> {
    try {
        return await db.transaction(async (tx) => {
            // only regular members work on projects; e-board and alumni don't.
            // "for share" makes a concurrent role change wait until we commit
            const assignees = await tx.select({ role: members.role })
                .from(members)
                .where(inArray(members.id, input.map((a) => a.memberId)))
                .for("share");
            if (assignees.some((m) => m.role !== "member"))
                return {
                    ok: false as const,
                    res: "not_regular_member" as const
                };

            // the key is (project, member), so someone who left gets their old row back, with
            // the role asked for now. Someone already on the team is left as they are and
            // isn't returned, as before
            const inserted = await tx.insert(projectMembers).values(input)
                .onConflictDoUpdate({
                    target: [projectMembers.projectId, projectMembers.memberId],
                    set: { projectRole: sql`excluded.project_role`, leftAt: null },
                    setWhere: isNotNull(projectMembers.leftAt),
                })
                .returning();
            return {
                ok: true as const,
                res: inserted
            };
        });
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if member doesn't exist
        if (pg?.code === "23503" && pg.constraint_name === "project_members_member_id_members_id_fk")
            return {
                ok: false as const,
                res: "member_not_found" as const
            };
        // if project doens't exist
        if (pg?.code === "23503" && pg.constraint_name === "project_members_project_id_projects_id_fk")
            return {
                ok: false as const,
                res: "project_not_found" as const
            };

        // unexpected
        throw e;
    }
}
