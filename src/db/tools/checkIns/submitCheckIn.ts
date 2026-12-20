import { db } from "@/db";
import { checkIns, milestoneDeliverables, projects, sow, tasks } from "../../schema";
import { eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import type { DoneItem } from "../types/doneItem";
import { collectDone, nyDay, weekOfForSubmit } from "@/domain/checkIns";

type SubmitCheckInInput = Pick<
    typeof checkIns.$inferInsert,
    "projectId" | "authorId" | "status" | "report" | "blockers" | "lastClientContact"
> & {
    // the done items the PM left ticked in the form
    keep: Pick<DoneItem, "kind" | "id">[];
};

// sends this week's check-in, or last week's while it can still be sent late;
// once sent it can't be replaced, only added to (appendCheckIn)
export async function submitCheckIn(input: SubmitCheckInInput): Promise<WriteRes> {
    const { keep, ...fields } = input;

    return await db.transaction(async (tx) => {
        // lock the project so two sends can't both pick the same Friday
        const [project] = await tx.select({ status: projects.status })
            .from(projects)
            .where(eq(projects.id, input.projectId))
            .for("update");
        if (!project)
            return {
                ok: false as const,
                res: "project_not_found" as const
            };
        if (project.status !== "ongoing")
            return {
                ok: false as const,
                res: "project_not_ongoing" as const
            };

        // check-ins start from the day the signed SOW was attached;
        // an ongoing project always has one, startProject checks
        const [signed] = await tx.select({ signedAt: sow.signedAt })
            .from(sow)
            .where(eq(sow.projectId, input.projectId));
        if (!signed?.signedAt)
            return {
                ok: false as const,
                res: "sow_not_signed" as const
            };

        const now = new Date();
        const today = nyDay(now);
        if (input.lastClientContact > today)
            return {
                ok: false as const,
                res: "client_contact_in_future" as const
            };

        const existing = await tx.select({ weekOf: checkIns.weekOf, submittedAt: checkIns.submittedAt })
            .from(checkIns)
            .where(eq(checkIns.projectId, input.projectId));
        const weekOf = weekOfForSubmit(today, nyDay(signed.signedAt), existing.map((c) => c.weekOf));

        // done counts from the check-in before this one
        const previous = existing
            .filter((c) => c.weekOf < weekOf)
            .sort((a, b) => b.weekOf.localeCompare(a.weekOf))[0];

        const projectTasks = await tx.select({ taskNo: tasks.taskNo, title: tasks.title, status: tasks.status, completedAt: tasks.completedAt })
            .from(tasks)
            .where(eq(tasks.projectId, input.projectId));
        const deliverables = await tx.select({ id: milestoneDeliverables.id, title: milestoneDeliverables.title, completedAt: milestoneDeliverables.completedAt })
            .from(milestoneDeliverables)
            .where(eq(milestoneDeliverables.projectId, input.projectId));

        // rebuilt here from the database, so titles and dates can't come from the browser;
        // the browser only says which ones to keep
        const kept = new Set(keep.map((k) => `${k.kind}:${k.id}`));
        const done = collectDone(projectTasks, deliverables, previous?.submittedAt ?? null, now)
            .filter((d) => kept.has(`${d.kind}:${d.id}`));

        const [checkIn] = await tx.insert(checkIns)
            .values({ ...fields, weekOf, done })
            .onConflictDoNothing({ target: [checkIns.projectId, checkIns.weekOf] })
            .returning();
        // nothing inserted: that Friday already has a check-in
        if (!checkIn)
            return {
                ok: false as const,
                res: "check_in_exists" as const
            };
        return {
            ok: true as const,
            res: checkIn
        };
    });
}
