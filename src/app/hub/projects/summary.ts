import { listProjectCheckIns } from "@/lib/checkIns";
import { listMembers } from "@/lib/members";
import { listProjectMembers, type listActiveProjects } from "@/lib/projects";
import { getProjectSow, listProjectDeliverables, listProjectMilestones } from "@/lib/sow";
import { listProjectTasks } from "@/lib/tasks";
import { listProjectTaskAssignments } from "@/lib/taskAssignments";
import { fromIcal } from "@/lib/meetingSchedule";
import { checkInDue, nyDay } from "@/domain/checkIns";
import type { Tone } from "@/components/brand";
import { dayOf, fmtShort, nextMeeting, toDays } from "./[projectId]/_sow/dates";
import { sowChecks, type Block } from "./[projectId]/_sow/checks";

// What the projects page shows about each project, worked out on the server
// from the same cached helpers the project page uses. Days are "YYYY-MM-DD"

type Project = Awaited<ReturnType<typeof listActiveProjects>>[number];
export type Summary = Awaited<ReturnType<typeof summarize>>;
export type OngoingSummary = Extract<Summary, { status: "ongoing" }>;
export type OpenSummary = Extract<Summary, { status: "open" }>;

// the project page's health words and colors (STATUS in _ongoing/checkin.tsx,
// a client module, so its values can't be read from server components)
export const HEALTH: Record<"good" | "risk" | "stalled", { label: string; tone: Tone; text: string }> = {
    good: { label: "On track", tone: "success", text: "text-success" },
    risk: { label: "At risk", tone: "warning", text: "text-warning" },
    stalled: { label: "Stalled", tone: "danger", text: "text-destructive" },
};

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// days since the client was last in touch, as of the latest check-in; null before the first
export const contactDays = (p: OngoingSummary, today: string) => p.latest ? toDays(today) - toDays(p.latest.lastClientContact) : null;
// quiet for 10 days is a warning, 14 is a problem
export const contactColor = (days: number) => days >= 14 ? "text-destructive" : days >= 10 ? "text-warning" : "";

export function summarize(project: Project, today: string) {
    return project.status === "ongoing" ? ongoing(project, today) : open(project);
}

async function ongoing(project: Project, today: string) {
    const id = project.id;
    const [sow, milestones, deliverables, tasks, assignments, checkIns, team] = await Promise.all([
        getProjectSow(id),
        listProjectMilestones(id),
        listProjectDeliverables(id),
        listProjectTasks(id),
        listProjectTaskAssignments(id),
        listProjectCheckIns(id),
        listProjectMembers(id),
    ]);
    const milestoneTitle = (mid: string | null) => milestones.find((m) => m.id === mid)?.title;

    // one entry per deliverable, in due order: the progress bar
    const plan = deliverables
        .map((d) => ({
            id: d.id,
            title: d.title,
            milestone: milestoneTitle(d.milestoneId) ?? "",
            end: dayOf(d.endDate),
            doneOn: d.completedAt ? nyDay(d.completedAt) : null,
            late: !d.completedAt && dayOf(d.endDate) < today,
        }))
        .sort((a, b) => a.end.localeCompare(b.end));

    // tasks still to do, soonest first, no date last
    const openTasks = tasks
        .filter((t) => t.status === "ongoing")
        .map((t) => {
            const deadline = t.deadline ? dayOf(t.deadline) : null;
            const deliverable = deliverables.find((d) => d.id === t.deliverableId)?.title;
            return {
                projectId: id,
                taskNo: t.taskNo,
                title: t.title,
                deliverableId: t.deliverableId,
                place: [milestoneTitle(t.milestoneId), deliverable].filter(Boolean).join(" › ") || "Project-wide",
                deadline,
                late: !!deadline && deadline < today,
                assignees: assignments.filter((a) => a.taskNo === t.taskNo).map((a) => a.memberId),
            };
        })
        .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));

    // check-ins start the week the SOW was signed, as on the project page
    const checkInStart = nyDay(sow?.signedAt ?? project.createdAt);
    const checkInWeeks = checkIns.map((c) => c.weekOf);
    const due = checkInDue(today, checkInStart, checkInWeeks);
    const latest = [...checkIns].sort((a, b) => b.weekOf.localeCompare(a.weekOf))[0] ?? null;

    // the next client and team meetings, soonest first
    const schedules = sow ? [{ label: "Client", ical: sow.clientSync }, { label: "Team", ical: sow.teamSync }] : [];
    const meetings = schedules
        .flatMap(({ label, ical }) => {
            const schedule = fromIcal(ical);
            const day = schedule && nextMeeting(schedule, today);
            return schedule && day ? [{ label, day, time: schedule.time }] : [];
        })
        .sort((a, b) => `${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`));

    return {
        status: "ongoing" as const,
        id,
        name: project.name,
        clientId: project.clientId,
        pm: team.find((m) => m.projectRole === "manager") ?? null,
        team,
        plan,
        next: plan.find((d) => !d.doneOn) ?? null,
        tasks: openTasks,
        due,
        // the day check-ins start and the Fridays already sent, for counting a given week
        checkInStart,
        checkInWeeks,
        latest: latest && { status: latest.status, weekOf: latest.weekOf, lastClientContact: latest.lastClientContact },
        meetings,
        nextMeet: meetings[0] ?? null,
    };
}

