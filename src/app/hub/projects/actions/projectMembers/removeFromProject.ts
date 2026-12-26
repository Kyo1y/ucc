"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { isInProject } from "@/db/tools/projectMembers/isInProject";
import { removeFromProject } from "@/db/tools/projectMembers/removeFromProject";
import type { projectMembers } from "@/db/schema";

const zRemoveFromProject = z.object({
    projectId: z.uuid(),
    memberId: z.uuid(),
});

type RemoveFromProjectInput = z.input<typeof zRemoveFromProject>;
type FieldErrors = Partial<Record<keyof RemoveFromProjectInput, string[]>>;

export type RemoveFromProjectResult =
    | { ok: true; res: typeof projectMembers.$inferSelect }
    | { ok: false; res: "unauthorized" | "not_in_project" | FieldErrors };

export async function removeFromProjectAction(input: RemoveFromProjectInput): Promise<RemoveFromProjectResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zRemoveFromProject.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, memberId } = parsed.data;

    // the rule depends on the member's role, so look it up first
    const membership = await isInProject(parsed.data);
    if (!membership.ok) {
        return { ok: false, res: "not_in_project" };
    }

    // managers are removed by e-board only; analysts also by the project's manager
    const allowed = membership.res.projectRole === "manager"
        ? await authorize("project:remove-manager")
        : await authorize("project:remove-analyst", projectId);
    if (!allowed) {
        return { ok: false, res: "unauthorized" };
    }

    // the membership is kept with a left_at; only their assignments on unfinished tasks go
    const removed = await removeFromProject([parsed.data]);
    const [row] = removed.res;
    // if someone else removed them in the meantime
    if (!row) {
        return { ok: false, res: "not_in_project" };
    }

    // getMemberProjectIds is cached under this tag; it decides the member's permissions
    updateTag(`member:${memberId}:projects`);
    // getAssignedTasks is cached under this tag; their unfinished assignments were removed
    updateTag(`member:${memberId}:task-assignments`);
    updateTag(`project:${projectId}:task-assignments`);
    // the project's team list will be cached under this tag
    updateTag(`project:${projectId}:members`);

    return { ok: true, res: row };
}
