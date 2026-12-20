// Fake data for the ongoing-project mock. Shapes follow the real tables
// (tasks, milestone_deliverables, files, ...) loosely; dates are days.
// Throwaway: delete this folder once the real view is built

import type { DoneItem } from "@/db/tools/types/doneItem";

export const TODAY = "2026-12-18";

export type TaskStatus = "ongoing" | "completed" | "cancelled";

export type Person = { id: string; name: string; email: string; phone?: string };
export type TeamMember = Person & { role: "manager" | "analyst" };

export type Milestone = { id: string; title: string; description: string };
export type Deliverable = {
    id: string;
    milestoneId: string;
    title: string;
    description: string;
    start: string;
    end: string;
    completedAt: string | null;
};
export type Task = {
    id: string;
    title: string;
    description: string;
    deadline: string | null;
    status: TaskStatus;
    completedAt: string | null; // the day it was marked done
    // both null: project-wide. Only milestoneId: a milestone's own task
    milestoneId: string | null;
    deliverableId: string | null;
    assignees: string[];
};
export type FileKind = "pdf" | "doc" | "sheet" | "slides" | "link";
export type MockFile = {
    id: string;
    name: string;
    kind: FileKind;
    scope: "project" | "sow" | "deliverable" | "task";
    deliverableId?: string;
    taskId?: string;
    uploadedBy: string;
    createdAt: string;
};

export const project = {
    name: "Volunteer Recruitment Strategy",
    description: "A playbook and sign-up flow to grow the weekend volunteer pool.",
    // when the signed SOW was attached: check-ins count from here
    signedAt: "2026-10-26",
};

export const client = {
    name: "Riverside Community Pantry",
    contactName: "Dana Whitfield",
    email: "dana@riversidepantry.org",
    phone: "(518) 555-0142",
    secondaryContactName: "Luis Moreno",
    secondaryEmail: "luis@riversidepantry.org",
};

export const team: TeamMember[] = [
    { id: "maya", name: "Maya Chen", role: "manager", email: "chenm@union.edu", phone: "(518) 555-0101" },
    { id: "jordan", name: "Jordan Ellis", role: "analyst", email: "ellisj@union.edu" },
    { id: "priya", name: "Priya Raman", role: "analyst", email: "ramanp@union.edu" },
    { id: "sam", name: "Sam Okafor", role: "analyst", email: "okafors@union.edu" },
];

export const oversight = [
    { label: "Executive manager", name: "Daniel Kim" },
    { label: "Director of G/A", name: "Ava Torres" },
    { label: "Executive director", name: "Leah Brooks" },
    { label: "Advisor", name: "Kenney Center" },
];

export const meetings = [
    { label: "Team", when: "Mondays · 6:30 PM", time: "6:30 PM", length: "60 min", next: "2026-12-21" },
    { label: "Client", when: "Every other Friday · 4:00 PM", time: "4:00 PM", length: "30 min", next: "2026-12-18" },
];

export const milestones: Milestone[] = [
    { id: "m1", title: "Discovery", description: "Learn how volunteers find the pantry today." },
    { id: "m2", title: "Research", description: "Audit the data and compare with peer pantries." },
    { id: "m3", title: "Mid-term review", description: "Check direction with the client." },
    { id: "m4", title: "Build", description: "Make the playbook and the new sign-up flow." },
    { id: "m5", title: "Final", description: "Hand everything over." },
];

export const deliverables: Deliverable[] = [
    { id: "d1", milestoneId: "m1", title: "Kickoff meeting", description: "Agree on scope, contacts and cadence.", start: "2026-10-26", end: "2026-10-28", completedAt: "2026-10-28" },
    { id: "d2", milestoneId: "m1", title: "Stakeholder interviews", description: "Six interviews: staff, volunteers, a board member.", start: "2026-10-29", end: "2026-11-11", completedAt: "2026-11-12" },
    { id: "d3", milestoneId: "m2", title: "Volunteer data audit", description: "Two years of sign-up and shift data.", start: "2026-11-09", end: "2026-11-20", completedAt: "2026-11-21" },
    { id: "d4", milestoneId: "m2", title: "Peer pantry benchmark", description: "How five regional pantries recruit.", start: "2026-11-16", end: "2026-12-04", completedAt: "2026-12-05" },
    { id: "d5", milestoneId: "m3", title: "Mid-term check-in", description: "Present findings so far; confirm the build plan.", start: "2026-12-07", end: "2026-12-09", completedAt: "2026-12-09" },
    { id: "d6", milestoneId: "m4", title: "Recruitment playbook", description: "Personas, channels, message templates.", start: "2026-12-07", end: "2026-12-22", completedAt: null },
    { id: "d7", milestoneId: "m4", title: "Volunteer sign-up flow", description: "Replace the paper form with an online one.", start: "2026-12-10", end: "2026-12-16", completedAt: null },
    { id: "d8", milestoneId: "m4", title: "Social media calendar", description: "Three months of recruitment posts.", start: "2026-12-14", end: "2027-01-01", completedAt: null },
    { id: "d9", milestoneId: "m5", title: "Final report", description: "Findings, playbook, and next steps.", start: "2026-12-28", end: "2027-01-06", completedAt: null },
    { id: "d10", milestoneId: "m5", title: "Final presentation", description: "To pantry staff and board.", start: "2027-01-07", end: "2027-01-08", completedAt: null },
];

