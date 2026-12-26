import { projectMembers } from "../../schema";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Executor } from "../types/executor";

// Whether every one of these people is on the project's team right now. The foreign key
// from task_assignments only proves they were on it once, so assigning a task asks this.
// "for share" makes a concurrent removal wait until the caller's transaction commits
export async function onTeamNow(ex: Executor, projectId: string, memberIds: string[]) {
    const ids = [...new Set(memberIds)];
    if (ids.length === 0) return true;
    const rows = await ex.select({ memberId: projectMembers.memberId })
        .from(projectMembers)
        .where(and(
            eq(projectMembers.projectId, projectId),
            inArray(projectMembers.memberId, ids),
            isNull(projectMembers.leftAt),
        ))
        .for("share");
    return rows.length === ids.length;
}
