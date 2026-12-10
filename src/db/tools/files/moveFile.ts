import { db } from "@/db";
import { files } from "../../schema";
import { DrizzleQueryError, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type MoveFileInput = Pick<typeof files.$inferSelect, "id">
    & Partial<Pick<typeof files.$inferInsert, "deliverableNo" | "taskNo">>;

export async function moveFile(input: MoveFileInput): Promise<WriteRes> {
    // a file belongs to one task or one deliverable, not both
    if (input.taskNo && input.deliverableNo)
        return {
            ok: false as const,
            res: "task_or_deliverable_only" as const
        };
    if (!input.taskNo && !input.deliverableNo)
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    // a task's deliverable is found through tasks.deliverable_no, so the file only stores task_no
    const fields = input.taskNo
        ? { scope: "task" as const, taskNo: input.taskNo, deliverableNo: null }
        : { scope: "deliverable" as const, deliverableNo: input.deliverableNo, taskNo: null };

    try {
        const [file] = await db.update(files)
            .set(fields)
            .where(eq(files.id, input.id))
            .returning();
        // if file doesn't exist
        if (!file)
            return {
                ok: false as const,
                res: "file_not_found" as const
            };
        return { ok: true as const, res: file };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if the task or deliverable doesn't exist in the file's project
        if (pg?.code === "23503")
            return {
                ok: false as const,
                res: input.taskNo ? "task_not_found" as const : "deliverable_not_found" as const
            };
        // if the file is an org/eboard file with no project
        if (pg?.code === "23514" && pg.constraint_name === "files_scope_shape")
            return {
                ok: false as const,
                res: "file_not_in_project" as const
            };

        // unexpected
        throw e;
    }
}