export const tasks: Task[] = [
    // Discovery
    { id: "t13", title: "Schedule the six interviews", description: "", deadline: "2026-10-30", completedAt: "2026-10-30", status: "completed", milestoneId: "m1", deliverableId: "d2", assignees: ["maya"] },
    { id: "t14", title: "Run interviews and take notes", description: "", deadline: "2026-11-11", completedAt: "2026-11-11", status: "completed", milestoneId: "m1", deliverableId: "d2", assignees: ["jordan", "sam"] },
    // Research
    { id: "t16", title: "Clean the shift spreadsheet", description: "", deadline: "2026-11-16", completedAt: "2026-11-16", status: "completed", milestoneId: "m2", deliverableId: "d3", assignees: ["sam"] },
    { id: "t15", title: "Compare five regional pantries", description: "", deadline: "2026-12-03", completedAt: "2026-12-03", status: "completed", milestoneId: "m2", deliverableId: "d4", assignees: ["priya", "sam"] },
    // Build: playbook
    { id: "t1", title: "Write recruitment personas", description: "Three personas from the interview themes: students, retirees, faith groups.", deadline: "2026-12-15", completedAt: null, status: "ongoing", milestoneId: "m4", deliverableId: "d6", assignees: ["jordan"] },
    { id: "t2", title: "Draft outreach email templates", description: "One per persona. Keep them under 150 words.", deadline: "2026-12-18", completedAt: null, status: "ongoing", milestoneId: "m4", deliverableId: "d6", assignees: ["priya"] },
    { id: "t3", title: "Synthesize interview notes into themes", description: "", deadline: "2026-12-11", completedAt: "2026-12-11", status: "completed", milestoneId: "m4", deliverableId: "d6", assignees: ["sam", "jordan"] },
    { id: "t4", title: "Review playbook draft", description: "", deadline: "2026-12-21", completedAt: null, status: "ongoing", milestoneId: "m4", deliverableId: "d6", assignees: ["maya"] },
    // Build: sign-up flow
    { id: "t5", title: "Map the current sign-up steps", description: "", deadline: "2026-12-12", completedAt: "2026-12-12", status: "completed", milestoneId: "m4", deliverableId: "d7", assignees: ["priya"] },
    { id: "t6", title: "Prototype the online sign-up form", description: "Google Form first; the pantry already uses Google Workspace.", deadline: "2026-12-16", completedAt: null, status: "ongoing", milestoneId: "m4", deliverableId: "d7", assignees: ["sam"] },
    // Build: social calendar
    { id: "t7", title: "Collect photos from pantry events", description: "", deadline: "2026-12-22", completedAt: null, status: "ongoing", milestoneId: "m4", deliverableId: "d8", assignees: [] },
    { id: "t8", title: "Draft the January post schedule", description: "", deadline: "2026-12-30", completedAt: null, status: "ongoing", milestoneId: "m4", deliverableId: "d8", assignees: ["priya"] },
    // Build: the milestone's own
    { id: "t9", title: "Book a room for the build sprint", description: "", deadline: "2026-12-14", completedAt: null, status: "cancelled", milestoneId: "m4", deliverableId: null, assignees: ["maya"] },
    // Final
    { id: "t10", title: "Outline the final report", description: "", deadline: "2026-12-29", completedAt: null, status: "ongoing", milestoneId: "m5", deliverableId: "d9", assignees: ["jordan"] },
    // project-wide
    { id: "t11", title: "Send the weekly update to the client", description: "Every Friday: what we did, what's next, what we need from them.", deadline: "2026-12-18", completedAt: null, status: "ongoing", milestoneId: null, deliverableId: null, assignees: ["maya"] },
    { id: "t12", title: "Fill in the mid-term feedback form", description: "", deadline: "2026-12-12", completedAt: "2026-12-12", status: "completed", milestoneId: null, deliverableId: null, assignees: ["jordan", "priya", "sam"] },
];

