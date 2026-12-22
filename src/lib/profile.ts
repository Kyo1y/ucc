import type { projects } from "@/db/schema";
import { listAllClients } from "@/lib/clients";
import { getMember } from "@/lib/members";
import { getMemberProjectHistory, listAllProjects } from "@/lib/projects";
import { getProjectSow, listProjectDeliverables } from "@/lib/sow";
import { getAssignmentHistory } from "@/lib/taskAssignments";
import { listProjectTasks } from "@/lib/tasks";
import { latestStartedTerm, listProjectTerms } from "@/lib/terms";
import { getTermName } from "@/db/tools/terms/createTerm";

// Everything a profile page shows, put together from the cached loaders the rest of the
// hub already uses. Nothing here is cached on its own, so there is no profile tag to
// forget: completing a task, shipping a deliverable or finishing a project clears the
// tags those loaders already carry, and the next visit sees it

// analyst and manager come from project_members; the e-board ones from the SOW's slots
export type ProfileRole = "analyst" | "manager" | "execDirector" | "execManager" | "directorGa";

export type ProfileProject = {
    id: string;
    name: string;
    client: string;
    // the latest term the project runs in, like "Fall 2026"; null if it has none
    term: string | null;
    status: (typeof projects.$inferSelect)["status"];
    role: ProfileRole;
    // their own tasks there: completed, how many of those had a deadline, and met it
    tasks: { done: number; dated: number; onTime: number };
    // the whole team's completed deliverables
    deliverables: number;
};

const WEEK = 7 * 24 * 60 * 60 * 1000;

// the SOW slots, in the order a person in two of them is listed under
const SOW_SLOTS = ["execDirector", "execManager", "directorGa"] as const;

export async function getProfile(memberId: string) {
    const member = await getMember(memberId);
    if (!member || member.status === "disabled") return { ok: false as const, res: "member_not_found" as const };

    const [memberships, assigned, allProjects, clients, projectTerms] = await Promise.all([
        // every project they've been on, left ones too: a profile is their history
        getMemberProjectHistory(memberId),
        getAssignmentHistory(memberId),
        listAllProjects(),
        listAllClients(),
        listProjectTerms(),
    ]);

    // which role they have on each project. A SOW slot wins over a team role, so
    // nobody is listed twice
    const sows = await Promise.all(allProjects.map((p) => getProjectSow(p.id)));
    const roles = new Map<string, ProfileRole>(memberships.map((m) => [m.projectId, m.projectRole]));
    for (const s of sows) {
        const slot = s && SOW_SLOTS.find((k) => s[k] === memberId);
        if (slot) roles.set(s.projectId, slot);
    }

    const theirs = allProjects.filter((p) => roles.has(p.id));
    const [taskLists, deliverableLists] = await Promise.all([
        Promise.all(theirs.map((p) => listProjectTasks(p.id))),
        Promise.all(theirs.map((p) => listProjectDeliverables(p.id))),
    ]);

    const clientName = new Map(clients.map((c) => [c.id, c.name]));
    const mine = new Set(assigned.map((a) => `${a.projectId}:${a.taskNo}`));
    // listProjectTerms is earliest first, so the last one written wins
    const latestTerm = new Map(projectTerms.map((t) => [t.projectId, t.termId]));

    // every task of theirs that's done, across all their projects
    const completed = taskLists.flat().filter(
        (t) => t.status === "completed" && t.completedAt && mine.has(`${t.projectId}:${t.taskNo}`),
    );

    const profileProjects: ProfileProject[] = theirs.map((p, i) => {
        const done = completed.filter((t) => t.projectId === p.id);
        const dated = done.filter((t) => t.deadline);
        return {
            id: p.id,
            name: p.name,
            client: clientName.get(p.clientId) ?? "",
            term: latestTerm.has(p.id) ? getTermName(latestTerm.get(p.id)!) : null,
            status: p.status,
            role: roles.get(p.id)!,
            tasks: {
                done: done.length,
                dated: dated.length,
                onTime: dated.filter((t) => t.completedAt! <= t.deadline!).length,
            },
            deliverables: deliverableLists[i].filter((d) => d.completedAt).length,
        };
    });

    return { ok: true as const, res: { member, projects: profileProjects, weeks: taskWeeks(completed.map((t) => t.completedAt!)) } };
}

// tasks completed in each week of the current term (or the last one, between terms),
// counted from the term's first day up to this week
function taskWeeks(completedAt: Date[]) {
    const today = new Date();
    const term = latestStartedTerm(today);
    const end = today < term.endsOn ? today : term.endsOn;
    const counts = Array.from({ length: Math.floor((end.getTime() - term.startsOn.getTime()) / WEEK) + 1 }, () => 0);
    for (const at of completedAt) {
        const week = Math.floor((at.getTime() - term.startsOn.getTime()) / WEEK);
        if (week >= 0 && week < counts.length) counts[week]++;
    }
    return { term: getTermName(term.id), counts };
}

export type Profile = Extract<Awaited<ReturnType<typeof getProfile>>, { ok: true }>["res"];
