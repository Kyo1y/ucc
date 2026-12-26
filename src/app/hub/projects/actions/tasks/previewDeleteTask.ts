"use server";

import { z } from "zod";
import { db } from "@/db";
import { authorize } from "@/lib/auth";
import { impactToken } from "@/db/tools/removal";
import { taskImpact } from "@/db/tools/tasks/taskImpact";

const zPreview = z.object({ projectId: z.uuid(), taskNo: z.uuid() });

export async function previewDeleteTaskAction(input: z.input<typeof zPreview>) {
    const parsed = zPreview.safeParse(input);
    if (!parsed.success) return { ok: false as const, res: z.flattenError(parsed.error).fieldErrors };
    const { projectId, taskNo } = parsed.data;
    if (!(await authorize("project:delete-task", projectId))) return { ok: false as const, res: "unauthorized" };

    // a plain read, no transaction or locks: deleteTask checks again under its locks
    const impact = await taskImpact(db, { projectId, taskNo });
    if (!impact.ok) return impact;

    const removal = { tasks: [], files: impact.res.files };
    return {
        ok: true as const,
        res: {
            tasks: [],
            // the browser needs names, not Drive ids
            files: impact.res.files.map(({ id, name }) => ({ id, name })),
            confirm: removal.files.length > 0,
            token: impactToken(removal),
        },
    };
}
