import { db } from "@/db";
import { taskAssignments } from "@/db/schema";
import { and, eq } from "drizzle-orm";

type IsInTaskInput = Pick<typeof taskAssignments.$inferSelect, "memberId" | "projectId" | "taskNo">;

export async function isInTask(input: IsInTaskInput) {
    try {
        const [response] = await db.select().from(taskAssignments)
        .where(and(
            eq(taskAssignments.memberId, input.memberId),
            eq(taskAssignments.projectId, input.projectId),
            eq(taskAssignments.taskNo, input.taskNo)
        ));
        if (!response) {
            return { ok: false as const, res: 'Task Member Pair Not Found' };
        };
        return { ok: true as const, res: response };
    } catch (e) {
        console.error("isInTask Failed", e);
        throw(e);
    };
};
