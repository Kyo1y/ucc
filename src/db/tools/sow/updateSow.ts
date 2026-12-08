import { db } from "@/db";
import { projectSow } from "../../schema";
import { and, DrizzleQueryError, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type UpdateSowInput = Pick<typeof projectSow.$inferSelect, "projectId">
    & Partial<Pick<
        typeof projectSow.$inferInsert,
        "clientGoals" | "studentGoals"
        | "clientMeetingSchedule" | "internalMeetingSchedule"
        | "executiveManagerId" | "gaDirectorId" | "executiveDirectorId"
        | "kenneyCenterAdvisorName" | "kenneyCenterAdvisorEmail"
        | "staffAdvisorName" | "staffAdvisorEmail"
    >>;

export async function updateSow(input: UpdateSowInput): Promise<WriteRes> {
    const { projectId, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    try {
        // only drafts can be edited
        const [sow] = await db.update(projectSow)
            .set(fields)
            .where(and(eq(projectSow.projectId, projectId), eq(projectSow.status, "draft")))
            .returning();
        if (sow)
            return {
                ok: true as const,
                res: sow
            };

        // nothing updated: either the SOW doesn't exist or it isn't a draft
        const [existing] = await db.select({ status: projectSow.status })
            .from(projectSow)
            .where(eq(projectSow.projectId, projectId));
        if (!existing)
            return {
                ok: false as const,
                res: "sow_not_found" as const
            };
        return {
            ok: false as const,
            res: "sow_not_draft" as const
        };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if a chosen e-board member doesn't exist
        if (pg?.code === "23503" && (
            pg.constraint_name === "project_sow_executive_manager_id_members_id_fk" ||
            pg.constraint_name === "project_sow_ga_director_id_members_id_fk" ||
            pg.constraint_name === "project_sow_executive_director_id_members_id_fk"
        ))
            return {
                ok: false as const,
                res: "member_not_found" as const
            };

        // unexpected
        throw e;
    }
}
