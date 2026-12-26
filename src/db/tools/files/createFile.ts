import { db } from "@/db";
import { files } from "../../schema";
import { DrizzleQueryError } from "drizzle-orm";
import postgres from "postgres";
import type { WriteRes } from "../types/writeRes";
import type { Executor } from "../types/executor";

// the database fills in id and createdAt; the files checks enforce which ids each scope needs
type CreateFileInput = Omit<typeof files.$inferInsert, "id" | "createdAt">;

// the database errors a valid-looking file can still hit, by constraint
const NOT_FOUND: Record<string, string> = {
    files_project_id_projects_id_fk: "project_not_found",
    milestone_fk: "milestone_not_found",
    deliverable_fk: "deliverable_not_found",
    files_project_id_task_no_tasks_project_id_task_no_fk: "task_not_found",
    files_uploaded_by_members_id_fk: "member_not_found",
};

export async function createFile(input: CreateFileInput, conn: Executor = db): Promise<WriteRes> {
    try {
        const [file] = await conn.insert(files).values(input).returning();
        return { ok: true as const, res: file };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // the same Drive file can only be saved once
        if (pg?.code === "23505" && pg.constraint_name === "files_drive_file_id_unique")
            return { ok: false as const, res: "file_already_exists" as const };
        // a project, milestone, deliverable, task or uploader that doesn't exist
        if (pg?.code === "23503" && pg.constraint_name && NOT_FOUND[pg.constraint_name])
            return { ok: false as const, res: NOT_FOUND[pg.constraint_name] };

        // unexpected, including a broken scope check: that's a bug in the caller
        throw e;
    }
}
