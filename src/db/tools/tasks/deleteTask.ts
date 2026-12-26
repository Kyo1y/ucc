import { db } from "@/db";
import { taskAssignments, tasks } from "../../schema";
import { and, eq } from "drizzle-orm";
import { impactToken } from "../removal";
import { taskImpact } from "./taskImpact";

type DeleteTaskInput = Pick<
    typeof tasks.$inferSelect,
    "taskNo" | "projectId"
> & { token?: string };

export async function deleteTask(input: DeleteTaskInput) {
    return db.transaction(async (tx) => {
        const condition = and(
            eq(tasks.projectId, input.projectId),
            eq(tasks.taskNo, input.taskNo)
        );
        // the same list the preview showed, with the task and its files locked:
        // new assignments and files cannot be added before deletion
        const impact = await taskImpact(tx, input, true);
        if (!impact.ok)
            return impact;
        const { task, files: taskFiles } = impact.res;

        const assignments = await tx.select({ memberId: taskAssignments.memberId })
            .from(taskAssignments)
            .where(and(
                eq(taskAssignments.projectId, input.projectId),
                eq(taskAssignments.taskNo, input.taskNo),
            ))
            .for("update");

        // Recheck the attachment preview while the task is locked.
        if (taskFiles.length > 0 && !input.token)
            return { ok: false as const, res: "confirm_required" as const };
        if (taskFiles.length > 0 && input.token !== impactToken({ tasks: [], files: taskFiles }))
            return { ok: false as const, res: "impact_changed" as const };

        // cascades to the task's files and assignments
        await tx.delete(tasks).where(condition);
        return {
            ok: true as const,
            res: { task, assignments, taskFiles }
        };
    });
}
