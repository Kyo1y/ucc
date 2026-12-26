import { db } from "@/db";
import { members, milestoneDeliverables, projectMembers, sow, sowMilestones } from "../../schema";
import { and, countDistinct, eq, inArray, sql, isNull } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type MarkSowReadyInput = Pick<typeof sow.$inferSelect, "projectId">;

export async function markSowReady(input: MarkSowReadyInput): Promise<WriteRes> {
    // one transaction so nothing changes between the checks and the update
    return db.transaction(async (tx) => {
        // lock the row so a concurrent save waits until we're done;
        // milestone and deliverable tools lock the same row, so they wait too
        const [draft] = await tx.select().from(sow)
            .where(eq(sow.projectId, input.projectId))
            .for("update");
        if (!draft)
            return { ok: false as const, res: "sow_not_found" as const };
        if (draft.status !== "draft")
            return { ok: false as const, res: "sow_not_draft" as const };

        // the SOW must be complete before it can be signed
        if (!draft.execDirector)
            return { ok: false as const, res: "missing_exec_director" as const };
        if (!draft.directorGa)
            return { ok: false as const, res: "missing_director_ga" as const };
        if (!draft.execManager)
            return { ok: false as const, res: "missing_exec_manager" as const };
        if (draft.clientGoals.length === 0)
            return { ok: false as const, res: "missing_client_goals" as const };
        if (draft.studentGoals.length === 0)
            return { ok: false as const, res: "missing_student_goals" as const };
        if (draft.clientResponsibilities.length === 0)
            return { ok: false as const, res: "missing_client_responsibilities" as const };
        if (draft.clientSync.trim() === "")
            return { ok: false as const, res: "missing_client_sync" as const };
        if (draft.teamSync.trim() === "")
            return { ok: false as const, res: "missing_team_sync" as const };

        // the three SOW people must be active e-board members
        const people = [draft.execDirector, draft.directorGa, draft.execManager];
        const activeEboard = await tx.select({ id: members.id })
            .from(members)
            .where(and(
                inArray(members.id, people),
                eq(members.role, "eboard"),
                eq(members.status, "active"),
            ));
        const activeIds = new Set(activeEboard.map((m) => m.id));
        if (!activeIds.has(draft.execDirector))
            return { ok: false as const, res: "exec_director_not_active_eboard" as const };
        if (!activeIds.has(draft.directorGa))
            return { ok: false as const, res: "director_ga_not_active_eboard" as const };
        if (!activeIds.has(draft.execManager))
            return { ok: false as const, res: "exec_manager_not_active_eboard" as const };

        // a PM signs the SOW; the lock makes a concurrent removal wait until we're done
        const [manager] = await tx.select({ memberId: projectMembers.memberId })
            .from(projectMembers)
            .where(and(
                eq(projectMembers.projectId, input.projectId),
                eq(projectMembers.projectRole, "manager"),
                isNull(projectMembers.leftAt),
            ))
            .limit(1)
            .for("share");
        if (!manager)
            return { ok: false as const, res: "missing_project_manager" as const };

        // at least one milestone, and every milestone has at least one deliverable
        const [{ milestones, emptyMilestones }] = await tx.select({
                milestones: countDistinct(sowMilestones.id),
                emptyMilestones: sql<number>`count(*) filter (where ${milestoneDeliverables.id} is null)`.mapWith(Number),
            })
            .from(sowMilestones)
            .leftJoin(milestoneDeliverables, and(
                eq(milestoneDeliverables.projectId, sowMilestones.projectId),
                eq(milestoneDeliverables.milestoneId, sowMilestones.id),
            ))
            .where(eq(sowMilestones.projectId, input.projectId));
        if (milestones === 0)
            return { ok: false as const, res: "missing_milestones" as const };
        if (emptyMilestones > 0)
            return { ok: false as const, res: "milestone_without_deliverables" as const };

        // descriptions can be left blank while drafting, but not in a ready SOW
        const [blankMilestone] = await tx.select({ id: sowMilestones.id })
            .from(sowMilestones)
            .where(and(eq(sowMilestones.projectId, input.projectId), sql`trim(${sowMilestones.description}) = ''`))
            .limit(1);
        if (blankMilestone)
            return { ok: false as const, res: "milestone_missing_description" as const };
        const [blankDeliverable] = await tx.select({ id: milestoneDeliverables.id })
            .from(milestoneDeliverables)
            .where(and(eq(milestoneDeliverables.projectId, input.projectId), sql`trim(${milestoneDeliverables.description}) = ''`))
            .limit(1);
        if (blankDeliverable)
            return { ok: false as const, res: "deliverable_missing_description" as const };

        const [ready] = await tx.update(sow)
            .set({ status: "ready" })
            .where(eq(sow.projectId, input.projectId))
            .returning();
        return { ok: true as const, res: ready };
    });
}
