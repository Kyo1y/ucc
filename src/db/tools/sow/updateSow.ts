import { db } from "@/db";
import { sow } from "../../schema";
import { and, DrizzleQueryError, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type UpdateSowInput = Pick<typeof sow.$inferSelect, "projectId">
    & Partial<Pick<
        typeof sow.$inferInsert,
        "execDirector" | "directorGa" | "execManager" | "advisor"
        | "clientGoals" | "studentGoals" | "clientResponsibilities"
        | "clientSync" | "teamSync"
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
        const [updated] = await db.update(sow)
            .set(fields)
            .where(and(eq(sow.projectId, projectId), eq(sow.status, "draft")))
            .returning();
        if (updated)
            return {
                ok: true as const,
                res: updated
            };

        // nothing updated: either the SOW doesn't exist or it isn't a draft
        const [existing] = await db.select({ status: sow.status })
            .from(sow)
            .where(eq(sow.projectId, projectId));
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
            pg.constraint_name === "sow_exec_director_members_id_fk" ||
            pg.constraint_name === "sow_director_ga_members_id_fk" ||
            pg.constraint_name === "sow_exec_manager_members_id_fk"
        ))
            return {
                ok: false as const,
                res: "member_not_found" as const
            };

        // if the chosen e-board member already holds another SOW position
        if (pg?.code === "23514" && pg.constraint_name === "sow_distinct_people")
            return {
                ok: false as const,
                res: "same_person_twice" as const
            };

        // unexpected
        throw e;
    }
}
