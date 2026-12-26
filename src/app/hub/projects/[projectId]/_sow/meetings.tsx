"use client";

import { useState } from "react";
import { BriefcaseBusinessIcon, CalendarIcon, UsersIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { WEEKDAYS, fromIcal, type Schedule, type Weekday } from "@/lib/meetingSchedule";
import { updateSowAction } from "../../actions/sow/updateSow";
import { useSow } from "./context";
import { TARGET } from "./checks";
import { DAY_LETTER, DAY_SHORT, TIMES, dayList, firstMeeting, fmtTime, fmtWeekday, localDate, localDay, nextMeeting } from "./dates";
import { useToday } from "./today";
import { SaveDot, useSave } from "./ui";

// Meetings read as a sentence ("Mon & Thu · 6:30 PM, weekly") and open into
// a small editor. You pick the days first, the way people say it ("we meet
// Mondays"); the first meeting is worked out from a "starting" date. There's
// no Save button: it saves as soon as the schedule is complete

export function Meetings() {
    const { projectId, sow } = useSow();
    return (
        <div className="grid gap-2.5 @md:grid-cols-2">
            <MeetingCard
                which="team"
                title="Team"
                icon={<UsersIcon />}
                value={sow.teamSync}
                onSave={(s) => updateSowAction({ projectId, teamSync: s })}
            />
            <MeetingCard
                which="client"
                title="Client"
                icon={<BriefcaseBusinessIcon />}
                value={sow.clientSync}
                onSave={(s) => updateSowAction({ projectId, clientSync: s })}
            />
        </div>
    );
}

type MeetingCardProps = {
    which: "team" | "client";
    title: string;
    icon: React.ReactNode;
    value: string; // RFC 5545, or "" if not set yet
    onSave: (s: Schedule) => ReturnType<typeof updateSowAction>;
};

function MeetingCard({ which, title, icon, value, onSave }: MeetingCardProps) {
    const { canEdit } = useSow();
    const [open, setOpen] = useState(false);
    const [saveState, save] = useSave();
    const today = useToday();
    const schedule = fromIcal(value);
    const next = schedule && today ? nextMeeting(schedule, today) : null;

    const face = (
        <>
            <span className="flex w-full items-center gap-1.5 text-[12px] font-medium text-muted-foreground [&_svg]:size-3.5">
                {icon}
                {title}
                <SaveDot state={saveState} className="ml-auto" />
            </span>
            {schedule ? (
                <>
                    <span className="mt-2 text-[15px] leading-tight font-semibold tracking-[-0.01em]">
                        {dayList(schedule.days)} · {fmtTime(schedule.time)}
                    </span>
                    <span className="mt-0.5 text-[12.5px] text-muted-foreground">
                        {schedule.interval === 2 ? "Every other week" : "Weekly"} · {schedule.minutes} min · ET
                    </span>
                    {next && (
                        <span className="mt-auto pt-2 text-[12px] text-foreground/70">
                            Next: <span className="font-medium">{next === today ? "Today" : fmtWeekday(next)}</span>
                        </span>
                    )}
                </>
            ) : canEdit ? (
                <>
                    <span className="mt-2 text-[14px] font-medium text-warning">Not set yet</span>
                    <span className="mt-auto pt-2 text-[12px] text-muted-foreground group-hover:text-foreground">Set the day and time →</span>
                </>
            ) : (
                <span className="mt-2 text-[14px] text-muted-foreground">Not set yet</span>
            )}
        </>
    );

    const card = "group flex min-h-[104px] w-full flex-col items-start rounded-xl p-3.5 text-left";
    if (!canEdit) return <div className={cn(card, "bg-secondary/70")}>{face}</div>;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                id={TARGET.meeting(which)}
                className={cn(
                    card,
                    "transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    schedule
                        ? "bg-secondary/70 hover:bg-secondary data-[popup-open]:bg-secondary"
                        : "border border-dashed border-warning/40 bg-warning/[0.03] hover:bg-warning/[0.06]",
                )}
            >
                {face}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[316px] p-0" initialFocus={false}>
                {/* the popup only opens in the browser, where today is known */}
                {today && (
                    <ScheduleEditor
                        title={`${title} meeting`}
                        saved={schedule}
                        today={today}
                        onSave={(s) => save(() => onSave(s))}
                        onDone={() => setOpen(false)}
                    />
                )}
            </PopoverContent>
        </Popover>
    );
}

// what the editor works on: the days and a date to start from, instead of
// the stored first meeting
type Draft = Omit<Schedule, "firstDate"> & { starts: string };

const LENGTHS = [30, 45, 60, 90];