export const files: MockFile[] = [
    { id: "f0", name: "Signed SOW.pdf", kind: "pdf", scope: "sow", uploadedBy: "maya", createdAt: "2026-10-26" },
    { id: "f1", name: "Pantry brand guidelines.pdf", kind: "pdf", scope: "project", uploadedBy: "maya", createdAt: "2026-10-27" },
    { id: "f2", name: "Volunteer roster (client sheet)", kind: "link", scope: "project", uploadedBy: "maya", createdAt: "2026-10-28" },
    { id: "f3", name: "Interview notes", kind: "doc", scope: "deliverable", deliverableId: "d2", uploadedBy: "jordan", createdAt: "2026-11-11" },
    { id: "f4", name: "Peer benchmark", kind: "sheet", scope: "deliverable", deliverableId: "d4", uploadedBy: "priya", createdAt: "2026-12-04" },
    { id: "f5", name: "Mid-term slides", kind: "slides", scope: "deliverable", deliverableId: "d5", uploadedBy: "maya", createdAt: "2026-12-09" },
    { id: "f6", name: "Playbook v1", kind: "doc", scope: "deliverable", deliverableId: "d6", uploadedBy: "jordan", createdAt: "2026-12-14" },
    { id: "f7", name: "Persona draft", kind: "doc", scope: "task", taskId: "t1", uploadedBy: "jordan", createdAt: "2026-12-13" },
    { id: "f8", name: "Sign-up form prototype", kind: "link", scope: "task", taskId: "t6", uploadedBy: "sam", createdAt: "2026-12-15" },
    { id: "f9", name: "Interview themes", kind: "doc", scope: "task", taskId: "t3", uploadedBy: "sam", createdAt: "2026-12-11" },
];

export type CheckInStatus = "good" | "risk" | "stalled";
export type MockCheckIn = {
    id: string;
    weekOf: string; // the Friday it counts for
    status: CheckInStatus;
    report: string | null;
    blockers: string | null;
    lastClientContact: string;
    done: DoneItem[];
    submittedAt: string; // ISO
    authorId: string;
};

// 5 PM in New York that day
const at = (day: string) => `${day}T22:00:00.000Z`;

// one a week since the SOW was signed; Nov 20 was missed, Nov 13 came in a day late
export const checkIns: MockCheckIn[] = [
    {
        id: "c1", weekOf: "2026-10-30", status: "good", authorId: "maya", submittedAt: at("2026-10-30"), lastClientContact: "2026-10-28",
        report: "Kickoff went well. Dana shared two years of shift data and introduced us to six people to interview.",
        blockers: null,
        done: [
            { kind: "deliverable", id: "d1", title: "Kickoff meeting", completedAt: at("2026-10-28") },
            { kind: "task", id: "t13", title: "Schedule the six interviews", completedAt: at("2026-10-30") },
        ],
    },
    {
        id: "c2", weekOf: "2026-11-06", status: "good", authorId: "maya", submittedAt: at("2026-11-06"), lastClientContact: "2026-11-05",
        report: "Four of six interviews done. Most volunteers say they found the pantry through church groups.",
        blockers: null,
        done: [],
    },
    {
        id: "c3", weekOf: "2026-11-13", status: "good", authorId: "maya", submittedAt: at("2026-11-14"), lastClientContact: "2026-11-12",
        report: "Interviews wrapped. Notes are attached to the deliverable.",
        blockers: null,
        done: [
            { kind: "task", id: "t14", title: "Run interviews and take notes", completedAt: at("2026-11-11") },
            { kind: "deliverable", id: "d2", title: "Stakeholder interviews", completedAt: at("2026-11-12") },
        ],
    },
    {
        id: "c4", weekOf: "2026-11-27", status: "good", authorId: "maya", submittedAt: at("2026-11-27"), lastClientContact: "2026-11-19",
        report: "Short week (Thanksgiving). Data audit delivered; the benchmark is under way.",
        blockers: null,
        done: [
            { kind: "task", id: "t16", title: "Clean the shift spreadsheet", completedAt: at("2026-11-16") },
            { kind: "deliverable", id: "d3", title: "Volunteer data audit", completedAt: at("2026-11-21") },
        ],
    },
    {
        id: "c5", weekOf: "2026-12-04", status: "risk", authorId: "maya", submittedAt: at("2026-12-04"), lastClientContact: "2026-12-03",
        report: "The benchmark will slip a day: two pantries were slow to reply.",
        blockers: "Two pantries haven't sent their numbers. Asked Dana to nudge them.",
        done: [
            { kind: "task", id: "t15", title: "Compare five regional pantries", completedAt: at("2026-12-03") },
        ],
    },
    {
        id: "c6", weekOf: "2026-12-11", status: "risk", authorId: "maya", submittedAt: at("2026-12-11"), lastClientContact: "2026-12-09",
        report: "Mid-term went well; the client likes the direction. Build has started, personas are in progress.\n\nAdded later: the interview themes doc is attached to the playbook now.",
        blockers: "The sign-up flow needs access to the pantry's Google Workspace. Waiting on Luis.",
        done: [
            { kind: "deliverable", id: "d4", title: "Peer pantry benchmark", completedAt: at("2026-12-05") },
            { kind: "deliverable", id: "d5", title: "Mid-term check-in", completedAt: at("2026-12-09") },
            { kind: "task", id: "t3", title: "Synthesize interview notes into themes", completedAt: at("2026-12-11") },
        ],
    },
];
