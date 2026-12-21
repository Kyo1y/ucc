import { db } from "@/db";
import { files, taskAssignments, tasks } from "../../schema";
import { and, eq } from "drizzle-orm";
import { impactToken } from "../sow/milestones/milestoneImpact";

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
        // lock the task so new assignments and files cannot be added before deletion
        const [task] = await tx.select().from(tasks).where(condition).for("update");
        if (!task)
            return { ok: false as const, res: "task_not_found" as const };

        const assignments = await tx.select({ memberId: taskAssignments.memberId })
            .from(taskAssignments)
            .where(and(
                eq(taskAssignments.projectId, input.projectId),
                eq(taskAssignments.taskNo, input.taskNo),
            ))
            .for("update");
        const taskFiles = await tx.select({ id: files.id, driveFileId: files.driveFileId, uploadedBy: files.uploadedBy })
            .from(files)
            .where(and(
                eq(files.projectId, input.projectId),
                eq(files.taskNo, input.taskNo),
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
