import { db } from "@/db";
import { files } from "../../schema";
import { DrizzleQueryError, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

// where the file goes, inside its own project; a deliverable needs its milestone to be found
type MoveTarget =
    | { kind: "project" }
    | { kind: "milestone"; milestoneId: string }
    | { kind: "deliverable"; milestoneId: string; deliverableId: string }
    | { kind: "task"; taskNo: string };

type MoveFileInput = Pick<typeof files.$inferSelect, "id"> & { target: MoveTarget };

export async function moveFile(input: MoveFileInput): Promise<WriteRes> {
    const { target } = input;
    // set the target's columns and clear the others, so the row matches files_scope_shape;
    // a task file stores only task_no: where the task itself is attached lives on the task
    const fields =
        target.kind === "project" ? { scope: "project" as const, milestoneId: null, deliverableId: null, taskNo: null }
        : target.kind === "milestone" ? { scope: "milestone" as const, milestoneId: target.milestoneId, deliverableId: null, taskNo: null }
        : target.kind === "deliverable" ? { scope: "deliverable" as const, milestoneId: target.milestoneId, deliverableId: target.deliverableId, taskNo: null }
        : { scope: "task" as const, milestoneId: null, deliverableId: null, taskNo: target.taskNo };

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
        // the FKs include project_id, so a target from another project counts as not found
        if (pg?.code === "23503" && pg.constraint_name === "deliverable_fk")
            return {
                ok: false as const,
                res: "deliverable_not_found" as const
            };
        if (pg?.code === "23503" && pg.constraint_name === "milestone_fk")
            return {
                ok: false as const,
                res: "milestone_not_found" as const
            };
        if (pg?.code === "23503" && pg.constraint_name === "files_project_id_task_no_tasks_project_id_task_no_fk")
            return {
                ok: false as const,
                res: "task_not_found" as const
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
