"use client";

import { useState } from "react";
import { CheckIcon } from "lucide-react";
import { Pill, type Tone } from "@/components/brand";
import { FORM_LABEL } from "@/components/hub/profile-fields";
import { cn } from "@/lib/utils";

// The intro after step 1, per role: the words go on the garnet panel, the preview beside
// them. Previews are made-up data in the hub's own card style; nothing here is saved.
// When a screen they describe changes, change it here too

type Slide = { title: string; body: string; Preview: () => React.ReactNode };

export const SLIDES: Record<"member" | "eboard" | "alumni", Slide[]> = {
    member: [
        {
            title: "Your work, in one list.",
            body: "You start without a project. Once you’re added to one, your tasks show up on the Hub page, soonest first. Tick one off when it’s done.",
            Preview: Tasks,
        },
        {
            title: "Every project has its own page.",
            body: "It holds the plan, the tasks, the files and the team. Open one of your tasks to add files to it.",
            Preview: Project,
        },
        {
            title: "Project managers check in on Fridays.",
            body: "If you lead a project, you send the e-board a short check-in by 11:59 PM every Friday. Analysts don’t send one.",
            Preview: CheckIn,
        },
    ],
    eboard: [
        {
            title: "See what needs attention.",
            body: "Your Hub page lists the projects with a problem, worst first: missing check-ins, late work, clients nobody has contacted.",
            Preview: Attention,
        },
        {
            title: "Get a project started.",
            body: "You create the project and pick who leads it. The project manager takes it from there, and you come back in to sign.",
            Preview: Lifecycle,
        },
        {
            title: "Add people.",
            body: "Only the e-board can invite someone. They get an email, sign in with Google, and see the same first step you did.",
            Preview: Invite,
        },
    ],
    // nothing is built for alumni yet
    alumni: [],
};

const ROW = "flex flex-wrap items-center gap-3 px-5 py-3.5";
const TITLE = "text-[14px] leading-snug font-medium";

function Heading({ children, example = true }: { children: string; example?: boolean }) {
    return (
        <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-semibold">{children}</h2>
            {example && <span className="text-[13px] text-muted-foreground">Example</span>}
        </div>
    );
}

// ---- members ----

const TASKS = [
    { title: "Draft competitor one-pager", place: "Hudson Mill Coffee · Competitor scan", due: "Thu, Jan 14" },
    { title: "Write survey questions 6–10", place: "Northgate Dental · Patient survey", due: "Mon, Jan 18" },
    { title: "Pull foot-traffic data", place: "Hudson Mill Coffee · Competitor scan", due: "Wed, Jan 20" },
];

