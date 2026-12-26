"use client";

import { ProfileLink } from "@/components/hub/ui";
import { useState } from "react";
import { CheckIcon, NotebookPenIcon, PencilLineIcon, TriangleAlertIcon } from "lucide-react";
import { Avatar, Pill, type Tone } from "@/components/brand";
import { cn } from "@/lib/utils";
import { daysLate, nyDay } from "@/domain/checkIns";
import { fmtShort, fmtWeekday, toDays } from "../_sow/dates";
import type { CheckInStatus, CheckIn } from "./data";
import { useOngoing } from "./store";
import { Sheet, SheetButton, SheetLabel } from "./bits";
import { DateField } from "./date-field";

export const STATUS: Record<CheckInStatus, { label: string; tone: Tone }> = {
    good: { label: "On track", tone: "success" },
    risk: { label: "At risk", tone: "warning" },
    stalled: { label: "Stalled", tone: "danger" },
};

// the PM's word from the latest check-in, next to the project's name
export function HealthPill() {
    const { latestCheckIn, showView } = useOngoing();
    if (!latestCheckIn) return null;
    const s = STATUS[latestCheckIn.status];
    return (
        <button type="button" onClick={() => showView("checkins")} title={`From the check-in for ${fmtShort(latestCheckIn.weekOf)}`}>
            {/* the check-in's icon after the words: this is what the last check-in said */}
            <Pill tone={s.tone}>
                {s.label}
                <span className="font-normal opacity-70">· {fmtShort(latestCheckIn.weekOf)}</span>
                <NotebookPenIcon className="size-3" />
            </Pill>
        </button>
    );
}

// ---- the form ----

export function CheckInSheet() {
    const { checkInOpen, setCheckInOpen, canManage } = useOngoing();
    return (
        <Sheet open={checkInOpen && canManage} onClose={() => setCheckInOpen(false)} label="Check-in">
            <CheckInForm onDone={() => setCheckInOpen(false)} />
        </Sheet>
    );
}

