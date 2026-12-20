import { TIMEZONE, WEEKDAYS, weekdayOf } from "@/lib/meetingSchedule";
import type { milestoneDeliverables, tasks } from "@/db/schema";
import type { DoneItem } from "@/db/tools/types/doneItem";

// A PM check-in is due every Friday by 11:59 PM New York time. A check-in's
// weekOf is the Friday it counts for, so a project has at most one a week.
// Days are "YYYY-MM-DD" strings, and "today" is always the day in New York

const DAY_MS = 24 * 60 * 60 * 1000;

// the day it is in New York at a given moment
export function nyDay(at: Date): string {
    // en-CA writes dates as YYYY-MM-DD
    return at.toLocaleDateString("en-CA", { timeZone: TIMEZONE });
}

function addDays(day: string, n: number): string {
    return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

// whole days from one day to another; negative when "to" comes first
function daysBetween(from: string, to: string): number {
    return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

// that day if it's a Friday, otherwise the next Friday
export function fridayOnOrAfter(day: string): string {
    // Monday = 0 … Friday = 4 … Sunday = 6
    const i = WEEKDAYS.indexOf(weekdayOf(day));
    return addDays(day, (4 - i + 7) % 7);
}

// a missed Friday can still be sent late until the Monday after
const LATE_GRACE_DAYS = 3;

// last Friday's check-in, if it's missing and can still be sent late
function openLateFriday(today: string, startDay: string, weeksDone: Set<string>): string | null {
    const last = addDays(fridayOnOrAfter(today), -7);
    const countsForProject = last >= fridayOnOrAfter(startDay);
    const inGrace = daysBetween(last, today) <= LATE_GRACE_DAYS;
    return countsForProject && inGrace && !weeksDone.has(last) ? last : null;
}

// ---- on submit ----

// the Friday a check-in sent today counts for: last Friday's (late) if it's
// missing and it's Saturday to Monday, otherwise this week's.
// If that Friday already has a check-in, the form edits it
export function weekOfForSubmit(today: string, startDay: string, weeksDone: string[]): string {
    return openLateFriday(today, startDay, new Set(weeksDone)) ?? fridayOnOrAfter(today);
}

// days after its Friday a check-in came in; 0 means on time
export function daysLate(checkIn: { weekOf: string; submittedAt: Date }): number {
    return Math.max(0, daysBetween(checkIn.weekOf, nyDay(checkIn.submittedAt)));
}

type TaskRow = Pick<typeof tasks.$inferSelect, "taskNo" | "title" | "status" | "completedAt">;
type DeliverableRow = Pick<typeof milestoneDeliverables.$inferSelect, "id" | "title" | "completedAt">;

// everything finished after the previous check-in was sent (since = its
// submittedAt; null for a project's first) and up to now. When the PM edits
// this week's check-in, "previous" is the one before it, not itself
export function collectDone(tasks: TaskRow[], deliverables: DeliverableRow[], since: Date | null, now: Date): DoneItem[] {
    const inWindow = (at: Date | null) => !!at && (!since || at > since) && at <= now;

    const items: DoneItem[] = [
        ...deliverables
            .filter((d) => inWindow(d.completedAt))
            .map((d) => ({ kind: "deliverable" as const, id: d.id, title: d.title, completedAt: d.completedAt!.toISOString() })),
        ...tasks
            .filter((t) => t.status === "completed" && inWindow(t.completedAt))
            .map((t) => ({ kind: "task" as const, id: t.taskNo, title: t.title, completedAt: t.completedAt!.toISOString() })),
    ];
    return items.sort((a, b) => a.completedAt.localeCompare(b.completedAt));
}

// ---- on view ----

export type CheckInState =
    | "done" // this week's is in
    | "not_due" // Saturday to Wednesday, nothing owed yet
    | "due_soon" // Thursday
    | "due_today" // Friday
    | "late"; // last Friday's is missing, can still be sent until Monday

export type CheckInDue = {
    state: CheckInState;
    weekOf: string; // the Friday the state is about
    daysLate: number; // 0 unless late
    missed: string[]; // past Fridays with no check-in, too late to send now
};

// where a project stands with check-ins today. startDay is when check-ins
// begin: the first Friday on or after it is the first one due
export function checkInDue(today: string, startDay: string, weeksDone: string[]): CheckInDue {
    const done = new Set(weeksDone);
    const friday = fridayOnOrAfter(today);
    const lateFriday = openLateFriday(today, startDay, done);

    const missed: string[] = [];
    for (let f = fridayOnOrAfter(startDay); f < friday; f = addDays(f, 7)) {
        if (!done.has(f) && f !== lateFriday) missed.push(f);
    }

    if (lateFriday) return { state: "late", weekOf: lateFriday, daysLate: daysBetween(lateFriday, today), missed };

    const state: CheckInState =
        done.has(friday) ? "done"
        : today === friday ? "due_today"
        : daysBetween(today, friday) === 1 ? "due_soon"
        : "not_due";
    return { state, weekOf: friday, daysLate: 0, missed };
}
