"use server";

import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { files, tasks } from "@/db/schema";
import { authorize } from "@/lib/auth";
import { impactToken } from "@/db/tools/sow/milestones/milestoneImpact";

const zPreview = z.object({ projectId: z.uuid(), taskNo: z.uuid() });

export async function previewDeleteTaskAction(input: z.input<typeof zPreview>) {
    const parsed = zPreview.safeParse(input);
    if (!parsed.success) return { ok: false as const, res: z.flattenError(parsed.error).fieldErrors };
    const { projectId, taskNo } = parsed.data;
    if (!(await authorize("project:delete-task", projectId))) return { ok: false as const, res: "unauthorized" };

    const [task] = await db.select({ title: tasks.title }).from(tasks)
        .where(and(eq(tasks.projectId, projectId), eq(tasks.taskNo, taskNo)));
    if (!task) return { ok: false as const, res: "task_not_found" };

    const attachments = await db.select({ id: files.id, name: files.name,  }).from(files)
        .where(and(eq(files.projectId, projectId), eq(files.taskNo, taskNo)));
    const impact = { tasks: [], files: attachments };
    return {
        ok: true as const,
        res: { ...impact, confirm: attachments.length > 0, token: impactToken(impact) },
    };
}
