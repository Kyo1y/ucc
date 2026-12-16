"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { updateProject } from "@/db/tools/projects/updateProject";
import type { projects } from "@/db/schema";

const zStartProject = z.object({
    projectId: z.uuid(),
});

type StartProjectInput = z.input<typeof zStartProject>;
type FieldErrors = Partial<Record<keyof StartProjectInput, string[]>>;

export type StartProjectResult =
    | { ok: true; res: typeof projects.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "project_not_found"
            | "sow_not_found"
            | "sow_not_ready"
            | "signed_sow_missing"
            | FieldErrors;
      };

// open → ongoing; updateProject checks the SOW is ready and signed in the same transaction
export async function startProjectAction(input: StartProjectInput): Promise<StartProjectResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zStartProject.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    // the PM or e-board, the same people who finalize the SOW
    if (!(await authorize("project:sow", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const started = await updateProject({ id: parsed.data.projectId, status: "ongoing" });
    if (!started.ok) {
        return { ok: false, res: started.res };
    }

    // listAllProjects and listActiveProjects are cached under this tag; the project page reads its status from them
    updateTag("projects");

    return { ok: true, res: started.res };
}
