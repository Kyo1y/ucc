import { db } from "@/db";
import { projects, sow } from "../../schema";
import { and, eq } from "drizzle-orm";
import { WriteRes } from "../types/writeRes";

type UpdateProjectInput = Pick<typeof projects.$inferSelect, "id">
    & Partial<Pick<typeof projects.$inferInsert, "name" | "description" | "status" | "driveFolderId">>
    & { expectedStatus?: typeof projects.$inferSelect.status };

export async function updateProject(input: UpdateProjectInput): Promise<WriteRes> {
    const { id, expectedStatus, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    // one transaction so the SOW can't be reopened between the check and the update
    return db.transaction(async (tx) => {
        // a project goes ongoing only with a ready SOW that has its signed file attached
        if (fields.status === "ongoing") {
            // lock the SOW row so a concurrent reopen waits until we're done
            const [projectSow] = await tx.select({ status: sow.status, signedFileId: sow.signedFileId })
                .from(sow)
                .where(eq(sow.projectId, id))
                .for("update");
            if (!projectSow)
                return {
                    ok: false as const,
                    res: "sow_not_found" as const
                };
            if (projectSow.status !== "ready")
                return {
                    ok: false as const,
                    res: "sow_not_ready" as const
                };
            if (!projectSow.signedFileId)
                return {
                    ok: false as const,
                    res: "signed_sow_missing" as const
                };
        }

        const [project] = await tx.update(projects).set(fields).where(and(eq(projects.id, id), expectedStatus ? eq(projects.status, expectedStatus) : undefined)).returning();
        // if project doesn't exist
        if (!project)
            return {
                ok: false as const,
                res: "project_not_found" as const
            };
        return { ok: true as const, res: project };
    });
}
