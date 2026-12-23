import { db } from "@/db";
import { members, projectMembers, projects } from "../../schema";
import { and, DrizzleQueryError, eq, inArray, isNull } from "drizzle-orm";
import { endMemberships } from "../projectMembers/endMemberships";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type UpdateMemberInput = Pick<typeof members.$inferSelect, "id">
    & Partial<Pick<typeof members.$inferInsert, "name" | "email" | "phone" | "role" | "status" | "googleSub" | "googlePermissionId" | "majors" | "classYear" | "onboardedAt">>;

export async function updateMember(input: UpdateMemberInput): Promise<WriteRes> {
    const { id, email, ...fields } = input;
    // drizzle throws on an empty set()
    if (email === undefined && Object.values(fields).every(v => v === undefined)) {
        return { ok: false, res: "nothing_to_update" };
    };

    try {
        // one transaction so the role change and the project removals happen together
        return await db.transaction(async (tx) => {
            const [member] = await tx.update(members).set({ email: email?.toLowerCase(), ...fields}).where(eq(members.id, id)).returning();
            // if member doesn't exist
            if (!member)
                return {
                    ok: false as const,
                    res: "member_not_found" as const
                };

            // only regular members work on projects: becoming e-board takes them off every
            // open or ongoing project they're on. The memberships are kept as history, and so
            // are the tasks they finished; their other task assignments go. A finished
            // project's team is left as it was
            const roleChanged = fields.role !== undefined && fields.role == "eboard";
            const current = !roleChanged ? [] : await tx.select({ projectId: projectMembers.projectId, memberId: projectMembers.memberId })
                .from(projectMembers)
                .innerJoin(projects, eq(projects.id, projectMembers.projectId))
                .where(and(
                    eq(projectMembers.memberId, id),
                    isNull(projectMembers.leftAt),
                    inArray(projects.status, ["open", "ongoing"]),
                ));
            const removedFrom = await endMemberships(tx, current);

            // callers: for each removedFrom project, clear project:${projectId}:members;
            // if any, also clear member:${id}:projects and member:${id}:task-assignments
            return {
                ok: true as const,
                res: { member, removedFrom: removedFrom.map((r) => r.projectId) }
            };
        });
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
