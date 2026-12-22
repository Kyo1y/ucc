"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Combobox } from "@base-ui/react/combobox";
import {
    CalendarIcon, CheckIcon, ChevronDownIcon, CircleCheckBigIcon, FileCheck2Icon, FlagIcon,
    MailIcon, PencilIcon, PhoneIcon, SendIcon, StoreIcon, XIcon, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, Pill, type Tone } from "@/components/brand";
import { Empty, FIELD, PrimaryButton } from "@/components/hub/ui";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { UNION_MAJORS } from "@/lib/majors";
import type { Profile as ProfileData, ProfileProject, ProfileRole } from "@/lib/profile";
import { fmtPhone, parsePhone, PHONE_JUNK, type PhoneError } from "@/domain/phone";
import { fmtLong } from "../../projects/[projectId]/_sow/dates";
import { updateProfileAction } from "../actions/updateProfile";
import { resendInviteAction } from "../actions/resendInvite";
import { InviteFallback } from "@/components/hub/invite-fallback";

export type Viewer = "self" | "member" | "eboard";
type Member = ProfileData["member"];

const MEMBER_ROLE: Record<Member["role"], { label: string; tone: Tone }> = {
    member: { label: "Member", tone: "neutral" },
    eboard: { label: "E-board", tone: "accent" },
    alumni: { label: "Alumni", tone: "gold" },
};

// in the order the groups show
const PROJECT_ROLES: { role: ProfileRole; label: string }[] = [
    { role: "execDirector", label: "Executive director" },
    { role: "execManager", label: "Executive manager" },
    { role: "directorGa", label: "Director of G/A" },
    { role: "manager", label: "Project manager" },
    { role: "analyst", label: "Analyst" },
];

const STATUS: Record<ProfileProject["status"], { label: string; tone: Tone; rank: number }> = {
    ongoing: { label: "Ongoing", tone: "success", rank: 0 },
    open: { label: "Open", tone: "accent", rank: 1 },
    completed: { label: "Completed", tone: "neutral", rank: 2 },
    closed: { label: "Closed", tone: "neutral", rank: 3 },
};

// viewerName: the signed-in person, who signs the fallback invite draft
type Props = { profile: ProfileData; joined: string; viewer: Viewer; viewerName: string; classYears: number[] };

