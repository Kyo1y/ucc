import type { SowData } from "./context";

// What's still missing before the SOW can be marked ready. Mirrors the checks
// in markSowReady (src/db/tools/sow/markSowReady.ts), which stays the
// authority; these run in the browser so the editor can say what's missing
// before anyone presses Mark ready

export type Block = "goals" | "responsibilities" | "meetings" | "timeline" | "team" | "chain";

export type Check = {
    key: string;
    label: string;
    done: boolean;
    group: "People" | "Scope" | "Meetings" | "Timeline";
    // the block it belongs to: its title shows how many of its checks are open
    block: Block;
    // the element id the checklist scrolls to and focuses
    target: string;
};

// the ids the checks jump to; the fields put the same ids on themselves
export const TARGET = {
    pm: "slot-pm",
    position: (key: Position) => `slot-${key}`,
    newBullet: (list: BulletList) => `list-${list}-new`,
    meeting: (which: "client" | "team") => `sync-${which}`,
    newMilestone: "field-draft-milestone",
    description: (id: string) => `field-${id}-desc`,
    newDeliverable: (milestoneId: string) => `field-draft-${milestoneId}`,
};

export type Position = "execManager" | "execDirector" | "directorGa";
export type BulletList = "clientGoals" | "studentGoals" | "clientResponsibilities";

export const POSITIONS: { key: Position; label: string; pick: string }[] = [
    { key: "execManager", label: "Executive manager", pick: "Pick an executive manager" },
    { key: "execDirector", label: "Executive director", pick: "Pick an executive director" },
    { key: "directorGa", label: "Director of GA", pick: "Pick a director of GA" },
];

export function sowChecks({ sow, milestones, deliverables, team, members }: Pick<SowData, "sow" | "milestones" | "deliverables" | "team" | "members">): Check[] {
    const checks: Check[] = [
        { key: "pm", group: "People", block: "team", label: "Add a project manager", done: team.some((t) => t.projectRole === "manager"), target: TARGET.pm },
    ];
    for (const p of POSITIONS) {
        const id = sow[p.key];
        const holder = members.find((m) => m.id === id);
        // someone who's left the e-board since they were picked has to be replaced
        const active = holder?.role === "eboard" && holder.status === "active";
        checks.push({
            key: p.key,
            group: "People",
            block: "chain",
            label: id && !active ? `Replace the ${p.label.toLowerCase()} (no longer active e-board)` : p.pick,
            done: !!id && active,
            target: TARGET.position(p.key),
        });
    }
    checks.push(
        { key: "clientGoals", group: "Scope", block: "goals", label: "Add a client goal", done: sow.clientGoals.length > 0, target: TARGET.newBullet("clientGoals") },
        { key: "studentGoals", group: "Scope", block: "goals", label: "Add a student goal", done: sow.studentGoals.length > 0, target: TARGET.newBullet("studentGoals") },
        { key: "clientResponsibilities", group: "Scope", block: "responsibilities", label: "Add a client responsibility", done: sow.clientResponsibilities.length > 0, target: TARGET.newBullet("clientResponsibilities") },
        { key: "teamSync", group: "Meetings", block: "meetings", label: "Set the team meeting", done: sow.teamSync.trim() !== "", target: TARGET.meeting("team") },
        { key: "clientSync", group: "Meetings", block: "meetings", label: "Set the client meeting", done: sow.clientSync.trim() !== "", target: TARGET.meeting("client") },
        { key: "milestones", group: "Timeline", block: "timeline", label: "Add a milestone", done: milestones.length > 0, target: TARGET.newMilestone },
    );
    // one line per problem, so each one jumps straight to its field
    for (const m of milestones) {
        const own = deliverables.filter((d) => d.milestoneId === m.id);
        if (!m.description.trim()) {
            checks.push({ key: `md-${m.id}`, group: "Timeline", block: "timeline", label: `Describe “${m.title}”`, done: false, target: TARGET.description(m.id) });
        }
        if (own.length === 0) {
            checks.push({ key: `mx-${m.id}`, group: "Timeline", block: "timeline", label: `Add a deliverable to “${m.title}”`, done: false, target: TARGET.newDeliverable(m.id) });
        }
        for (const d of own) {
            if (!d.description.trim()) {
                checks.push({ key: `dd-${d.id}`, group: "Timeline", block: "timeline", label: `Describe “${d.title}”`, done: false, target: TARGET.description(d.id) });
            }
        }
    }
    return checks;
}

// what Mark ready's error codes mean, for when the server finds something
// the checks above didn't (someone else changed the SOW meanwhile)
export const NOT_READY: Record<string, string> = {
    missing_exec_director: "Pick an executive director.",
    missing_director_ga: "Pick a director of GA.",
    missing_exec_manager: "Pick an executive manager.",
    missing_client_goals: "Add at least one client goal.",
    missing_student_goals: "Add at least one student goal.",
    missing_client_responsibilities: "Add at least one client responsibility.",
    missing_client_sync: "Set the client meeting schedule.",
    missing_team_sync: "Set the team meeting schedule.",
    exec_director_not_active_eboard: "The executive director is no longer an active e-board member. Pick someone else.",
    director_ga_not_active_eboard: "The director of GA is no longer an active e-board member. Pick someone else.",
    exec_manager_not_active_eboard: "The executive manager is no longer an active e-board member. Pick someone else.",
    missing_project_manager: "Add a project manager.",
    missing_milestones: "Add at least one milestone.",
    milestone_without_deliverables: "Every milestone needs at least one deliverable.",
    milestone_missing_description: "Every milestone needs a description.",
    deliverable_missing_description: "Every deliverable needs a description.",
};
