import { db } from "@/db";
import { cacheTag } from "next/cache";
import { milestoneDeliverables, sow, sowMilestones } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function getProjectSow(projectId: string) {
    "use cache";
    cacheTag(`project:${projectId}:sow`);

    const [projectSow] = await db.select().from(sow).where(eq(sow.projectId, projectId));
    // undefined if the project has no SOW
    return projectSow;
}

export async function listProjectDeliverables(projectId: string) {
    "use cache";
    cacheTag(`project:${projectId}:deliverables`);

    // grouped by milestone, in display order within each
    return await db.select().from(milestoneDeliverables).where(
        eq(milestoneDeliverables.projectId, projectId)
    ).orderBy(milestoneDeliverables.milestoneId, milestoneDeliverables.position);
}

export async function listProjectMilestones(projectId: string) {
    "use cache";
    cacheTag(`project:${projectId}:milestones`);

    return await db.select().from(sowMilestones).where(
        eq(sowMilestones.projectId, projectId)
    ).orderBy(sowMilestones.position);
}
