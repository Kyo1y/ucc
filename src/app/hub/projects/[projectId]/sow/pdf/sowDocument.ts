import type { listActiveClients } from "@/lib/clients";
import type { listMembers } from "@/lib/members";
import type { listProjectMembers } from "@/lib/projects";
import type { getProjectSow, listProjectDeliverables, listProjectMilestones } from "@/lib/sow";
import { fromIcal } from "@/lib/meetingSchedule";
import { buildTimeline } from "@/lib/timeline";
import { dayList, dayOf, fmtLong, fmtTime, longRange } from "../../_sow/dates";

// Turns a ready SOW's rows into the shape of the paper template
// ("Statement Of Work (1).pdf"), section by section, with every date and
// meeting already written out as text. The PDF component only lays it out

type Sow = NonNullable<Awaited<ReturnType<typeof getProjectSow>>>;
type Milestone = Awaited<ReturnType<typeof listProjectMilestones>>[number];
type Deliverable = Awaited<ReturnType<typeof listProjectDeliverables>>[number];
type Client = Awaited<ReturnType<typeof listActiveClients>>[number];
type TeamMember = Awaited<ReturnType<typeof listProjectMembers>>[number];
type Member = Awaited<ReturnType<typeof listMembers>>[number];

// a person as the form lists them; "" for anything missing, printed as a blank line
export type Contact = { name: string; email: string; phone: string };
// a recurring meeting as a row of the timeline table
export type Meeting = { description: string; when: string };

export type SowDocument = {
    clientName: string; // the organization, the client's signature heading
    // header
    clientPrimary: Contact;
    clientSecondary: Contact | null;
    projectManager: Contact;
    execManager: Contact;
    // 1. goals
    clientGoals: string[];
    studentGoals: string[];
    // 2. structure (executive manager and PM come from the header)
    analysts: string[];
    // 3. timeline: one row per milestone, then the two meetings
    milestones: { title: string; description: string; dates: string }[];
    clientMeeting: Meeting;
    teamMeeting: Meeting;
    // 4. chain of command, above the PM and executive manager
    directorGa: Contact;
    execDirector: Contact;
    advisor: string | null; // free text; the block is left out when null
    // 5. client responsibilities
    clientResponsibilities: string[];
    // 6. deliverables, numbered across milestones; the last milestone's are the final ones
    deliverables: { label: string; title: string; description: string }[];
};

type Input = {
    sow: Sow;
    milestones: Milestone[];
    deliverables: Deliverable[];
    client: Client | undefined; // undefined if the client was archived
    team: TeamMember[];
    members: Member[];
};

export function toSowDocument(input: Input) {
    const { sow, client, team, members } = input;
    // only a ready SOW is frozen and complete
    if (sow.status !== "ready")
        return { ok: false as const, res: "sow_not_ready" as const };
    if (!client)
        return { ok: false as const, res: "client_not_found" as const };

    // the people were checked when the SOW was marked ready, but someone can
    // be removed or disabled afterwards
    const pm = team.find((t) => t.projectRole === "manager");
    if (!pm)
        return { ok: false as const, res: "missing_project_manager" as const };
    const person = (id: string | null) => members.find((m) => m.id === id);
    const execManager = person(sow.execManager);
    if (!execManager)
        return { ok: false as const, res: "missing_exec_manager" as const };
    const directorGa = person(sow.directorGa);
    if (!directorGa)
        return { ok: false as const, res: "missing_director_ga" as const };
    const execDirector = person(sow.execDirector);
    if (!execDirector)
        return { ok: false as const, res: "missing_exec_director" as const };

    const timeline = buildTimeline(input.milestones, input.deliverables);
    const last = timeline.at(-1);

    // "Deliverable 1, 2, …" through the milestones; the last milestone's are
    // "Final Deliverable", numbered only if there's more than one
    let n = 0;
    const deliverables = timeline.flatMap((m) =>
        m.deliverables.map((d, i) => ({
            label: m !== last ? `Deliverable ${++n}`
                : m.deliverables.length === 1 ? "Final Deliverable"
                : `Final Deliverable ${i + 1}`,
            title: d.title,
            description: d.description,
        })),
    );

    const secondary = client.secondaryContactName || client.secondaryEmail || client.secondaryPhone;

    const res: SowDocument = {
        clientName: client.name,
        clientPrimary: { name: client.contactName ?? "", email: client.email, phone: client.phone },
        clientSecondary: secondary ? {
            name: client.secondaryContactName ?? "",
            email: client.secondaryEmail ?? "",
            phone: client.secondaryPhone ?? "",
        } : null,
        projectManager: contact(pm),
        execManager: contact(execManager),
        clientGoals: sow.clientGoals,
        studentGoals: sow.studentGoals,
        analysts: team.filter((t) => t.projectRole === "analyst").map((t) => t.name),
        milestones: timeline.map((m) => ({
            title: m.title,
            description: m.description,
            dates: m.start && m.end ? dateRange(dayOf(m.start), dayOf(m.end)) : "",
        })),
        clientMeeting: meeting(sow.clientSync),
        teamMeeting: meeting(sow.teamSync),
        directorGa: contact(directorGa),
        execDirector: contact(execDirector),
        advisor: sow.advisor?.trim() || null,
        clientResponsibilities: sow.clientResponsibilities,
        deliverables,
    };
    return { ok: true as const, res };
}

function contact(p: { name: string; email: string; phone: string | null }): Contact {
    return { name: p.name, email: p.email, phone: p.phone ?? "" };
}

// "Jan 12, 2027" for a single day, else "Jan 12 – Feb 3, 2027"
function dateRange(start: string, end: string) {
    return start === end ? fmtLong(start) : longRange(start, end);
}

// "Weekly sync, 60 min" / "Mon & Thu · 6:30 PM ET, from Jan 12, 2027"
function meeting(ical: string): Meeting {
    const s = fromIcal(ical);
    // a ready SOW always has both meetings; blank rather than fail if one won't parse
    if (!s) return { description: "", when: "" };
    return {
        description: `${s.interval === 2 ? "Every-other-week" : "Weekly"} sync, ${s.minutes} min`,
        when: `${dayList(s.days)} · ${fmtTime(s.time)} ET, from ${fmtLong(s.firstDate)}`,
    };
}