export function Profile({ profile, joined, viewer, viewerName, classYears }: Props) {
    const { member, projects, weeks } = profile;
    const [editing, setEditing] = useState(false);
    // only the person edits their own profile; member:update checks the same
    const canEdit = viewer === "self";
    const role = MEMBER_ROLE[member.role];
    const study = [member.majors.join(" and "), member.classYear && `Class of ${member.classYear}`].filter(Boolean).join(" · ");
    const hasWeeks = weeks.counts.some((n) => n > 0);

    return (
        <div className="reveal">
            <header className="mb-10 flex flex-wrap items-center gap-x-5 gap-y-4">
                <Avatar name={member.name} size={76} />
                <div className="min-w-0 flex-1 basis-64">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.03em]">{member.name}</h1>
                        <Pill tone={role.tone}>{role.label}</Pill>
                    </div>
                    {study && <p className="mt-1 text-[15px] text-muted-foreground">{study}</p>}
                    {!study && canEdit && (
                        <button type="button" onClick={() => setEditing(true)} className="mt-1 text-[15px] text-primary underline-offset-4 hover:underline">
                            Add your major and class year
                        </button>
                    )}
                    {!study && viewer === "eboard" && <p className="mt-1 text-[15px] text-muted-foreground">No major or class year yet</p>}
                    <Contact member={member} joined={joined} viewer={viewer} onEdit={() => setEditing(true)} />
                </div>
                <div className="flex items-center gap-2">
                    {viewer === "eboard" && member.status === "invited" && <ResendInvite member={member} viewerName={viewerName} />}
                    {canEdit && (
                        <button
                            type="button"
                            onClick={() => setEditing(true)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-secondary px-5 text-[14px] font-medium transition hover:bg-black/[0.08]"
                        >
                            <PencilIcon className="size-3.5" /> Edit
                        </button>
                    )}
                    {viewer !== "self" && (
                        <a
                            href={`mailto:${member.email}`}
                            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-[14px] font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90"
                        >
                            <MailIcon className="size-4" /> Email
                        </a>
                    )}
                </div>
            </header>

            <Stats projects={projects} eboard={member.role === "eboard"} viewer={viewer} />

            {/* the side column is only there when there's a chart to put in it */}
            <div className={cn("grid items-start gap-8", hasWeeks && "md:grid-cols-[minmax(0,1fr)_16rem]")}>
                <Projects projects={projects} self={viewer === "self"} />
                {hasWeeks && <TaskWeeks term={weeks.term} weeks={weeks.counts} />}
            </div>

            {canEdit && (
                <Dialog open={editing} onOpenChange={setEditing}>
                    <DialogContent className="gap-6 rounded-2xl p-6 shadow-2xl ring-black/10 sm:max-w-md">
                        <DialogHeader className="gap-1.5">
                            <DialogTitle className="text-[22px] font-semibold tracking-tight">Edit profile</DialogTitle>
                            <DialogDescription className="text-[14px]">{member.name}, {member.email}</DialogDescription>
                        </DialogHeader>
                        <EditForm member={member} classYears={classYears} onSaved={() => setEditing(false)} />
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
}

const RESEND_ERRORS = {
    unauthorized: "Only e-board members can send invites.",
    member_not_found: "This person couldn't be found. Try reloading the page.",
    not_invited: "They've already signed in, so there's no invite to send.",
} as const;

// e-board only, for someone who hasn't signed in yet. Tries the automated email again;
// if that fails too, offers a filled-in draft to send from the e-board member's own email
function ResendInvite({ member, viewerName }: { member: Member; viewerName: string }) {
    const [pending, startTransition] = useTransition();
    const [failed, setFailed] = useState(false);

    function resend() {
        startTransition(async () => {
            const result = await resendInviteAction({ memberId: member.id });
            if (result.ok) {
                toast(`Invite sent again to ${member.email}`);
                return;
            }
            if (result.res === "email_failed") {
                setFailed(true);
                return;
            }
            toast(RESEND_ERRORS[result.res]);
        });
    }

    return (
        <>
            <button
                type="button"
                onClick={resend}
                disabled={pending}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-secondary px-5 text-[14px] font-medium transition hover:bg-black/[0.08] disabled:opacity-40"
            >
                <SendIcon className="size-3.5" /> {pending ? "Sending…" : "Resend invite"}
            </button>
            <Dialog open={failed} onOpenChange={setFailed}>
                <DialogContent className="gap-6 rounded-2xl p-6 shadow-2xl ring-black/10 sm:max-w-md">
                    <DialogHeader className="gap-1.5">
                        <DialogTitle className="text-[22px] font-semibold tracking-tight">The invite didn&apos;t send</DialogTitle>
                        <DialogDescription className="text-[14px]">
                            Send it from your own email instead. This opens a filled-in draft to {member.email}; you just press Send.
                        </DialogDescription>
                    </DialogHeader>
                    <InviteFallback name={member.name} email={member.email} invitedBy={viewerName} />
                </DialogContent>
            </Dialog>
        </>
    );
}

// email, phone and join date on one line under the name.
// a missing phone is a prompt for the person, a note for the e-board, and left out for other members
function Contact({ member, joined, viewer, onEdit }: { member: Member; joined: string; viewer: Viewer; onEdit: () => void }) {
    const item = "inline-flex min-w-0 items-center gap-1.5";
    const link = "break-all underline-offset-4 hover:text-foreground hover:underline";
    return (
        <ul aria-label="Contact" className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted-foreground">
            <li className={item}>
                <MailIcon aria-hidden className="size-3.5 shrink-0" />
                <a href={`mailto:${member.email}`} className={link}>{member.email}</a>
            </li>
            {(member.phone || viewer !== "member") && (
                <li className={item}>
                    <PhoneIcon aria-hidden className="size-3.5 shrink-0" />
                    {member.phone && <a href={`tel:+1${member.phone}`} className={link}>{fmtPhone(member.phone)}</a>}
                    {!member.phone && viewer === "self" && (
                        <button type="button" onClick={onEdit} className="text-primary underline-offset-4 hover:underline">Add your phone</button>
                    )}
                    {!member.phone && viewer === "eboard" && <span>No phone</span>}
                </li>
            )}
            <li className={item}>
                <CalendarIcon aria-hidden className="size-3.5 shrink-0" />
                Joined {fmtLong(joined)}
            </li>
        </ul>
    );
}

// ---- counts ----

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

type Stat = { label: string; icon: LucideIcon; value: number; note?: string; extra?: (hero: boolean) => React.ReactNode };

// headline counts. The e-board can't be assigned tasks, so theirs are about the
// projects they oversee. Someone with nothing to count yet gets no row at all
function Stats({ projects, eboard, viewer }: { projects: ProfileProject[]; eboard: boolean; viewer: Viewer }) {
    const started = projects.filter((p) => p.status === "ongoing" || p.status === "completed");
    if (started.length === 0) return null;

    const completed = started.filter((p) => p.status === "completed").length;
    const ongoing = started.length - completed;
    const dated = sum(started.map((p) => p.tasks.dated));
    const onTime = dated ? Math.round((sum(started.map((p) => p.tasks.onTime)) / dated) * 100) : null;
    const clients = [...new Set(started.map((p) => p.client).filter(Boolean))];
    // how punctual someone is stays between them and the e-board
    const showOnTime = viewer !== "member" && onTime !== null;

    // `extra` is a small picture under the number; `hero` says it sits on the garnet card
    const stats: Stat[] = [
        ...(eboard ? [] : [{
            label: "Tasks completed",
            icon: CircleCheckBigIcon,
            value: sum(started.map((p) => p.tasks.done)),
            note: showOnTime ? `${onTime}% on time` : undefined,
            extra: showOnTime ? (hero: boolean) => <Meter percent={onTime!} hero={hero} /> : undefined,
        }]),
        {
            // the number is the filled dots, the note the hollow ones
            ...(eboard
                ? { label: "Projects overseen", value: completed, note: `${ongoing} ongoing` }
                : { label: "Projects completed", value: completed, note: ongoing ? `${ongoing} more ongoing` : undefined }),
            icon: FlagIcon,
            extra: (hero: boolean) => <ProjectDots done={completed} ongoing={ongoing} hero={hero} />,
        },
        { label: "Deliverables shipped", icon: FileCheck2Icon, value: sum(started.map((p) => p.deliverables)), note: "With their teams" },
        { label: "Clients helped", icon: StoreIcon, value: clients.length, extra: () => <ClientStack clients={clients} /> },
    ];

    return (
        // phones: the first card takes a whole row, and a last card left alone takes the row too
        <dl aria-label="Counts" className="mb-10 grid grid-cols-2 gap-3 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
            {stats.map((s, i) => {
                const hero = i === 0;
                const Icon = s.icon;
                return (
                    <div
                        key={s.label}
                        className={cn(
                            "relative flex flex-col overflow-hidden rounded-2xl px-5 pt-4 pb-5 last:even:col-span-2 sm:last:even:col-span-1",
                            hero
                                ? "col-span-2 bg-primary text-primary-foreground shadow-[0_8px_24px_-12px_rgba(125,27,50,0.6)] sm:col-span-1"
                                : "surface",
                        )}
                    >
                        {/* a gold glow in the corner of the garnet card */}
                        {hero && <span aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-44 rounded-full bg-gold/40 blur-3xl" />}
                        <div className="relative flex items-center justify-between gap-2">
                            <dt className={cn("text-[13px]", hero ? "text-white/75" : "text-muted-foreground")}>{s.label}</dt>
                            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", hero ? "bg-white/15 text-white" : "bg-accent text-primary")}>
                                <Icon className="size-3.5" />
                            </span>
                        </div>
                        <dd className={cn("relative mt-1 leading-none font-semibold tracking-[-0.03em] tabular-nums", hero ? "text-[44px]" : "text-[34px]")}>{s.value}</dd>
                        {s.extra && <dd className="relative mt-3">{s.extra(hero)}</dd>}
                        {s.note && <dd className={cn("relative mt-2 text-[13px]", hero ? "text-white/75" : "text-muted-foreground")}>{s.note}</dd>}
                    </div>
                );
            })}
        </dl>
    );
}

// share of dated tasks met on time, filled in gold
function Meter({ percent, hero }: { percent: number; hero: boolean }) {
    return (
        <div aria-hidden className={cn("h-1.5 w-full overflow-hidden rounded-full", hero ? "bg-white/15" : "bg-secondary")}>
            <div className="h-full rounded-full bg-gold" style={{ width: `${percent}%` }} />
        </div>
    );
}

// a dot per project: filled when finished, hollow while ongoing
function ProjectDots({ done, ongoing, hero }: { done: number; ongoing: number; hero: boolean }) {
    const dot = cn("size-2.5 rounded-full border-2", hero ? "border-white" : "border-primary");
    const fill = hero ? "bg-white" : "bg-primary";
    return (
        <div aria-hidden className="flex flex-wrap gap-1.5">
            {Array.from({ length: done }, (_, i) => <span key={`d${i}`} className={cn(dot, fill)} />)}
            {Array.from({ length: ongoing }, (_, i) => <span key={`o${i}`} className={dot} />)}
        </div>
    );
}

// the clients' initials, overlapped; hover (or focus) the row for the full list
function ClientStack({ clients }: { clients: string[] }) {
    const shown = clients.slice(0, 5);
    const more = clients.length - shown.length;
    return (
        <Popover>
            <PopoverTrigger
                openOnHover
                delay={100}
                aria-label={`Clients: ${clients.join(", ")}`}
                className="-m-1 flex items-center rounded-full p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
                {/* the trigger carries the names, so the avatars' own titles would only repeat them */}
                {shown.map((c, i) => <Avatar key={c} name={c} size={24} className={cn("pointer-events-none ring-2 ring-card", i > 0 && "-ml-1.5")} />)}
                {more > 0 && <span className="ml-1.5 text-[12px] text-muted-foreground">+{more}</span>}
            </PopoverTrigger>
            <PopoverContent className="w-64 p-1.5">
                <p className="px-2 pt-1 pb-1.5 text-[12px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Clients · {clients.length}</p>
                <ul className="flex flex-col gap-0.5">
                    {clients.map((c) => (
                        <li key={c} className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
                            <Avatar name={c} size={24} />
                            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{c}</span>
                        </li>
                    ))}
                </ul>
            </PopoverContent>
        </Popover>
    );
}

// a column per week of the term; the busiest weeks carry their number, the rest
// show it on hover, and screen readers get the whole list
function TaskWeeks({ term, weeks }: { term: string; weeks: number[] }) {
    const max = Math.max(...weeks);
    return (
        <section aria-label="Tasks completed by week">
            <h2 className="mb-3 text-[15px] font-semibold">Tasks by week</h2>
            <div className="surface p-5">
                <p className="text-[13px] text-muted-foreground">Completed in {term}</p>
                <div aria-hidden className="mt-3 flex h-28 border-b border-black/10">
                    {weeks.map((n, i) => (
                        <div key={i} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                            {n === max && <span className="mb-1 text-[12px] leading-none font-medium group-hover:invisible">{n}</span>}
                            {/* 70%: leaves room above the tallest column for its number and the hover label */}
                            <span className="w-3 rounded-t-[4px] bg-primary transition group-hover:bg-primary/80" style={{ height: `${(n / max) * 70}%` }} />
                            <span className="pointer-events-none absolute top-0 z-10 hidden rounded-lg bg-foreground px-2 py-1 text-[12px] whitespace-nowrap text-white group-hover:block">
                                <span className="font-semibold">{n}</span> in week {i + 1}
                            </span>
                        </div>
                    ))}
                </div>
                <div aria-hidden className="mt-1.5 flex justify-between text-[12px] text-muted-foreground">
                    <span>Week 1</span>
                    <span>Week {weeks.length}</span>
                </div>
                <ul className="sr-only">{weeks.map((n, i) => <li key={i}>Week {i + 1}: {n}</li>)}</ul>
            </div>
        </section>
    );
}

// ---- projects ----

// one card per role they've had, current projects first
function Projects({ projects, self }: { projects: ProfileProject[]; self: boolean }) {
    const groups = PROJECT_ROLES
        .map((g) => ({
            ...g,
            projects: projects.filter((p) => p.role === g.role).sort((a, b) => STATUS[a.status].rank - STATUS[b.status].rank),
        }))
        .filter((g) => g.projects.length > 0);

    return (
        <section aria-label="Projects" className="min-w-0">
            <h2 className="mb-3 text-[15px] font-semibold">Projects</h2>
            {groups.length === 0 && (
                <Empty>{self ? "You're not on a project yet. The e-board adds people to projects." : "Not on a project yet."}</Empty>
            )}
            <div className="flex flex-col gap-6">
                {groups.map((g) => (
                    <div key={g.role}>
                        <h3 className="mb-2 text-[13px] font-medium text-foreground/70">{g.label}</h3>
                        <ul className="surface divide-y divide-black/[0.06] overflow-hidden">
                            {g.projects.map((p) => <ProjectRow key={p.id} project={p} />)}
                        </ul>
                    </div>
                ))}
            </div>
        </section>
    );
}

// every project links to its page except a closed one, which has none;
// a completed one opens read-only
function ProjectRow({ project: p }: { project: ProfileProject }) {
    const status = STATUS[p.status];
    const body = (
        <>
            <span className="min-w-0 flex-1">
                <span className="block text-[14px] leading-snug font-medium tracking-tight">{p.name}</span>
                <span className="mt-0.5 block text-[13px] text-muted-foreground">{[p.client, p.term].filter(Boolean).join(", ")}</span>
            </span>
            <Pill tone={status.tone}><span className="size-1.5 rounded-full bg-current" />{status.label}</Pill>
        </>
    );
    const row = "flex items-center gap-4 px-5 py-3.5";
    return (
        <li>
            {p.status !== "closed" ? (
                <Link
                    href={`/hub/projects/${p.id}`}
                    className={cn(row, "transition outline-none hover:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset")}
                >
                    {body}
                </Link>
            ) : (
                <div className={row}>{body}</div>
            )}
        </li>
    );
}

// ---- edit ----

const FORM_LABEL = "text-[13px] font-medium text-muted-foreground";

// the action's codes, in words
const FIELD_ERRORS: Record<PhoneError | (string & {}), string> = {
    phone_missing: "Add a phone number",
    phone_invalid: "Enter a 10-digit US number, like (518) 555-0100",
    major_not_listed: "Pick your majors from the list",
    too_many_majors: "Pick at most two majors",
    major_repeated: "Pick two different majors",
    class_year_invalid: "Pick a class year from the list",
};
const ERRORS = {
    unauthorized: "You can only edit your own profile.",
    member_not_found: "Your profile couldn't be found. Try reloading the page.",
} as const;

// lives inside DialogContent, which unmounts on close, so each opening starts fresh
function EditForm({ member, classYears, onSaved }: { member: Member; classYears: number[]; onSaved: () => void }) {
    const [first, setFirst] = useState<string | null>(member.majors[0] ?? null);
    const [second, setSecond] = useState<string | null>(member.majors[1] ?? null);
    const [year, setYear] = useState<string | null>(member.classYear ? String(member.classYear) : null);
    const [phone, setPhone] = useState(member.phone ? fmtPhone(member.phone) : "");
    const [errors, setErrors] = useState<Partial<Record<"phone" | "majors" | "classYear", string>>>({});
    const [pending, startTransition] = useTransition();

    function submit(e: React.FormEvent) {
        e.preventDefault();
        // the same check the action runs, for an answer before the round trip
        const parsed = parsePhone(phone);
        if (!parsed.ok) {
            setErrors({ phone: FIELD_ERRORS[parsed.res] });
            return;
        }
        startTransition(async () => {
            // the raw field goes to the action, which checks it again on its own
            const result = await updateProfileAction({
                memberId: member.id,
                phone,
                majors: [first, second].filter((m) => m !== null) as UpdateMajors,
                classYear: year ? Number(year) : null,
            });
            if (result.ok) {
                toast("Profile saved");
                onSaved();
                return;
            }
            if (typeof result.res === "string") {
                toast(ERRORS[result.res]);
                return;
            }
            const res = result.res;
            const word = (codes?: string[]) => (codes?.[0] ? FIELD_ERRORS[codes[0]] ?? codes[0] : undefined);
            setErrors({ phone: word(res.phone), majors: word(res.majors), classYear: word(res.classYear) });
        });
    }

    return (
        <form onSubmit={submit} className="flex flex-col gap-4">
            <MajorPicker
                id="major"
                label="Major"
                placeholder="Search majors"
                value={first}
                onChange={(v) => {
                    setFirst(v);
                    setErrors((e) => ({ ...e, majors: undefined }));
                }}
                options={UNION_MAJORS.filter((m) => m !== second)}
            />
            <MajorPicker
                id="second-major"
                label="Second major (optional)"
                placeholder="Search majors"
                value={second}
                onChange={(v) => {
                    setSecond(v);
                    setErrors((e) => ({ ...e, majors: undefined }));
                }}
                options={UNION_MAJORS.filter((m) => m !== first)}
                error={errors.majors}
            />
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="class-year" className={FORM_LABEL}>Class year</Label>
                <Select value={year} onValueChange={(v) => setYear(v as string | null)}>
                    <SelectTrigger id="class-year" className={`w-full ${FIELD} data-[size=default]:h-11`} aria-invalid={!!errors.classYear}>
                        <SelectValue placeholder="Pick a year" />
                    </SelectTrigger>
                    <SelectContent>
                        {classYears.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                    </SelectContent>
                </Select>
                {errors.classYear && <p className="text-[13px] text-destructive">{errors.classYear}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="phone" className={FORM_LABEL}>Phone</Label>
                <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    className={FIELD}
                    value={phone}
                    // typing only: anything that isn't a phone character never makes it into the field
                    onChange={(e) => {
                        setPhone(e.target.value.replace(PHONE_JUNK, ""));
                        setErrors((er) => ({ ...er, phone: undefined }));
                    }}
                    placeholder="(518) 555-0100"
                    aria-invalid={!!errors.phone}
                    aria-describedby={errors.phone ? "phone-error" : undefined}
                />
                {errors.phone && <p id="phone-error" className="text-[13px] text-destructive">{errors.phone}</p>}
            </div>
            <PrimaryButton type="submit" disabled={pending} className="mt-2 w-full">{pending ? "Saving…" : "Save"}</PrimaryButton>
        </form>
    );
}

type UpdateMajors = Parameters<typeof updateProfileAction>[0]["majors"];

// type to narrow the list, or open it and scroll; the clear button empties it
function MajorPicker({ id, label, placeholder, value, onChange, options, error }: {
    id: string; label: string; placeholder: string; value: string | null; onChange: (v: string | null) => void; options: readonly string[]; error?: string;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor={id} className={FORM_LABEL}>{label}</Label>
            <Combobox.Root items={options} value={value} onValueChange={(v) => onChange(v as string | null)} autoHighlight>
                <Combobox.InputGroup className="relative">
                    <Combobox.Input id={id} placeholder={placeholder} aria-invalid={!!error} className="field pr-16" />
                    <div className="absolute inset-y-0 right-2 flex items-center gap-0.5 text-muted-foreground">
                        <Combobox.Clear aria-label={`Clear ${label.toLowerCase()}`} className="flex size-7 items-center justify-center rounded-md transition hover:text-foreground">
                            <XIcon className="size-3.5" />
                        </Combobox.Clear>
                        <Combobox.Trigger aria-label={`Show ${label.toLowerCase()} list`} className="flex size-7 items-center justify-center rounded-md transition hover:text-foreground">
                            <ChevronDownIcon className="size-4" />
                        </Combobox.Trigger>
                    </div>
                </Combobox.InputGroup>
                <Combobox.Portal>
                    <Combobox.Positioner className="isolate z-50 outline-none" sideOffset={6}>
                        <Combobox.Popup className="w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) rounded-xl bg-popover p-1.5 text-popover-foreground shadow-xl ring-1 ring-black/[0.08] transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
                            <Combobox.Empty>
                                <p className="px-2.5 py-2 text-[14px] text-muted-foreground">No major matches that</p>
                            </Combobox.Empty>
                            <Combobox.List className="max-h-[min(18rem,var(--available-height))] overflow-y-auto overscroll-contain outline-0 data-empty:hidden">
                                {(item: string) => (
                                    <Combobox.Item
                                        key={item}
                                        value={item}
                                        className="relative flex cursor-pointer items-center rounded-lg py-2 pr-8 pl-2.5 text-[14px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                                    >
                                        <span className="min-w-0 flex-1">{item}</span>
                                        <Combobox.ItemIndicator className="absolute right-2 flex size-4 items-center justify-center">
                                            <CheckIcon className="size-4" />
                                        </Combobox.ItemIndicator>
                                    </Combobox.Item>
                                )}
                            </Combobox.List>
                        </Combobox.Popup>
                    </Combobox.Positioner>
                </Combobox.Portal>
            </Combobox.Root>
            {error && <p className="text-[13px] text-destructive">{error}</p>}
        </div>
    );
}
