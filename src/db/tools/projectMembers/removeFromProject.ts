import { db } from "@/db";
import type { projectMembers } from "../../schema";
import type { WriteRes } from "../types/writeRes";
import { endMemberships } from "./endMemberships";

type RemovalInput = Pick<
    typeof projectMembers.$inferSelect,
    "projectId" | "memberId"
>;

// takes them off the team; the membership is kept with a left_at, and only their
// assignments on unfinished tasks go (see endMemberships)
export async function removeFromProject(input: RemovalInput[]): Promise<WriteRes> {
    const ended = await db.transaction((tx) => endMemberships(tx, input));
    // callers: for each ended row, clear both member:${memberId}:projects and member:${memberId}:task-assignments,
    // and the project's members and task-assignments tags
    return {
        ok: true as const,
        res: ended
    };
}