function CheckInForm({ onDone }: { onDone: () => void }) {
    const { nextWeekOf, previous, suggestedDone, submitCheckIn, due, today, saving } = useOngoing();
    const [status, setStatus] = useState<CheckInStatus | null>(null);
    const [keep, setKeep] = useState<Set<string>>(() => new Set(suggestedDone.map((d) => `${d.kind}:${d.id}`)));
    const [report, setReport] = useState("");
    const [blockers, setBlockers] = useState("");
    const [lastClientContact, setLastClientContact] = useState("");
    const alreadySent = due.state === "done";
    const ready = !!status && !!lastClientContact && lastClientContact <= today;

    function toggle(key: string) {
        setKeep((s) => {
            const next = new Set(s);
            if (!next.delete(key)) next.add(key);
            return next;
        });
    }

    if (alreadySent) {
        return (
            <div className="flex-1 px-6 pt-6 sm:px-8">
                <p className="text-[13px] text-muted-foreground">Check-in</p>
                <h2 className="mt-1 pr-10 text-[22px] font-semibold tracking-tight">Already sent for {fmtShort(nextWeekOf)}</h2>
                <p className="mt-2 text-[14px] text-muted-foreground">You can add to it from the Check-ins tab.</p>
            </div>
        );
    }

    return (
        <>
            <div className="flex-1 overflow-y-auto px-6 pt-6 pb-10 sm:px-8">
                <p className="text-[13px] text-muted-foreground">Check-in</p>
                <h2 className="mt-1 pr-10 text-[22px] leading-tight font-semibold tracking-tight">Week of {fmtWeekday(nextWeekOf)}</h2>
                <p className="mt-1 text-[13px] text-muted-foreground">Goes to the e-board. Once sent, it can only be added to.</p>

                <SheetLabel className="mt-7">How&apos;s it going?</SheetLabel>
                <div role="radiogroup" className="flex flex-wrap gap-2">
                    {(Object.keys(STATUS) as CheckInStatus[]).map((s) => (
                        <button
                            key={s}
                            type="button"
                            role="radio"
                            aria-checked={status === s}
                            onClick={() => setStatus(s)}
                            className={cn(
                                "inline-flex h-9 items-center gap-2 rounded-full px-4 text-[14px] font-medium ring-1 ring-black/[0.1] transition ring-inset hover:bg-secondary",
                                status === s && "bg-foreground text-background ring-foreground hover:bg-foreground",
                            )}
                        >
                            <span className={cn("size-2 rounded-full", s === "good" ? "bg-success" : s === "risk" ? "bg-warning" : "bg-destructive")} />
                            {STATUS[s].label}
                        </button>
                    ))}
                </div>

                <SheetLabel className="mt-7">
                    Done {previous ? `since ${fmtShort(previous.weekOf)}` : "so far"}
                </SheetLabel>
                {suggestedDone.length === 0 ? (
                    <p className="text-[14px] text-muted-foreground">Nothing marked done since then.</p>
                ) : (
                    <ul className="-mx-2">
                        {suggestedDone.map((d) => {
                            const key = `${d.kind}:${d.id}`;
                            const on = keep.has(key);
                            return (
                                <li key={key}>
                                    <button
                                        type="button"
                                        role="checkbox"
                                        aria-checked={on}
                                        onClick={() => toggle(key)}
                                        className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-[14px] transition hover:bg-black/[0.03]"
                                    >
                                        <span className={cn("flex size-[18px] shrink-0 items-center justify-center rounded-[5px] ring-1 transition", on ? "bg-primary ring-primary" : "ring-black/20")}>
                                            {on && <CheckIcon className="size-3 text-white" strokeWidth={3} />}
                                        </span>
                                        <span className={cn("min-w-0 flex-1 truncate", !on && "text-muted-foreground line-through decoration-black/25")}>{d.title}</span>
                                        <span className="text-[12px] text-muted-foreground">{d.kind === "deliverable" ? "Deliverable" : "Task"}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}

                <SheetLabel className="mt-7">Anything to add?</SheetLabel>
                <textarea
                    value={report}
                    onChange={(e) => setReport(e.target.value)}
                    rows={3}
                    placeholder="Client updates and next steps"
                    className="field min-h-24 w-full resize-y rounded-xl py-2.5 text-[14px] leading-relaxed"
                />

                <SheetLabel className="mt-6">Anything blocking you?</SheetLabel>
                <input
                    value={blockers}
                    onChange={(e) => setBlockers(e.target.value)}
                    placeholder="Describe any blockers"
                    className="field h-10 w-full rounded-xl text-[14px]"
                />

                <SheetLabel className="mt-6">Last client contact</SheetLabel>
                <DateField
                    label="Last client contact"
                    value={lastClientContact || null}
                    max={today}
                    onChange={(day) => setLastClientContact(day ?? "")}
                />
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-black/[0.06] px-6 py-3 sm:px-8">
                <button
                    type="button"
                    disabled={!ready || saving}
                    onClick={async () => {
                        if (status && await submitCheckIn({ status, report, blockers, lastClientContact, keep })) onDone();
                    }}
                    className={cn("inline-flex h-9 items-center rounded-full bg-primary px-4 text-[14px] font-medium text-primary-foreground transition hover:bg-primary/90", !ready && "opacity-40")}
                >
                    {saving ? "Sending…" : "Send check-in"}
                </button>
            </div>
        </>
    );
}

// ---- history ----

// every Friday since the first one due, newest first: what was sent, or a gap
export function CheckInsView() {
    const { checkIns, due, setCheckInOpen, canManage } = useOngoing();
    // this week's is in: another can't be sent, only added to
    const sentThisWeek = due.state === "done";
    const rows: ({ kind: "sent"; c: CheckIn } | { kind: "missed"; weekOf: string })[] = [
        ...checkIns.map((c) => ({ kind: "sent" as const, c })),
        ...due.missed.map((weekOf) => ({ kind: "missed" as const, weekOf })),
    ].sort((a, b) => (b.kind === "sent" ? b.c.weekOf : b.weekOf).localeCompare(a.kind === "sent" ? a.c.weekOf : a.weekOf));
    const owed = due.state === "due_soon" || due.state === "due_today" || due.state === "late";

    return (
        <div className="min-w-0 max-w-3xl wrap-anywhere">
            <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                <span>{checkIns.length} sent</span>
                {due.missed.length > 0 && <span className="text-warning">· {due.missed.length} missed</span>}
                {canManage && <button
                    type="button"
                    disabled={sentThisWeek}
                    onClick={() => setCheckInOpen(true)}
                    className="ml-2 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-primary transition hover:bg-accent disabled:text-muted-foreground/60 disabled:hover:bg-transparent"
                >
                    <NotebookPenIcon className="size-3.5" /> Write check-in
                </button>}
                {sentThisWeek && canManage && (
                    <span className="text-[12px] text-muted-foreground">
                        This week&apos;s check-in is done. You can add to it using <PencilLineIcon className="inline-block size-3 align-text-bottom" aria-label="Add to this" />
                    </span>
                )}
            </div>
            {owed && canManage && (
                <button
                    type="button"
                    onClick={() => setCheckInOpen(true)}
                    className="mb-3 flex w-full items-center gap-3 rounded-2xl border border-dashed border-black/15 px-4 py-3 text-left text-[14px] text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
                >
                    <NotebookPenIcon className="size-4" />
                    {fmtWeekday(due.weekOf)}: {due.state === "late" ? "late, write it now" : "write this week's check-in"}
                </button>
            )}
            <ul className="flex flex-col gap-3">
                {rows.map((r) =>
                    r.kind === "missed" ? (
                        <li key={r.weekOf} className="flex items-center gap-3 rounded-2xl bg-warning/5 px-4 py-2.5 text-[13px]">
                            <span className="font-medium tabular-nums">{fmtWeekday(r.weekOf)}</span>
                            <span className="text-warning">No check-in</span>
                        </li>
                    ) : (
                        <CheckInEntry key={r.c.id} c={r.c} />
                    ),
                )}
            </ul>
        </div>
    );
}

// One sent check-in, as the same labeled fields every week so weeks read
// alike: notes first, then blockers, client contact, what got done.
//
//   Fri, Dec 11  [At risk]                     (MC) Maya Chen · On time
//   ─────────────────────────────────────────────────────────────────
//   Notes           Mid-term went well; …
//                   ADDED LATER  the interview themes doc is …
//   Blockers        ⚠ The sign-up flow needs access …
//   Client contact  Wed, Dec 9 · 2 days before
//   Done · 3        ✓ Peer pantry benchmark               Deliverable
//   ─────────────────────────────────────────────────────────────────
//                                                       + Add to this
//
// The latest one shows what got done and its status in color; older ones
// fold it, and their status is grey
function CheckInEntry({ c }: { c: CheckIn }) {
    const { appendCheckIn, latestCheckIn, personName, canManage, saving } = useOngoing();
    const latest = latestCheckIn?.id === c.id;
    const [showDone, setShowDone] = useState(latest);
    const [adding, setAdding] = useState(false);
    const [addReport, setAddReport] = useState("");
    const [addBlockers, setAddBlockers] = useState("");
    const late = daysLate({ weekOf: c.weekOf, submittedAt: c.submittedAt });
    const s = STATUS[c.status];
    const contactGap = toDays(nyDay(c.submittedAt)) - toDays(c.lastClientContact);

    return (
        <li className="rounded-2xl ring-1 ring-black/[0.07]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-black/[0.06] px-4 py-3">
                <span className="text-[14px] font-semibold tabular-nums">{fmtWeekday(c.weekOf)}</span>
                {/* only the latest says how the project is now; older ones are history, in grey */}
                <Pill tone={latest ? s.tone : undefined}>{s.label}</Pill>
                <span className="ml-auto flex min-w-0 max-w-full flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                    <ProfileLink id={c.authorId} className="inline-flex items-center gap-2 text-foreground/80">
                        <Avatar name={personName(c.authorId)} size={20} className="pointer-events-none" />
                        {personName(c.authorId)}
                    </ProfileLink>·
                    {late > 0 ? <span className="font-medium text-warning">{late} day{late > 1 ? "s" : ""} late</span> : "On time"}
                </span>
            </div>

            {/* labels to the left; on phones, each over its value */}
            <dl className="flex flex-col gap-3.5 px-4 py-3.5 text-[13px] leading-relaxed sm:grid sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:gap-x-4">
                {c.report && (
                    <Field label="Notes">
                        <Paragraphs text={c.report} />
                    </Field>
                )}
                <Field label="Blockers">
                    {c.blockers ? (
                        <span className="flex gap-1.5">
                            <TriangleAlertIcon className="mt-[0.3rem] size-3 shrink-0 text-warning" />
                            <Paragraphs text={c.blockers} />
                        </span>
                    ) : (
                        <span className="text-muted-foreground">None</span>
                    )}
                </Field>
                <Field label="Client contact">
                    <span className="tabular-nums">{fmtWeekday(c.lastClientContact)}</span>
                    <span className="text-muted-foreground"> · {contactGap <= 0 ? "that day" : `${contactGap} day${contactGap > 1 ? "s" : ""} before`}</span>
                </Field>
                <Field label={c.done.length > 0 ? `Done · ${c.done.length}` : "Done"}>
                    {c.done.length === 0 ? (
                        <span className="text-muted-foreground">Nothing marked done</span>
                    ) : showDone ? (
                        <>
                            <ul className="flex flex-col gap-1">
                                {c.done.map((d) => (
                                    <li key={`${d.kind}:${d.id}`} className="flex items-center gap-2">
                                        <CheckIcon className="size-3 shrink-0 text-success" strokeWidth={3} />
                                        <span className="min-w-0 flex-1 truncate">{d.title}</span>
                                        <span className="text-[12px] text-muted-foreground">{d.kind === "deliverable" ? "Deliverable" : "Task"}</span>
                                    </li>
                                ))}
                            </ul>
                            <button type="button" onClick={() => setShowDone(false)} className="mt-1 text-[12px] text-muted-foreground transition hover:text-foreground">
                                Hide
                            </button>
                        </>
                    ) : (
                        <button type="button" onClick={() => setShowDone(true)} className="text-muted-foreground transition hover:text-foreground">
                            Show {c.done.length} item{c.done.length > 1 ? "s" : ""}
                        </button>
                    )}
                </Field>
            </dl>

            {canManage && !adding && (
                <div className="flex border-t border-black/[0.06] px-4 py-2">
                    <button
                        type="button"
                        onClick={() => setAdding(true)}
                        // the latest is the one still worth adding to
                        className={cn("ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] transition hover:bg-secondary hover:text-foreground", latest ? "font-medium text-foreground" : "text-muted-foreground")}
                    >
                        <PencilLineIcon className="size-3" /> Add to this
                    </button>
                </div>
            )}
            {canManage && adding && (
                <div className="border-t border-black/[0.06] px-4 py-3">
                    <div className="overflow-hidden rounded-xl bg-secondary/50 ring-1 ring-black/[0.08]">
                        <label className="block px-3.5 py-2.5 transition-colors focus-within:bg-card">
                            <span className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                                <PencilLineIcon className="size-3.5" /> Notes
                            </span>
                            <textarea
                                autoFocus
                                value={addReport}
                                onChange={(e) => setAddReport(e.target.value)}
                                placeholder="Add an update or next step"
                                className="field-sizing-content mt-1 block min-h-12 w-full resize-none bg-transparent text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground/60"
                            />
                        </label>
                        <label className="block border-t border-black/[0.06] px-3.5 py-2.5 transition-colors focus-within:bg-card">
                            <span className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                                <TriangleAlertIcon className="size-3.5 text-warning" /> Blockers
                            </span>
                            <textarea
                                value={addBlockers}
                                onChange={(e) => setAddBlockers(e.target.value)}
                                placeholder="Describe any new blockers"
                                className="field-sizing-content mt-1 block min-h-5 w-full resize-none bg-transparent text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground/60"
                            />
                        </label>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <p className="text-[12px] text-muted-foreground">Appears as <span className="rounded bg-secondary px-1 py-px text-[10px] font-semibold tracking-wide uppercase">Added later</span></p>
                        <div className="ml-auto flex items-center gap-1.5">
                            <SheetButton onClick={() => { setAdding(false); setAddReport(""); setAddBlockers(""); }} className="rounded-full bg-transparent">
                                Cancel
                            </SheetButton>
                            <SheetButton
                                disabled={saving || (!addReport.trim() && !addBlockers.trim())}
                                className={cn("rounded-full bg-primary text-primary-foreground hover:bg-primary/90", (addReport.trim() || addBlockers.trim()) && "disabled:opacity-100")}
                                onClick={async () => {
                                    if (await appendCheckIn(c.id, { report: addReport, blockers: addBlockers })) {
                                        setAdding(false);
                                        setAddReport("");
                                        setAddBlockers("");
                                    }
                                }}
                            >
                                Add to check-in
                            </SheetButton>
                        </div>
                    </div>
                </div>
            )}
        </li>
    );
}

// one row of a check-in: the label on the left, what was said on the right.
// On phones the label sits over it; from sm up the div steps aside
// (contents) so label and value take the dl's two columns
function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="sm:contents">
            <dt className="mb-0.5 text-[12px] font-medium text-muted-foreground sm:mb-0 sm:leading-[1.6rem]">{label}</dt>
            <dd className="min-w-0">{children}</dd>
        </div>
    );
}

// what was sent, by paragraph; text added after sending ("Added later: …",
// from appendCheckIn) gets a small tag instead of the words
function Paragraphs({ text }: { text: string }) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            {text.split("\n\n").map((p, i) => {
                const later = p.startsWith("Added later: ");
                return (
                    <p key={i} className="whitespace-pre-wrap wrap-anywhere">
                        {later && <span className="mr-1.5 rounded bg-secondary px-1 py-px text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">Added later</span>}
                        {later ? p.slice("Added later: ".length) : p}
                    </p>
                );
            })}
        </div>
    );
}