function Tasks() {
    const [done, setDone] = useState<string[]>([]);
    const toggle = (t: string) => setDone((d) => (d.includes(t) ? d.filter((x) => x !== t) : [...d, t]));
    return (
        <section>
            <Heading>Your tasks</Heading>
            <ul className="surface divide-y divide-black/[0.06] overflow-hidden">
                {TASKS.map((t) => {
                    const on = done.includes(t.title);
                    return (
                        <li key={t.title} className="flex items-center gap-1 py-2 pr-5 pl-2">
                            <button
                                type="button"
                                role="checkbox"
                                aria-checked={on}
                                aria-label={`Mark ${t.title} done`}
                                onClick={() => toggle(t.title)}
                                className="group flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <span className={cn("flex size-[18px] items-center justify-center rounded-full ring-1 transition", on ? "bg-primary ring-primary" : "ring-black/20 group-hover:ring-primary/60")}>
                                    {on && <CheckIcon className="size-3 text-white" strokeWidth={3} />}
                                </span>
                            </button>
                            <span className="min-w-0 flex-1">
                                <span className={cn("block", TITLE, on && "text-muted-foreground line-through")}>{t.title}</span>
                                <span className="block text-[12px] text-muted-foreground">{t.place}</span>
                            </span>
                            <span className="text-[13px] whitespace-nowrap text-muted-foreground">{t.due}</span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

const DELIVERABLES = [
    { title: "Discovery notes", when: "Done" },
    { title: "Competitor scan", note: "3 tasks, 1 yours", when: "Jan 22" },
    { title: "Customer survey", when: "Feb 5" },
    { title: "Final report", when: "Mar 5" },
];

function Project() {
    return (
        <section>
            <Heading>A project</Heading>
            <div className="surface divide-y divide-black/[0.06] overflow-hidden">
                <div className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                        <span className="text-[17px] font-semibold tracking-tight">Hudson Mill Coffee</span>
                        <Pill tone="success"><span className="size-1.5 rounded-full bg-current" />On track</Pill>
                    </div>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">Led by Jordan Park · 4 analysts</p>
                    <div className="mt-4 flex items-center gap-2.5">
                        <span aria-hidden className="grid flex-1 grid-cols-4 gap-[3px]">
                            {DELIVERABLES.map((d) => <span key={d.title} className={cn("h-1.5 rounded-full", d.when === "Done" ? "bg-foreground/75" : "bg-black/10")} />)}
                        </span>
                        <span className="text-[13px]">1 of 4 deliverables</span>
                    </div>
                </div>
                {DELIVERABLES.map((d) => (
                    <div key={d.title} className={ROW}>
                        <span className="min-w-0 flex-1">
                            <span className={cn("block", TITLE)}>{d.title}</span>
                            {d.note && <span className="block text-[12px] text-muted-foreground">{d.note}</span>}
                        </span>
                        <span className={cn("text-[13px]", d.when === "Done" ? "text-success" : "text-muted-foreground")}>{d.when}</span>
                    </div>
                ))}
            </div>
        </section>
    );
}

// the check-in form's statuses
const HEALTH = [
    { label: "On track", dot: "bg-success" },
    { label: "At risk", dot: "bg-warning" },
    { label: "Stalled", dot: "bg-destructive" },
];

function CheckIn() {
    const [status, setStatus] = useState("On track");
    return (
        <section>
            <Heading>Check-in</Heading>
            <div className="surface flex flex-col gap-5 p-5">
                <div>
                    <p className="text-[17px] font-semibold tracking-tight">Week of Fri, Jan 15</p>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">Hudson Mill Coffee</p>
                </div>
                <div>
                    <p className={cn(FORM_LABEL, "mb-2")}>How’s it going?</p>
                    <div role="radiogroup" aria-label="How’s it going?" className="flex flex-wrap gap-2">
                        {HEALTH.map((h) => (
                            <button
                                key={h.label}
                                type="button"
                                role="radio"
                                aria-checked={status === h.label}
                                onClick={() => setStatus(h.label)}
                                className={cn(
                                    "inline-flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-medium ring-1 ring-black/[0.1] transition ring-inset",
                                    status === h.label ? "bg-foreground text-background" : "hover:bg-secondary",
                                )}
                            >
                                <span className={cn("size-2 rounded-full", h.dot)} />{h.label}
                            </button>
                        ))}
                    </div>
                </div>
                <div>
                    <p className={cn(FORM_LABEL, "mb-2")}>Done so far</p>
                    <ul className="flex flex-col gap-2 text-[14px]">
                        <li className="flex justify-between gap-3">Discovery notes <span className="text-[12px] text-muted-foreground">Deliverable</span></li>
                        <li className="flex justify-between gap-3">Interview the owner <span className="text-[12px] text-muted-foreground">Task</span></li>
                    </ul>
                </div>
                <div>
                    <p className={cn(FORM_LABEL, "mb-2")}>Anything blocking you?</p>
                    <p className="text-[14px]">Waiting on last year’s sales numbers</p>
                </div>
            </div>
        </section>
    );
}

// ---- e-board ----

const ISSUES: { name: string; text: string; color?: string; pill: string; tone: Tone }[] = [
    { name: "Northgate Dental", text: "Check-in for Jan 15 not sent", color: "text-destructive", pill: "Stalled", tone: "danger" },
    { name: "Hudson Mill Coffee", text: "No client contact for 11 days", color: "text-warning", pill: "At risk", tone: "warning" },
    { name: "Riverside Pantry", text: "Needs a PM", pill: "Open", tone: "accent" },
];

function Attention() {
    return (
        <section>
            <Heading>Needs attention</Heading>
            <ul className="surface divide-y divide-black/[0.06] overflow-hidden">
                {ISSUES.map((i) => (
                    <li key={i.name} className={ROW}>
                        <span className="min-w-0 flex-1 basis-40">
                            <span className={cn("block", TITLE)}>{i.name}</span>
                            <span className={cn("block text-[13px]", i.color)}>{i.text}</span>
                        </span>
                        <Pill tone={i.tone}><span className="size-1.5 rounded-full bg-current" />{i.pill}</Pill>
                    </li>
                ))}
            </ul>
        </section>
    );
}

const STAGES = [
    { title: "Create the project", who: "You" },
    { title: "Pick a project manager", who: "You" },
    { title: "Write the statement of work", who: "PM" },
    { title: "Sign it", note: "If you’re a signer, it’s under Waiting on you", who: "Signers" },
    { title: "Upload the signed copy and start", who: "PM or you" },
];

function Lifecycle() {
    return (
        <section>
            <Heading example={false}>From open to ongoing</Heading>
            <ol className="surface divide-y divide-black/[0.06] overflow-hidden">
                {STAGES.map((s, i) => (
                    <li key={s.title} className="flex items-center gap-3 px-5 py-3.5">
                        <span aria-hidden className="w-4 shrink-0 text-[13px] text-muted-foreground tabular-nums">{i + 1}</span>
                        <span className="min-w-0 flex-1">
                            <span className={cn("block", TITLE)}>{s.title}</span>
                            {s.note && <span className="block text-[12px] text-muted-foreground">{s.note}</span>}
                        </span>
                        <span className="shrink-0 text-[13px] text-muted-foreground">{s.who}</span>
                    </li>
                ))}
            </ol>
        </section>
    );
}

const INVITE = [
    { label: "Name", value: "Maya Chen", note: "Filled in for them when they first sign in. They can fix it." },
    { label: "Email", value: "chenm@union.edu" },
    { label: "Role", value: "Member", note: "Decides what they see and which intro they get." },
];

function Invite() {
    return (
        <section>
            <Heading>Add a person</Heading>
            <dl className="surface flex flex-col gap-4 p-5">
                {INVITE.map((f) => (
                    <div key={f.label} className="flex flex-col gap-1.5">
                        <dt className={FORM_LABEL}>{f.label}</dt>
                        <dd className="flex h-11 items-center rounded-xl bg-secondary px-3.5 text-[15px]">{f.value}</dd>
                        {f.note && <dd className="text-[13px] text-muted-foreground">{f.note}</dd>}
                    </div>
                ))}
            </dl>
        </section>
    );
}
