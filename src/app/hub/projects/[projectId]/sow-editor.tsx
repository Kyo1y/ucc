"use client";

import { useOptimistic, useState, useTransition } from "react";
import { GripVerticalIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { buildTimeline } from "@/lib/timeline";
import { Sortable, useSortableItem } from "@/components/sortable";
import { WEEKDAYS, fromIcal, toIcal, weekdayOf, type Schedule, type Weekday } from "@/lib/meetingSchedule";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { assignToProjectAction } from "../actions/assignToProject";
import { removeFromProjectAction } from "../actions/removeFromProject";
import { updateSowAction } from "../actions/updateSow";
import { addMilestoneAction } from "../actions/addMilestone";
import { updateMilestoneAction } from "../actions/updateMilestone";
import { removeMilestoneAction } from "../actions/removeMilestone";
import { reorderMilestonesAction } from "../actions/reorderMilestones";
import { addDeliverableAction } from "../actions/addDeliverable";
import { updateDeliverableAction } from "../actions/updateDeliverable";
import { removeDeliverableAction } from "../actions/removeDeliverable";
import { reorderDeliverablesAction } from "../actions/reorderDeliverables";
import { markSowReadyAction } from "../actions/markSowReady";
import { startSignedSowUploadAction } from "../actions/startSignedSowUpload";
import { finishSignedSowUploadAction } from "../actions/finishSignedSowUpload";
import { startProjectAction } from "../actions/startProject";
import { updateProjectRoleAction } from "../actions/updateProjectRole";
import type { listActiveClients } from "@/lib/clients";
import type { listMembers } from "@/lib/members";
import type { listProjectMembers } from "@/lib/projects";
import type { listProjectFiles } from "@/lib/files";
import type { getProjectSow, listProjectDeliverables, listProjectMilestones } from "@/lib/sow";

type Props = {
    readOnly: boolean;
    isEboard: boolean;
    canSign: boolean;
    sow: NonNullable<Awaited<ReturnType<typeof getProjectSow>>>;
    milestones: Awaited<ReturnType<typeof listProjectMilestones>>;
    deliverables: Awaited<ReturnType<typeof listProjectDeliverables>>;
    client: Awaited<ReturnType<typeof listActiveClients>>[number] | undefined;
    team: Awaited<ReturnType<typeof listProjectMembers>>;
    members: Awaited<ReturnType<typeof listMembers>>;
    signedFile: Awaited<ReturnType<typeof listProjectFiles>>[number] | undefined;
};

export function SowEditor(props: Props) {
    return (
        <div className="space-y-6">
            <ClientContacts client={props.client} />
            <ProjectManagers
                projectId={props.sow.projectId}
                team={props.team}
                members={props.members}
                // only e-board adds or removes managers
                canManage={!props.readOnly && props.isEboard}
            />
            <Analysts
                projectId={props.sow.projectId}
                team={props.team}
                members={props.members}
                // the PM or e-board adds and removes analysts
                canEdit={!props.readOnly}
                // only e-board changes roles
                canChangeRole={!props.readOnly && props.isEboard}
            />
            <ChainOfCommand
                projectId={props.sow.projectId}
                execManagerId={props.sow.execManager}
                execDirectorId={props.sow.execDirector}
                directorGaId={props.sow.directorGa}
                advisor={props.sow.advisor}
                members={props.members}
                // the PM or e-board edits it
                canEdit={!props.readOnly}
            />
            <Goals
                projectId={props.sow.projectId}
                clientGoals={props.sow.clientGoals}
                studentGoals={props.sow.studentGoals}
                // the PM or e-board edits them
                canEdit={!props.readOnly}
            />
            <Timeline
                projectId={props.sow.projectId}
                milestones={props.milestones}
                deliverables={props.deliverables}
                // the PM or e-board edits it
                canEdit={!props.readOnly}
            />
            <MeetingSchedules
                projectId={props.sow.projectId}
                clientSync={props.sow.clientSync}
                teamSync={props.sow.teamSync}
                // the PM or e-board edits them
                canEdit={!props.readOnly}
            />
            <section aria-label="Client responsibilities" className="text-sm">
                <Bullets
                    title="The client agrees to"
                    items={props.sow.clientResponsibilities}
                    // the PM or e-board edits them
                    canEdit={!props.readOnly}
                    onSave={(items) => updateSowAction({ projectId: props.sow.projectId, clientResponsibilities: items })}
                />
            </section>
            {props.sow.status === "ready" ? (
                <SignedSow projectId={props.sow.projectId} signedFile={props.signedFile} canSign={props.canSign} />
            ) : (
                !props.readOnly && <MarkReady projectId={props.sow.projectId} />
            )}
        </div>
    );
}

// turns an action's error into text: a code, or the first message of a field error
function errorText(res: unknown) {
    if (res && typeof res === "object") {
        const first = Object.values(res).flat()[0];
        return typeof first === "string" ? first : "Something went wrong.";
    }
    const MESSAGES: Record<string, string> = {
        unauthorized: "You're not allowed to do this.",
        already_in_project: "They're already on this project.",
        not_regular_member: "E-board members and alumni can't be added to projects.",
        not_in_project: "They're no longer on this project.",
        member_not_found: "That member no longer exists.",
        same_person_twice: "They already hold another position on this SOW.",
        project_not_found: "This project no longer exists.",
        sow_not_draft: "The SOW is no longer a draft, so it can't be edited.",
        sow_not_found: "This project has no SOW.",
        milestone_not_found: "That milestone no longer exists.",
        milestones_changed: "Someone else changed the milestones. Reload the page and try again.",
        invalid_timeframe: "The end date can't be before the start date.",
        deliverable_not_found: "That deliverable no longer exists.",
        deliverables_changed: "Someone else changed these deliverables. Reload the page and try again.",
        upload_incomplete: "The upload didn't finish. Try again.",
        invalid_file: "That upload isn't a PDF of 10 MB or less in this project's folder.",
        drive_error: "Google Drive didn't respond as expected. Try again.",
        sow_not_ready: "The SOW isn't marked ready.",
        sow_already_signed: "A signed SOW is already attached.",
        file_already_exists: "This file is already attached.",
        signed_sow_missing: "Upload the signed SOW first.",
    };
    return (typeof res === "string" && MESSAGES[res]) || "Something went wrong.";
}

type ProjectManagersProps = {
    projectId: string;
    team: Props["team"];
    members: Props["members"];
    canManage: boolean;
};

function ProjectManagers({ projectId, team, members, canManage }: ProjectManagersProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    const managers = team.filter((m) => m.projectRole === "manager");
    // anyone already on the project, in any role, can't be added again; only regular members are PMs
    const onProject = new Set(team.map((m) => m.memberId));
    const candidates = members.filter((m) => !onProject.has(m.id) && m.role === "member");

    function add(memberId: string) {
        setError(null);
        startTransition(async () => {
            const r = await assignToProjectAction({ projectId, memberId, projectRole: "manager" });
            if (!r.ok) setError(errorText(r.res));
        });
    }

    function remove(memberId: string) {
        setError(null);
        startTransition(async () => {
            const r = await removeFromProjectAction({ projectId, memberId });
            if (!r.ok) setError(errorText(r.res));
        });
    }

    function makeAnalyst(memberId: string) {
        setError(null);
        startTransition(async () => {
            const r = await updateProjectRoleAction({ projectId, memberId, projectRole: "analyst" });
            if (!r.ok) setError(errorText(r.res));
        });
    }

    return (
        <section aria-label="Project managers" className="space-y-2 text-sm">
            <h3 className="font-medium">Project manager</h3>
            {managers.length === 0 && <p className="text-muted-foreground">No project manager yet.</p>}
            <ul className="space-y-2">
                {managers.map((m) => (
                    <li key={m.memberId} className="flex items-start justify-between gap-2">
                        <div>
                            <p>{m.name}</p>
                            <p>{m.email}</p>
                            {m.phone && <p>{m.phone}</p>}
                        </div>
                        {canManage && (
                            <div className="flex items-center gap-1">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={pending}
                                    onClick={() => makeAnalyst(m.memberId)}
                                >
                                    Make analyst
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Remove ${m.name}`}
                                    disabled={pending}
                                    onClick={() => remove(m.memberId)}
                                >
                                    <XIcon />
                                </Button>
                            </div>
                        )}
                    </li>
                ))}
            </ul>
            {canManage && (
                // value stays null so the picker resets after each pick
                <Select
                    value={null}
                    onValueChange={(v) => typeof v === "string" && add(v)}
                    items={candidates.map((m) => ({ value: m.id, label: m.name }))}
                    disabled={pending}
                >
                    <SelectTrigger className="w-full sm:w-64">
                        <SelectValue placeholder="Add project manager" />
                    </SelectTrigger>
                    <SelectContent>
                        {candidates.map((m) => (
                            <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
            {error && <p className="text-destructive">{error}</p>}
        </section>
    );
}

type AnalystsProps = {
    projectId: string;
    team: Props["team"];
    members: Props["members"];
    canEdit: boolean;
    canChangeRole: boolean;
};

function Analysts({ projectId, team, members, canEdit, canChangeRole }: AnalystsProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    const analysts = team.filter((m) => m.projectRole === "analyst");
    // anyone already on the project, in any role, can't be added again; only regular members are analysts
    const onProject = new Set(team.map((m) => m.memberId));
    const candidates = members.filter((m) => !onProject.has(m.id) && m.role === "member");

    // runs one action and shows its error, if any
    function run(action: () => Promise<{ ok: boolean; res: unknown }>) {
        setError(null);
        startTransition(async () => {
            const r = await action();
            if (!r.ok) setError(errorText(r.res));
        });
    }

    return (
        <section aria-label="Analysts" className="space-y-2 text-sm">
            <h3 className="font-medium">Analysts</h3>
            {analysts.length === 0 && <p className="text-muted-foreground">No analysts yet.</p>}
            <ul className="space-y-1">
                {analysts.map((m) => (
                    <li key={m.memberId} className="flex items-center justify-between gap-2">
                        <p>{m.name}</p>
                        <div className="flex items-center gap-1">
                            {canChangeRole && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={pending}
                                    onClick={() => run(() => updateProjectRoleAction({ projectId, memberId: m.memberId, projectRole: "manager" }))}
                                >
                                    Make PM
                                </Button>
                            )}
                            {canEdit && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Remove ${m.name}`}
                                    disabled={pending}
                                    onClick={() => run(() => removeFromProjectAction({ projectId, memberId: m.memberId }))}
                                >
                                    <XIcon />
                                </Button>
                            )}
                        </div>
                    </li>
                ))}
            </ul>
            {canEdit && (
                // value stays null so the picker resets after each pick
                <Select
                    value={null}
                    onValueChange={(v) => typeof v === "string" && run(() => assignToProjectAction({ projectId, memberId: v, projectRole: "analyst" }))}
                    items={candidates.map((m) => ({ value: m.id, label: m.name }))}
                    disabled={pending}
                >
                    <SelectTrigger className="w-full sm:w-64">
                        <SelectValue placeholder="Add analyst" />
                    </SelectTrigger>
                    <SelectContent>
                        {candidates.map((m) => (
                            <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
            {error && <p className="text-destructive">{error}</p>}
        </section>
    );
}

// read-only for everyone: contact info is edited on the client, not in the SOW
function ClientContacts({ client }: { client: Props["client"] }) {
    if (!client) {
        return <p className="text-sm text-muted-foreground">This project&apos;s client is archived.</p>;
    }
    return (
        <section aria-label="Client contacts" className="grid gap-4 sm:grid-cols-2 text-sm">
            <div>
                <h3 className="font-medium">Client primary contact</h3>
                <p>{client.contactName ?? client.name}</p>
                <p>{client.email}</p>
                <p>{client.phone}</p>
            </div>
            {client.secondaryContactName && (
                <div>
                    <h3 className="font-medium">Client secondary contact</h3>
                    <p>{client.secondaryContactName}</p>
                    <p>{client.secondaryEmail}</p>
                    <p>{client.secondaryPhone}</p>
                </div>
            )}
        </section>
    );
}

type GoalsProps = {
    projectId: string;
    clientGoals: string[];
    studentGoals: string[];
    canEdit: boolean;
};

function Goals({ projectId, clientGoals, studentGoals, canEdit }: GoalsProps) {
    return (
        <section aria-label="Goals" className="grid gap-4 sm:grid-cols-2 text-sm">
            <Bullets
                title="Client goals"
                items={clientGoals}
                canEdit={canEdit}
                onSave={(items) => updateSowAction({ projectId, clientGoals: items })}
            />
            <Bullets
                title="Student goals"
                items={studentGoals}
                canEdit={canEdit}
                onSave={(items) => updateSowAction({ projectId, studentGoals: items })}
            />
        </section>
    );
}

type BulletsProps = {
    title: string;
    items: string[];
    canEdit: boolean;
    // saves the whole list at once
    onSave: (items: string[]) => Promise<{ ok: boolean; res: unknown }>;
};

// a bullet list; when editable, changes stay local until Save
function Bullets({ title, items, canEdit, onSave }: BulletsProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [draft, setDraft] = useState(items);

    // empty bullets are dropped on save instead of rejected
    const cleaned = draft.map((s) => s.trim()).filter(Boolean);
    const changed = cleaned.join("\n") !== items.join("\n");

    function save() {
        setError(null);
        startTransition(async () => {
            const r = await onSave(cleaned);
            if (!r.ok) setError(errorText(r.res));
            else setDraft(cleaned);
        });
    }

    if (!canEdit) {
        return (
            <div className="space-y-2">
                <h3 className="font-medium">{title}</h3>
                {items.length === 0 ? (
                    <p className="text-muted-foreground">None yet.</p>
                ) : (
                    <ul className="list-disc pl-5">
                        {items.map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-2">
            <h3 className="font-medium">{title}</h3>
            <ul className="space-y-1">
                {draft.map((item, i) => (
                    <li key={i} className="flex items-center gap-1">
                        <Input
                            value={item}
                            aria-label={`${title}, bullet ${i + 1}`}
                            disabled={pending}
                            onChange={(e) => setDraft(draft.map((d, j) => (j === i ? e.target.value : d)))}
                        />
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove bullet ${i + 1}`}
                            disabled={pending}
                            onClick={() => setDraft(draft.filter((_, j) => j !== i))}
                        >
                            <XIcon />
                        </Button>
                    </li>
                ))}
            </ul>
            <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={pending} onClick={() => setDraft([...draft, ""])}>
                    Add bullet
                </Button>
                <Button size="sm" disabled={pending || !changed} onClick={save}>
                    Save
                </Button>
            </div>
            {error && <p className="text-destructive">{error}</p>}
        </div>
    );
}

type ChainOfCommandProps = {
    projectId: string;
    execManagerId: string | null;
    execDirectorId: string | null;
    directorGaId: string | null;
    advisor: string | null;
    members: Props["members"];
    canEdit: boolean;
};

function ChainOfCommand({ projectId, execManagerId, execDirectorId, directorGaId, advisor, members, canEdit }: ChainOfCommandProps) {
    // everyone holding a position; each picker hides the other two
    const holders = [execManagerId, execDirectorId, directorGaId];
    return (
        <section aria-label="Chain of command" className="grid gap-4 sm:grid-cols-2 text-sm">
            <EboardPicker
                title="Executive manager"
                currentId={execManagerId}
                takenIds={holders}
                members={members}
                canEdit={canEdit}
                onSave={(id) => updateSowAction({ projectId, execManager: id })}
            />
            <EboardPicker
                title="Executive director"
                currentId={execDirectorId}
                takenIds={holders}
                members={members}
                canEdit={canEdit}
                onSave={(id) => updateSowAction({ projectId, execDirector: id })}
            />
            <EboardPicker
                title="Director of GA"
                currentId={directorGaId}
                takenIds={holders}
                members={members}
                canEdit={canEdit}
                onSave={(id) => updateSowAction({ projectId, directorGa: id })}
            />
            <Advisor projectId={projectId} advisor={advisor} canEdit={canEdit} />
        </section>
    );
}

type EboardPickerProps = {
    title: string;
    currentId: string | null;
    // members in any SOW position, this one included; they can't be picked
    takenIds: (string | null)[];
    members: Props["members"];
    canEdit: boolean;
    // null clears the field
    onSave: (memberId: string | null) => Promise<{ ok: boolean; res: unknown }>;
};

// one SOW field that holds an active e-board member
function EboardPicker({ title, currentId, takenIds, members, canEdit, onSave }: EboardPickerProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    // undefined if none is set, or the member was disabled since
    const current = members.find((m) => m.id === currentId);
    // the SOW can only be marked ready with active e-board members here, one per position
    const candidates = members.filter((m) =>
        m.role === "eboard" && m.status === "active" && !takenIds.includes(m.id));

    function save(memberId: string | null) {
        setError(null);
        startTransition(async () => {
            const r = await onSave(memberId);
            if (!r.ok) setError(errorText(r.res));
        });
    }

    return (
        <div className="space-y-2">
            <h3 className="font-medium">{title}</h3>
            {current ? (
                <div className="flex items-start justify-between gap-2">
                    <div>
                        <p>{current.name}</p>
                        <p>{current.email}</p>
                        {current.phone && <p>{current.phone}</p>}
                    </div>
                    {canEdit && (
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${current.name} as ${title}`}
                            disabled={pending}
                            onClick={() => save(null)}
                        >
                            <XIcon />
                        </Button>
                    )}
                </div>
            ) : (
                <p className="text-muted-foreground">Not set yet.</p>
            )}
            {canEdit && (
                // value stays null so the picker resets after each pick
                <Select
                    value={null}
                    onValueChange={(v) => typeof v === "string" && save(v)}
                    items={candidates.map((m) => ({ value: m.id, label: m.name }))}
                    disabled={pending}
                >
                    <SelectTrigger className="w-full">
                        <SelectValue placeholder={current ? "Change" : "Pick"} />
                    </SelectTrigger>
                    <SelectContent>
                        {candidates.map((m) => (
                            <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
            {error && <p className="text-destructive">{error}</p>}
        </div>
    );
}

type AdvisorProps = {
    projectId: string;
    advisor: string | null;
    canEdit: boolean;
};

// optional free text: the advisor isn't a member
function Advisor({ projectId, advisor, canEdit }: AdvisorProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [draft, setDraft] = useState(advisor ?? "");

    const changed = draft.trim() !== (advisor ?? "");

    function save() {
        setError(null);
        startTransition(async () => {
            // an empty input clears the advisor on the server
            const r = await updateSowAction({ projectId, advisor: draft });
            if (!r.ok) setError(errorText(r.res));
        });
    }

    return (
        <div className="space-y-2">
            <h3 className="font-medium">Advisor (optional)</h3>
            {canEdit ? (
                <div className="flex gap-2">
                    <Input
                        value={draft}
                        aria-label="Advisor"
                        placeholder="No advisor"
                        disabled={pending}
                        onChange={(e) => setDraft(e.target.value)}
                    />
                    <Button size="sm" disabled={pending || !changed} onClick={save}>
                        Save
                    </Button>
                </div>
            ) : (
                <p className={advisor ? undefined : "text-muted-foreground"}>{advisor ?? "No advisor."}</p>
            )}
            {error && <p className="text-destructive">{error}</p>}
        </div>
    );
}

type MeetingSchedulesProps = {
    projectId: string;
    clientSync: string;
    teamSync: string;
    canEdit: boolean;
};

function MeetingSchedules({ projectId, clientSync, teamSync, canEdit }: MeetingSchedulesProps) {
    return (
        <section aria-label="Meeting schedules" className="grid gap-4 sm:grid-cols-2 text-sm">
            <ScheduleEditor
                title="Client meetings"
                value={clientSync}
                canEdit={canEdit}
                onSave={(s) => updateSowAction({ projectId, clientSync: s })}
            />
            <ScheduleEditor
                title="Team meetings"
                value={teamSync}
                canEdit={canEdit}
                onSave={(s) => updateSowAction({ projectId, teamSync: s })}
            />
        </section>
    );
}

const DAY_NAMES: Record<Weekday, string> = { MO: "Mon", TU: "Tue", WE: "Wed", TH: "Thu", FR: "Fri", SA: "Sat", SU: "Sun" };

// e.g. "Every other week on Mon, Wed at 6:30 PM ET, 60 min, starting Jan 12, 2026"
function describeSchedule(s: Schedule) {
    const [h, m] = s.time.split(":").map(Number);
    const time = `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
    // UTC on both sides so server and browser render the same date
    const date = new Date(`${s.firstDate}T00:00:00Z`).toLocaleDateString("en-US", {
        timeZone: "UTC", month: "short", day: "numeric", year: "numeric",
    });
    const every = s.interval === 2 ? "Every other week" : "Every week";
    return `${every} on ${s.days.map((d) => DAY_NAMES[d]).join(", ")} at ${time} ET, ${s.minutes} min, starting ${date}`;
}

type ScheduleEditorProps = {
    title: string;
    value: string; // RFC 5545, or "" if not set yet
    canEdit: boolean;
    onSave: (schedule: Schedule) => Promise<{ ok: boolean; res: unknown }>;
};

// one recurring meeting; changes stay local until Save
function ScheduleEditor({ title, value, canEdit, onSave }: ScheduleEditorProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const saved = fromIcal(value);
    const [draft, setDraft] = useState<Schedule>(saved ?? { firstDate: "", time: "", minutes: 60, days: [], interval: 1 });

    const changed = toIcal(draft) !== value;

    // the first meeting's weekday is always one of the days, and can't be unpicked
    const lockedDay = draft.firstDate ? weekdayOf(draft.firstDate) : null;

    function pickDate(firstDate: string) {
        // the old date's weekday was only there because of the date: swap it for the new one
        const extra = draft.days.filter((d) => d !== lockedDay);
        const day = firstDate ? weekdayOf(firstDate) : null;
        const days = day ? [day, ...extra.filter((d) => d !== day)] : extra;
        setDraft({ ...draft, firstDate, days });
    }

    function toggleDay(day: Weekday) {
        const days = draft.days.includes(day) ? draft.days.filter((d) => d !== day) : [...draft.days, day];
        setDraft({ ...draft, days });
    }

    function save() {
        setError(null);
        startTransition(async () => {
            const r = await onSave(draft);
            if (!r.ok) setError(errorText(r.res));
        });
    }

    if (!canEdit) {
        return (
            <div className="space-y-2">
                <h3 className="font-medium">{title}</h3>
                <p className={saved ? undefined : "text-muted-foreground"}>
                    {saved ? describeSchedule(saved) : "Not set yet."}
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <h3 className="font-medium">{title}</h3>
            <div className="grid grid-cols-3 gap-2">
                <Label className="flex-col items-start">
                    First meeting
                    <Input type="date" value={draft.firstDate} disabled={pending} onChange={(e) => pickDate(e.target.value)} />
                </Label>
                <Label className="flex-col items-start">
                    Time (ET)
                    <Input type="time" value={draft.time} disabled={pending} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
                </Label>
                <Label className="flex-col items-start">
                    Minutes
                    <Input
                        type="number"
                        min={5}
                        max={480}
                        step={5}
                        value={draft.minutes}
                        disabled={pending}
                        onChange={(e) => setDraft({ ...draft, minutes: Number(e.target.value) })}
                    />
                </Label>
            </div>
            <div role="group" aria-label={`${title} repeat`} className="flex gap-1">
                {([1, 2] as const).map((n) => (
                    <Button
                        key={n}
                        size="sm"
                        variant={draft.interval === n ? "default" : "outline"}
                        aria-pressed={draft.interval === n}
                        disabled={pending}
                        onClick={() => setDraft({ ...draft, interval: n })}
                    >
                        {n === 1 ? "Weekly" : "Every 2 weeks"}
                    </Button>
                ))}
            </div>
            {/* pick a date first; its weekday is locked on, other days are extra */}
            <div role="group" aria-label={`${title} days`} className="flex flex-wrap gap-1">
                {WEEKDAYS.map((d) => (
                    <Button
                        key={d}
                        size="sm"
                        variant={draft.days.includes(d) ? "default" : "outline"}
                        aria-pressed={draft.days.includes(d)}
                        disabled={pending || !lockedDay || d === lockedDay}
                        onClick={() => toggleDay(d)}
                    >
                        {DAY_NAMES[d]}
                    </Button>
                ))}
            </div>
            <Button size="sm" disabled={pending || !changed} onClick={save}>
                Save
            </Button>
            {error && <p className="text-destructive">{error}</p>}
        </div>
    );
}

// e.g. "Jan 12, 2026"; UTC because deliverable dates are stored as UTC midnight
function formatDate(date: Date) {
    return date.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
}

// "Jan 12, 2026", or "Jan 12, 2026 – Feb 3, 2026"
function formatRange(start: Date, end: Date) {
    const from = formatDate(start);
    const to = formatDate(end);
    return from === to ? from : `${from} – ${to}`;
}

type TimelineProps = {
    projectId: string;
    milestones: Props["milestones"];
    deliverables: Props["deliverables"];
    canEdit: boolean;
};

// dates come from the deliverables, so a milestone has no dates of its own to edit
function Timeline({ projectId, milestones, deliverables, canEdit }: TimelineProps) {
    const [reordering, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    // the dropped order shows right away; it falls back to the props when the save ends,
    // which then hold the new order, or the old one if the save failed
    const [ordered, setOrdered] = useOptimistic(milestones);
    const rows = buildTimeline(ordered, deliverables);

    function reorder(ids: string[]) {
        setError(null);
        startTransition(async () => {
            setOrdered(ids.map((id) => milestones.find((m) => m.id === id)!));
            // the server takes every id in the new order
            const r = await reorderMilestonesAction({ projectId, ids });
            if (!r.ok) setError(errorText(r.res));
        });
    }

    return (
        <section aria-label="Timeline and milestones" className="space-y-2 text-sm">
            <h3 className="font-medium">Timeline &amp; milestones</h3>
            {rows.length === 0 ? (
                <p className="text-muted-foreground">No milestones yet.</p>
            ) : (
                <Sortable ids={rows.map((m) => m.id)} onReorder={reorder}>
                <Table>
                    <TableHeader>
                        <TableRow>
                            {canEdit && <TableHead><span className="sr-only">Drag to reorder</span></TableHead>}
                            <TableHead>Milestone</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead>Target date</TableHead>
                            {canEdit && <TableHead><span className="sr-only">Actions</span></TableHead>}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map((m, i) => (
                            <MilestoneRow
                                key={m.id}
                                projectId={projectId}
                                milestone={m}
                                // the last milestone is the final deliverable
                                isFinal={i === rows.length - 1}
                                canEdit={canEdit}
                                // undefined at the ends: there's nowhere to move
                                reordering={reordering}
                            />
                        ))}
                    </TableBody>
                </Table>
                </Sortable>
            )}
            {error && <p className="text-destructive">{error}</p>}
            {canEdit && <AddMilestone projectId={projectId} />}
        </section>
    );
}

type MilestoneRowProps = {
    projectId: string;
    milestone: ReturnType<typeof buildTimeline>[number];
    isFinal: boolean;
    canEdit: boolean;
    // a reorder is saving; no row can be dragged until it's done
    reordering: boolean;
};

// one table row; Edit turns the title and description into inputs until Save or Cancel
function MilestoneRow({ projectId, milestone: m, isFinal, canEdit, reordering }: MilestoneRowProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [editing, setEditing] = useState(false);
    const [title, setTitle] = useState(m.title);
    const [description, setDescription] = useState(m.description);

    const changed = title.trim() !== m.title || description.trim() !== m.description;

    function edit() {
        // start from what's saved, not from an earlier cancelled edit
        setTitle(m.title);
        setDescription(m.description);
        setError(null);
        setEditing(true);
    }

    function save() {
        setError(null);
        startTransition(async () => {
            const r = await updateMilestoneAction({
                projectId,
                id: m.id,
                // send only what changed
                title: title.trim() !== m.title ? title : undefined,
                description: description.trim() !== m.description ? description : undefined,
            });
            if (!r.ok) return setError(errorText(r.res));
            setEditing(false);
        });
    }

    // also removes its deliverables, with their tasks and files
    function remove() {
        setError(null);
        startTransition(async () => {
            const r = await removeMilestoneAction({ projectId, id: m.id });
            // on success the row disappears, so only a failure needs handling
            if (!r.ok) setError(errorText(r.res));
        });
    }

    // a row being edited or saved stays put
    const { setNodeRef, style: rowStyle, handle } = useSortableItem(m.id, !canEdit || reordering || editing || pending);
    const handleCell = canEdit && (
        <TableCell className="w-8 align-top">
            <button
                type="button"
                {...handle}
                aria-label={`Drag ${m.title} to reorder`}
                className="cursor-grab touch-none p-1 text-muted-foreground disabled:cursor-default disabled:opacity-50"
            >
                <GripVerticalIcon className="size-4" />
            </button>
        </TableCell>
    );

    const finalLabel = isFinal && (
        <span className="block text-xs font-normal text-muted-foreground">Final deliverable</span>
    );
    const dates = m.start && m.end
        ? formatRange(m.start, m.end)
        : <span className="text-muted-foreground">No deliverables yet</span>;

    if (editing) {
        return (
            <TableRow ref={setNodeRef} style={rowStyle}>
                {handleCell}
                <TableCell className="align-top">
                    <Input value={title} aria-label="Milestone title" disabled={pending} onChange={(e) => setTitle(e.target.value)} />
                    {finalLabel}
                </TableCell>
                <TableCell className="align-top whitespace-normal">
                    <Textarea value={description} aria-label="Milestone description" disabled={pending} onChange={(e) => setDescription(e.target.value)} />
                    {error && <p className="text-destructive">{error}</p>}
                    <Deliverables projectId={projectId} milestoneId={m.id} deliverables={m.deliverables} canEdit={false} />
                </TableCell>
                <TableCell className="align-top">{dates}</TableCell>
                <TableCell className="align-top">
                    <div className="flex gap-1">
                        <Button size="sm" disabled={pending || !changed || !title.trim() || !description.trim()} onClick={save}>
                            Save
                        </Button>
                        <Button size="sm" variant="outline" disabled={pending} onClick={() => setEditing(false)}>
                            Cancel
                        </Button>
                    </div>
                </TableCell>
            </TableRow>
        );
    }

    return (
        <TableRow ref={setNodeRef} style={rowStyle}>
            {handleCell}
            <TableCell className="font-medium whitespace-normal">
                {m.title}
                {finalLabel}
            </TableCell>
            <TableCell className="whitespace-normal">
                {m.description}
                {error && <p className="text-destructive">{error}</p>}
                <Deliverables projectId={projectId} milestoneId={m.id} deliverables={m.deliverables} canEdit={canEdit} />
                {canEdit && <AddDeliverable projectId={projectId} milestoneId={m.id} />}
            </TableCell>
            <TableCell>{dates}</TableCell>
            {canEdit && (
                <TableCell>
                    <div className="flex items-center gap-1">
                        <Button size="sm" variant="outline" aria-label={`Edit ${m.title}`} disabled={pending} onClick={edit}>
                            Edit
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Remove ${m.title}`} disabled={pending} onClick={remove}>
                            <XIcon />
                        </Button>
                    </div>
                </TableCell>
            )}
        </TableRow>
    );
}

type DeliverablesProps = {
    projectId: string;
    milestoneId: string;
    deliverables: Props["deliverables"];
    canEdit: boolean;
};

// one milestone's deliverables, in order; dragged within the milestone only
function Deliverables({ projectId, milestoneId, deliverables, canEdit }: DeliverablesProps) {
    const [reordering, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    // same as the milestones: the dropped order shows until the save ends
    const [ordered, setOrdered] = useOptimistic(deliverables);

    function reorder(ids: string[]) {
        setError(null);
        startTransition(async () => {
            setOrdered(ids.map((id) => deliverables.find((d) => d.id === id)!));
            // the server takes every id of this milestone in the new order
            const r = await reorderDeliverablesAction({ projectId, milestoneId, ids });
            if (!r.ok) setError(errorText(r.res));
        });
    }

    if (ordered.length === 0) return null;
    return (
        <Sortable ids={ordered.map((d) => d.id)} onReorder={reorder}>
            <ol aria-label="Deliverables" className="mt-2 space-y-1 border-l pl-3">
                {ordered.map((d) => (
                    <DeliverableItem key={d.id} projectId={projectId} deliverable={d} canEdit={canEdit} reordering={reordering} />
                ))}
            </ol>
            {error && <p className="text-destructive">{error}</p>}
        </Sortable>
    );
}

type DeliverableItemProps = {
    projectId: string;
    deliverable: Props["deliverables"][number];
    canEdit: boolean;
    // a reorder is saving; no deliverable can be dragged until it's done
    reordering: boolean;
};

// "2026-01-15" for a date input; dates are stored as midnight UTC
function toDateInput(date: Date) {
    return date.toISOString().slice(0, 10);
}

function DeliverableItem({ projectId, deliverable: d, canEdit, reordering }: DeliverableItemProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [editing, setEditing] = useState(false);
    // an item being edited or saved stays put
    const { setNodeRef, style, handle } = useSortableItem(d.id, !canEdit || reordering || editing || pending);
    const saved: DeliverableValues = {
        title: d.title,
        description: d.description,
        startDate: toDateInput(d.startDate),
        endDate: toDateInput(d.endDate),
    };

    // also removes its tasks and files
    function remove() {
        setError(null);
        startTransition(async () => {
            const r = await removeDeliverableAction({ projectId, milestoneId: d.milestoneId, id: d.id });
            // on success the item disappears, so only a failure needs handling
            if (!r.ok) setError(errorText(r.res));
        });
    }

    if (editing) {
        return (
            <li ref={setNodeRef} style={style}>
                <DeliverableForm
                    initial={saved}
                    submitLabel="Save"
                    onSubmit={(v) => updateDeliverableAction({
                        projectId,
                        milestoneId: d.milestoneId,
                        id: d.id,
                        // send only what changed
                        title: v.title.trim() !== saved.title ? v.title : undefined,
                        description: v.description.trim() !== saved.description ? v.description : undefined,
                        startDate: v.startDate !== saved.startDate ? v.startDate : undefined,
                        endDate: v.endDate !== saved.endDate ? v.endDate : undefined,
                    })}
                    onDone={() => setEditing(false)}
                />
            </li>
        );
    }

    return (
        <li ref={setNodeRef} style={style} className="flex items-start gap-2 bg-background">
            {canEdit && (
                <button
                    type="button"
                    {...handle}
                    aria-label={`Drag ${d.title} to reorder`}
                    className="cursor-grab touch-none p-1 text-muted-foreground disabled:cursor-default disabled:opacity-50"
                >
                    <GripVerticalIcon className="size-4" />
                </button>
            )}
            <div className="flex-1">
                <p>
                    <span className="font-medium">{d.title}</span>
                    <span className="text-muted-foreground"> · {formatRange(d.startDate, d.endDate)}</span>
                </p>
                <p className="text-muted-foreground">{d.description}</p>
                {error && <p className="text-destructive">{error}</p>}
            </div>
            {canEdit && (
                <div className="flex items-center gap-1">
                    <Button size="sm" variant="outline" aria-label={`Edit ${d.title}`} disabled={pending} onClick={() => setEditing(true)}>
                        Edit
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Remove ${d.title}`} disabled={pending} onClick={remove}>
                        <XIcon />
                    </Button>
                </div>
            )}
        </li>
    );
}

// adds a deliverable after the milestone's last one; the form opens on demand
function AddDeliverable({ projectId, milestoneId }: { projectId: string; milestoneId: string }) {
    const [open, setOpen] = useState(false);

    if (!open) {
        return (
            <Button size="sm" variant="outline" className="mt-2" onClick={() => setOpen(true)}>
                Add deliverable
            </Button>
        );
    }

    return (
        <div className="mt-2">
            <DeliverableForm
                initial={{ title: "", description: "", startDate: "", endDate: "" }}
                submitLabel="Add"
                onSubmit={(v) => addDeliverableAction({ projectId, milestoneId, ...v })}
                // closing unmounts the form, so it starts empty next time
                onDone={() => setOpen(false)}
            />
        </div>
    );
}

type DeliverableValues = {
    title: string;
    description: string;
    startDate: string; // YYYY-MM-DD, as the date input gives it
    endDate: string;
};

type DeliverableFormProps = {
    initial: DeliverableValues;
    submitLabel: string;
    onSubmit: (values: DeliverableValues) => Promise<{ ok: boolean; res: unknown }>;
    // after a successful submit, or Cancel
    onDone: () => void;
};

// the fields of a deliverable, for adding and for editing
function DeliverableForm({ initial, submitLabel, onSubmit, onDone }: DeliverableFormProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [v, setV] = useState(initial);

    const complete = v.title.trim() && v.description.trim() && v.startDate && v.endDate;
    const changed = v.title.trim() !== initial.title || v.description.trim() !== initial.description
        || v.startDate !== initial.startDate || v.endDate !== initial.endDate;

    function submit() {
        setError(null);
        startTransition(async () => {
            const r = await onSubmit(v);
            if (!r.ok) return setError(errorText(r.res));
            onDone();
        });
    }

    return (
        <div className="space-y-2">
            <Input value={v.title} placeholder="Deliverable title" aria-label="Deliverable title" disabled={pending} onChange={(e) => setV({ ...v, title: e.target.value })} />
            <Textarea
                value={v.description}
                placeholder="Description, e.g. PDF report on competitor pricing"
                aria-label="Deliverable description"
                disabled={pending}
                onChange={(e) => setV({ ...v, description: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
                <Label className="flex-col items-start">
                    Start
                    <Input type="date" value={v.startDate} disabled={pending} onChange={(e) => setV({ ...v, startDate: e.target.value })} />
                </Label>
                <Label className="flex-col items-start">
                    End
                    {/* min keeps the picker from offering a date before the start */}
                    <Input type="date" value={v.endDate} min={v.startDate || undefined} disabled={pending} onChange={(e) => setV({ ...v, endDate: e.target.value })} />
                </Label>
            </div>
            <div className="flex gap-1">
                <Button size="sm" disabled={pending || !complete || !changed} onClick={submit}>
                    {submitLabel}
                </Button>
                <Button size="sm" variant="outline" disabled={pending} onClick={onDone}>
                    Cancel
                </Button>
            </div>
            {error && <p className="text-destructive">{error}</p>}
        </div>
    );
}

// adds a milestone after the last one
function AddMilestone({ projectId }: { projectId: string }) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");

    function add() {
        setError(null);
        startTransition(async () => {
            const r = await addMilestoneAction({ projectId, title, description });
            if (!r.ok) return setError(errorText(r.res));
            // ready for the next one
            setTitle("");
            setDescription("");
        });
    }

    return (
        <div className="space-y-2">
            <Input
                value={title}
                placeholder="Milestone title, e.g. Discovery call"
                aria-label="New milestone title"
                disabled={pending}
                onChange={(e) => setTitle(e.target.value)}
            />
            <Textarea
                value={description}
                placeholder="Description, e.g. Initial scoping and alignment with client"
                aria-label="New milestone description"
                disabled={pending}
                onChange={(e) => setDescription(e.target.value)}
            />
            <Button size="sm" disabled={pending || !title.trim() || !description.trim()} onClick={add}>
                Add milestone
            </Button>
            {error && <p className="text-destructive">{error}</p>}
        </div>
    );
}

// what's missing, for each check markSowReady can fail
const NOT_READY: Record<string, string> = {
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
};

// freezes the SOW; the server checks it's complete and says what's missing if not
function MarkReady({ projectId }: { projectId: string }) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    function markReady() {
        setError(null);
        startTransition(async () => {
            const r = await markSowReadyAction({ projectId });
            // on success the page re-renders read-only, so only a failure needs handling
            if (!r.ok) setError((typeof r.res === "string" && NOT_READY[r.res]) || errorText(r.res));
        });
    }

    return (
        <section aria-label="Mark ready" className="space-y-2 text-sm">
            <Button disabled={pending} onClick={markReady}>
                Mark SOW ready
            </Button>
            <p className="text-muted-foreground">After this, the SOW can no longer be edited.</p>
            {error && <p className="text-destructive">{error}</p>}
        </section>
    );
}

type SignedSowProps = {
    projectId: string;
    signedFile: Props["signedFile"];
    canSign: boolean;
};

// once the SOW is ready: upload the signed PDF, then show it
function SignedSow({ projectId, signedFile, canSign }: SignedSowProps) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [file, setFile] = useState<File | null>(null);

    function upload(file: File) {
        setError(null);
        startTransition(async () => {
            // 1. the server checks the SOW and the file, and returns a Google upload URL
            const start = await startSignedSowUploadAction({
                projectId,
                fileName: file.name,
                mimeType: file.type,
                sizeBytes: file.size,
            });
            if (!start.ok) return setError(errorText(start.res));

            // 2. the bytes go straight to Google; this always throws, because Google's reply
            // has no CORS header, so the server asks Google how it went in step 3
            await fetch(start.res, { method: "PUT", body: file }).catch(() => {});

            // 3. the server confirms the upload, saves the file and attaches it to the SOW
            const finish = await finishSignedSowUploadAction({ projectId, uploadUrl: start.res, sizeBytes: file.size });
            if (!finish.ok) return setError(errorText(finish.res));
            setFile(null);
        });
    }

    function start() {
        setError(null);
        startTransition(async () => {
            const r = await startProjectAction({ projectId });
            // on success the page switches to the ongoing view, so only a failure needs handling
            if (!r.ok) setError(errorText(r.res));
        });
    }

    if (signedFile) {
        return (
            <section aria-label="Signed SOW" className="space-y-2 text-sm">
                <h3 className="font-medium">Signed SOW</h3>
                <a href={signedFile.url} target="_blank" rel="noreferrer" className="underline">
                    {signedFile.name}
                </a>
                {canSign && (
                    <div>
                        <Button disabled={pending} onClick={start}>
                            Start project
                        </Button>
                    </div>
                )}
                {error && <p className="text-destructive">{error}</p>}
            </section>
        );
    }

    return (
        <section aria-label="Signed SOW" className="space-y-2 text-sm">
            <h3 className="font-medium">Signed SOW</h3>
            <p className="text-muted-foreground">
                This SOW is ready and can no longer be edited. Upload the copy signed by the PM and the client.
            </p>
            {canSign && (
                <div className="flex items-center gap-2">
                    <Input
                        type="file"
                        accept="application/pdf"
                        aria-label="Signed SOW PDF"
                        disabled={pending}
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                    <Button size="sm" disabled={pending || !file} onClick={() => file && upload(file)}>
                        {pending ? "Uploading…" : "Upload"}
                    </Button>
                </div>
            )}
            {error && <p className="text-destructive">{error}</p>}
        </section>
    );
}