function ScheduleEditor({ title, saved, today, onSave, onDone }: {
    title: string; saved: Schedule | null; today: string; onSave: (s: Schedule) => void; onDone: () => void;
}) {
    const [draft, setDraft] = useState<Draft>(() =>
        saved
            ? { days: saved.days, time: saved.time, minutes: saved.minutes, interval: saved.interval, starts: saved.firstDate }
            : { days: [], time: "18:00", minutes: 60, interval: 1, starts: today },
    );
    const [dateOpen, setDateOpen] = useState(false);
    const first = firstMeeting(draft.days, draft.starts);
    // a saved value that isn't one of the choices (e.g. 6:10 PM, 120 min) still shows
    const times = TIMES.includes(draft.time) ? TIMES : [...TIMES, draft.time].sort();
    const lengths = LENGTHS.includes(draft.minutes) ? LENGTHS : [...LENGTHS, draft.minutes].sort((a, b) => a - b);

    // saves the moment the schedule is whole; until then only the draft changes
    function change(patch: Partial<Draft>) {
        const next = { ...draft, ...patch };
        setDraft(next);
        const firstDate = firstMeeting(next.days, next.starts);
        if (firstDate) onSave({ firstDate, time: next.time, minutes: next.minutes, days: next.days, interval: next.interval });
    }

    function toggle(d: Weekday) {
        const days = draft.days.includes(d) ? draft.days.filter((x) => x !== d) : [...draft.days, d];
        change({ days: WEEKDAYS.filter((x) => days.includes(x)) });
    }

    return (
        <div className="text-[13px]">
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
                <p className="text-[14px] font-semibold">{title}</p>
                <span className="text-[11.5px] text-muted-foreground">Eastern time</span>
            </div>

            <div className="space-y-3.5 px-4 pb-4">
                <Field label="Days">
                    <div role="group" aria-label="Days" className="flex justify-between">
                        {WEEKDAYS.map((d) => {
                            const on = draft.days.includes(d);
                            return (
                                <button
                                    key={d}
                                    type="button"
                                    aria-pressed={on}
                                    aria-label={DAY_SHORT[d]}
                                    title={DAY_SHORT[d]}
                                    onClick={() => toggle(d)}
                                    className={cn(
                                        "size-8 rounded-full text-[12.5px] font-medium transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
                                        on ? "bg-primary text-primary-foreground shadow-sm" : "bg-secondary text-foreground/70 hover:bg-black/[0.07]",
                                    )}
                                >
                                    {DAY_LETTER[d]}
                                </button>
                            );
                        })}
                    </div>
                </Field>

                <div className="grid grid-cols-[1fr_auto] gap-3">
                    <Field label="Time">
                        <Select value={draft.time} onValueChange={(v) => v && change({ time: v })} items={times.map((t) => ({ value: t, label: fmtTime(t) }))}>
                            <SelectTrigger aria-label="Time" className="h-8 w-full rounded-lg border-transparent bg-secondary text-[13px] data-[size=default]:h-8">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-64">
                                {times.map((t) => <SelectItem key={t} value={t}>{fmtTime(t)}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field label="Length">
                        <Segmented
                            label="Length"
                            value={draft.minutes}
                            options={lengths.map((m) => ({ value: m, label: `${m}` }))}
                            onChange={(minutes) => change({ minutes })}
                            suffix="min"
                        />
                    </Field>
                </div>

                <div className="grid grid-cols-[auto_1fr] gap-3">
                    <Field label="Repeats">
                        <Segmented
                            label="Repeats"
                            value={draft.interval}
                            options={[{ value: 1 as const, label: "Weekly" }, { value: 2 as const, label: "Biweekly" }]}
                            onChange={(interval) => change({ interval })}
                        />
                    </Field>
                    <Field label="Starting">
                        <Popover open={dateOpen} onOpenChange={setDateOpen}>
                            <PopoverTrigger className="flex h-8 w-full items-center gap-1.5 rounded-lg bg-secondary px-2.5 text-left text-[13px] outline-none hover:bg-black/[0.07] focus-visible:ring-3 focus-visible:ring-ring/50">
                                <CalendarIcon className="size-3.5 text-muted-foreground" />
                                {draft.starts === today ? "Today" : fmtWeekday(draft.starts)}
                            </PopoverTrigger>
                            <PopoverContent align="end" initialFocus={false}>
                                <Calendar
                                    autoFocus
                                    mode="single"
                                    selected={localDate(draft.starts)}
                                    defaultMonth={localDate(draft.starts)}
                                    onSelect={(d) => {
                                        if (!d) return;
                                        change({ starts: localDay(d) });
                                        setDateOpen(false);
                                    }}
                                />
                            </PopoverContent>
                        </Popover>
                    </Field>
                </div>
            </div>

            {/* what it adds up to, in words */}
            <div className="flex items-center gap-3 rounded-b-xl border-t border-black/[0.06] bg-secondary/50 px-4 py-3">
                <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-muted-foreground">
                    {first ? (
                        <>First meeting <span className="font-medium text-foreground">{fmtWeekday(first)}</span>, {fmtTime(draft.time)}</>
                    ) : (
                        <span className="text-warning">Pick at least one day</span>
                    )}
                </p>
                <button
                    type="button"
                    onClick={onDone}
                    className="h-7 rounded-full bg-foreground px-3 text-[12.5px] font-medium text-background transition hover:bg-foreground/85"
                >
                    Done
                </button>
            </div>
        </div>
    );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="min-w-0 space-y-1.5">
            <p className="text-[11.5px] font-medium text-muted-foreground">{label}</p>
            {children}
        </div>
    );
}

function Segmented<T extends string | number>({ label, value, options, onChange, suffix }: {
    label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; suffix?: string;
}) {
    return (
        <div role="radiogroup" aria-label={label} className="inline-flex h-8 items-center rounded-lg bg-secondary p-0.5">
            {options.map((o) => (
                <button
                    key={String(o.value)}
                    type="button"
                    role="radio"
                    aria-checked={value === o.value}
                    onClick={() => onChange(o.value)}
                    className={cn(
                        "h-7 rounded-md px-2 text-[12.5px] font-medium tabular-nums transition outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                        value === o.value ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )}
                >
                    {o.label}
                </button>
            ))}
            {suffix && <span className="px-1.5 text-[11.5px] text-muted-foreground">{suffix}</span>}
        </div>
    );
}
