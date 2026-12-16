"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { assignToProject } from "@/db/tools/projectMembers/assignToProject";
import type { projectMembers } from "@/db/schema";

const zAssignToProject = z.object({
    projectId: z.uuid(),
    memberId: z.uuid(),
    projectRole: z.enum(["analyst", "manager"]),
});

type AssignToProjectInput = z.input<typeof zAssignToProject>;
type FieldErrors = Partial<Record<keyof AssignToProjectInput, string[]>>;

export type AssignToProjectResult =
    | { ok: true; res: typeof projectMembers.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "member_not_found"
            | "project_not_found"
            | "already_in_project"
            | "not_regular_member"
            | FieldErrors;
      };

export async function assignToProjectAction(input: AssignToProjectInput): Promise<AssignToProjectResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zAssignToProject.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, memberId, projectRole } = parsed.data;

    // managers are added by e-board only; analysts also by the project's manager
    const allowed = projectRole === "manager"
        ? await authorize("project:add-manager")
        : await authorize("project:add-analyst", projectId);
    if (!allowed) {
        return { ok: false, res: "unauthorized" };
    }

    const assigned = await assignToProject([parsed.data]);
    if (!assigned.ok) {
        return { ok: false, res: assigned.res };
    }
    // the tool skips members who are already on the project, whatever their role
    const [row] = assigned.res;
    if (!row) {
        return { ok: false, res: "already_in_project" };
    }

    // getMemberProjectIds is cached under this tag; it decides the member's permissions
    updateTag(`member-projects:${memberId}`);
    // the project's team list will be cached under this tag
    updateTag(`project:${projectId}:members`);

    return { ok: true, res: row };
}
