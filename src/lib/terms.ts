import { db } from "@/db";
import { cacheTag } from "next/cache";
import { projectTerms, terms } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getTermDates } from "@/db/tools/terms/createTerm";

// every project's terms, earliest first. Tagged "projects": terms are only bound when a
// project is created, and createProject already clears that tag. If terms ever get their
// own action, give this its own tag there
export async function listProjectTerms() {
    "use cache";
    cacheTag("projects");

    return await db.select({ projectId: projectTerms.projectId, termId: projectTerms.termId })
        .from(projectTerms)
        .innerJoin(terms, eq(projectTerms.termId, terms.id))
        .orderBy(asc(terms.startsOn));
}

// the term going on now, or the last one if it's a break between terms
export function latestStartedTerm(today: Date) {
    const year = today.getUTCFullYear() % 100;
    const candidates = [year, year - 1].flatMap((y) =>
        ["WI", "SP", "SU", "FA"].map((code) => {
            const id = `${code}${String(y).padStart(2, "0")}`;
            return { id, ...getTermDates(id) };
        }),
    );
    return candidates
        .filter((t) => t.startsOn <= today)
        .reduce((latest, t) => (t.startsOn > latest.startsOn ? t : latest));
}
