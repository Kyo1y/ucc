"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { updateProjectRole } from "@/db/tools/projectMembers/updateProjectRole";
import type { projectMembers } from "@/db/schema";

const zUpdateProjectRole = z.object({
    projectId: z.uuid(),
    memberId: z.uuid(),
    projectRole: z.enum(["analyst", "manager"]),
});

type UpdateProjectRoleInput = z.input<typeof zUpdateProjectRole>;
type FieldErrors = Partial<Record<keyof UpdateProjectRoleInput, string[]>>;

export type UpdateProjectRoleResult =
    | { ok: true; res: typeof projectMembers.$inferSelect }
    | { ok: false; res: "unauthorized" | "not_in_project" | FieldErrors };

export async function updateProjectRoleAction(input: UpdateProjectRoleInput): Promise<UpdateProjectRoleResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zUpdateProjectRole.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, memberId } = parsed.data;

    if (!(await authorize("project:update-role"))) {
        return { ok: false, res: "unauthorized" };
    }

    const updated = await updateProjectRole(parsed.data);
    if (!updated.ok) {
        return { ok: false, res: updated.res };
    }

    // getMemberProjectIds is cached under this tag; it decides the member's permissions
    updateTag(`member:${memberId}:projects`);
    // the project's team list will be cached under this tag
    updateTag(`project:${projectId}:members`);

    return { ok: true, res: updated.res };
}
