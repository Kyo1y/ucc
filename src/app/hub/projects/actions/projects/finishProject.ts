"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth";
import { listAllProjects } from "@/lib/projects";
import { updateProject } from "@/db/tools/projects/updateProject";

const zFinishProject = z.object({
    projectId: z.uuid(),
    status: z.enum(["completed", "closed"]),
    confirmation: z.string(),
});

export async function finishProjectAction(input: z.input<typeof zFinishProject>) {
    const parsed = zFinishProject.safeParse(input);
    if (!parsed.success) return { ok: false as const, res: z.flattenError(parsed.error).fieldErrors };
    const { projectId, status, confirmation } = parsed.data;

    if (!(await authorize("project:update", projectId))) return { ok: false as const, res: "unauthorized" };
    const project = (await listAllProjects()).find((p) => p.id === projectId);
    if (!project) return { ok: false as const, res: "project_not_found" };
    if (project.status !== "ongoing") return { ok: false as const, res: "project_not_ongoing" };
    const verb = status === "closed" ? "close" : "complete";
    if (confirmation !== `${verb} ${project.name}`) return { ok: false as const, res: "project_confirmation_required" };

    const finished = await updateProject({ id: projectId, status, expectedStatus: "ongoing" });
    if (!finished.ok) return { ok: false as const, res: finished.res };
    updateTag("projects");
    redirect("/hub/projects");
}
