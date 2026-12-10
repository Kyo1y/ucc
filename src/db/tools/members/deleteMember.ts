import { db } from "@/db";
import { members } from "../../schema";
import { DrizzleQueryError, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type DeleteMemberInput = Pick<typeof members.$inferSelect, "id">;

export async function deleteMember(input: DeleteMemberInput): Promise<WriteRes> {
    try {
        const [member] = await db.delete(members).where(eq(members.id, input.id)).returning();
        // if member doesn't exist
        if (!member)
            return {
                ok: false as const,
                res: "member_not_found" as const
            };
        return {
            ok: true as const,
            res: member
        };
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if member is on a project
        if (pg?.code === "23503" && pg.constraint_name === "project_members_member_id_members_id_fk")
            return {
                ok: false as const,
                res: "member_on_project" as const
            };
        // if member is named on a SOW
        if (pg?.code === "23503" && (
            pg.constraint_name === "project_sow_executive_manager_id_members_id_fk" ||
            pg.constraint_name === "project_sow_ga_director_id_members_id_fk" ||
            pg.constraint_name === "project_sow_executive_director_id_members_id_fk"
        ))
            return {
                ok: false as const,
                res: "member_on_sow" as const
            };

        // unexpected
        console.error("Deleting Member Failed", e);
        throw e;
    }
}
