import type { listProjectDeliverables, listProjectMilestones } from "@/lib/sow";

type Milestone = Awaited<ReturnType<typeof listProjectMilestones>>[number];
type Deliverable = Awaited<ReturnType<typeof listProjectDeliverables>>[number];

// each milestone, in order, with its deliverables and the dates they span;
// the last milestone is the final deliverable
export function buildTimeline(milestones: Milestone[], deliverables: Deliverable[]) {
    return milestones.map((m) => {
        const own = deliverables.filter((d) => d.milestoneId === m.id);
        // null when the milestone has no deliverables yet
        const start = own.length ? new Date(Math.min(...own.map((d) => d.startDate.getTime()))) : null;
        const end = own.length ? new Date(Math.max(...own.map((d) => d.endDate.getTime()))) : null;
        return { ...m, deliverables: own, start, end };
    });
}