// what the SOW's missing, in a word or two per block of the editor
const MISSING: Record<Block, string> = {
    team: "a PM",
    chain: "e-board signers",
    goals: "goals",
    responsibilities: "client responsibilities",
    meetings: "meetings",
    timeline: "a timeline",
};

async function open(project: Project) {
    const id = project.id;
    const [sow, milestones, deliverables, team, members] = await Promise.all([
        getProjectSow(id),
        listProjectMilestones(id),
        listProjectDeliverables(id),
        listProjectMembers(id),
        listMembers(),
    ]);

    // where the SOW is: a pill and a line under it
    let stage: { tone: Tone; label: string; detail: string };
    if (sow?.signedFileId) {
        stage = { tone: "success", label: "Ready to start", detail: `Signed ${fmtShort(nyDay(sow.signedAt ?? new Date()))}` };
    } else if (sow?.status === "ready") {
        stage = { tone: "neutral", label: "Waiting for signatures", detail: "SOW is finished" };
    } else {
        // no SOW row yet means nobody has opened the editor
        const missing = sow
            ? [...new Set(sowChecks({ sow, milestones, deliverables, team, members }).filter((c) => !c.done).map((c) => MISSING[c.block]))]
            : ["everything"];
        stage = missing.length
            ? { tone: "warning", label: "SOW not finished", detail: `Missing ${andList(missing)}` }
            // all filled in: the only step left is Mark ready in the editor
            : { tone: "accent", label: "Not marked ready", detail: "Everything's filled in, waiting to be marked ready" };
    }
    // who signs off on the SOW; null until picked
    const nameOf = (memberId: string | null | undefined) => members.find((m) => m.id === memberId)?.name ?? null;

    return {
        status: "open" as const,
        id,
        name: project.name,
        clientId: project.clientId,
        pm: team.find((m) => m.projectRole === "manager") ?? null,
        team,
        stage,
        // the signed SOW is uploaded: nothing left for the signers
        signed: !!sow?.signedFileId,
        chain: [
            { label: "Executive director", id: sow?.execDirector ?? null, name: nameOf(sow?.execDirector) },
            { label: "G/A director", id: sow?.directorGa ?? null, name: nameOf(sow?.directorGa) },
            { label: "Executive manager", id: sow?.execManager ?? null, name: nameOf(sow?.execManager) },
        ],
    };
}

// ["a", "b", "c"] -> "a, b and c"
function andList(items: string[]) {
    return items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items.join("");
}
