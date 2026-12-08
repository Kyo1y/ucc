import { db } from "@/db";
import { projects } from "../../schema";
import { eq } from "drizzle-orm";
import { WriteRes } from "../types/writeRes";

type UpdateProjectInput = Pick<typeof projects.$inferSelect, "id">
    & Partial<Pick<typeof projects.$inferInsert, "name" | "description" | "status">>;

export async function updateProject(input: UpdateProjectInput): Promise<WriteRes> {
    const { id, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    const [project] = await db.update(projects).set(fields).where(eq(projects.id, id)).returning();
    // if project doesn't exist
    if (!project)
        return {
            ok: false as const,
            res: "project_not_found" as const
        };
    return { ok: true as const, res: project };
}
