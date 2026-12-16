import { db } from "@/db";
import { projects, projectTerms, sow, terms } from "@/db/schema";
import { DrizzleQueryError } from "drizzle-orm";
import postgres from "postgres";
import { WriteRes } from "../types/writeRes";
import { getTermDates, getTermName } from "../terms/createTerm";

type SetupProjectInput = Pick<
    typeof projects.$inferInsert,
    "clientId" | "name" | "description"
> & Pick<typeof projectTerms.$inferInsert, "termId">;

// creates the project, binds it to its term and gives it an empty draft SOW;
// one transaction, so either all of it is saved or none of it
export async function setupProject(input: SetupProjectInput): Promise<WriteRes> {
    const { termId, ...projectInput } = input;
    const { startsOn, endsOn } = getTermDates(termId);

    try {
        return await db.transaction(async (tx) => {
            const [project] = await tx.insert(projects).values(projectInput).returning();

            // terms are shared by projects; the first project in a term creates it
            await tx.insert(terms).values({
                id: termId,
                name: getTermName(termId),
                startsOn: startsOn.toISOString().slice(0, 10),
                endsOn: endsOn.toISOString().slice(0, 10),
            }).onConflictDoNothing();

            await tx.insert(projectTerms).values({ projectId: project.id, termId });
            await tx.insert(sow).values({
                projectId: project.id,
                // from the SOW template; the PM can edit them
                clientResponsibilities: [
                    "Provide necessary data, systems, and subject matter expert access.",
                    "Ensure availability of key personnel for scheduled check-ins.",
                ],
            });

            return { ok: true as const, res: project };
        });
    } catch (e) {
        // any error inside the transaction rolls all of it back before we get here
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if such client doesn't exist
        if (pg?.code === "23503" && pg.constraint_name === "projects_client_id_clients_id_fk")
            return { ok: false as const, res: "client_not_found" as const };
        // unexpected
        throw e;
    }
}
