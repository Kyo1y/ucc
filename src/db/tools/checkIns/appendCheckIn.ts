import { db } from "@/db";
import { checkIns } from "../../schema";
import { and, eq, sql, type AnyColumn } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type AppendCheckInInput = Pick<typeof checkIns.$inferSelect, "projectId" | "id">
    & Partial<Pick<typeof checkIns.$inferInsert, "report" | "blockers">>;

const PREFIX = "Added later: ";

// the column's text, a blank line, then the added text; concat_ws skips a null
// column, so adding to an empty field doesn't start with a blank line
function appended(column: AnyColumn, text: string) {
    return sql`concat_ws(${"\n\n"}::text, ${column}, ${PREFIX + text}::text)`;
}

// adds to the end of a sent check-in's report or blockers; what was sent stays as it was
export async function appendCheckIn(input: AppendCheckInInput): Promise<WriteRes> {
    const { projectId, id, report, blockers } = input;
    const set = {
        ...(report ? { report: appended(checkIns.report, report) } : {}),
        ...(blockers ? { blockers: appended(checkIns.blockers, blockers) } : {}),
    };
    // drizzle throws on an empty set()
    if (Object.keys(set).length === 0)
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    const [checkIn] = await db.update(checkIns)
        .set(set)
        .where(and(
            eq(checkIns.projectId, projectId),
            eq(checkIns.id, id),
        ))
        .returning();
    // if the check-in doesn't exist
    if (!checkIn)
        return {
            ok: false as const,
            res: "check_in_not_found" as const
        };
    return { ok: true as const, res: checkIn };
}
