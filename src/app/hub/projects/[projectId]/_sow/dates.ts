import { WEEKDAYS, type Schedule, type Weekday } from "@/lib/meetingSchedule";

// Days are "YYYY-MM-DD" strings here. Deliverable dates are stored as
// midnight UTC, so every conversion goes through UTC and a day never shifts
// with the browser's time zone

const DAY_MS = 24 * 60 * 60 * 1000;

// a stored date → its day, and back
export const dayOf = (date: Date) => date.toISOString().slice(0, 10);
export const toDate = (day: string) => new Date(`${day}T00:00:00Z`);

// day numbers, for arithmetic on the timeline's scale
export const toDays = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
export const fromDays = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => fromDays(toDays(day) + n);
// Monday = 0
export const weekdayIndex = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

// the calendar works in local-midnight Dates
export function localDate(day: string) {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d);
}
export function localDay(date: Date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// ---- formatting ----

const fmt = (day: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });
export const fmtShort = (day: string) => fmt(day, { month: "short", day: "numeric" });
export const fmtLong = (day: string) => fmt(day, { month: "short", day: "numeric", year: "numeric" });
export const fmtWeekday = (day: string) => fmt(day, { weekday: "short", month: "short", day: "numeric" });
export const fmtMonth = (day: string) => fmt(day, { month: "short" });

// "Jan 4" · "Jan 4 – 10" · "Jan 28 – Feb 3"
export function compactRange(start: string, end: string) {
    if (start === end) return fmtShort(start);
    if (start.slice(0, 7) === end.slice(0, 7)) return `${fmtShort(start)} – ${Number(end.slice(8))}`;
    return `${fmtShort(start)} – ${fmtShort(end)}`;
}
// "Dec 7, 2026 – Feb 22, 2027"
export function longRange(start: string, end: string) {
    if (start.slice(0, 4) === end.slice(0, 4)) return `${fmtShort(start)} – ${fmtLong(end)}`;
    return `${fmtLong(start)} – ${fmtLong(end)}`;
}
// inclusive length: "1 day", "5 days", "3 wks"
export function span(start: string, end: string) {
    const days = toDays(end) - toDays(start) + 1;
    if (days < 14) return `${days} ${days === 1 ? "day" : "days"}`;
    return `${Math.round(days / 7)} wks`;
}

// ---- meetings ----

export const DAY_SHORT: Record<Weekday, string> = { MO: "Mon", TU: "Tue", WE: "Wed", TH: "Thu", FR: "Fri", SA: "Sat", SU: "Sun" };
export const DAY_LETTER: Record<Weekday, string> = { MO: "M", TU: "T", WE: "W", TH: "T", FR: "F", SA: "S", SU: "S" };

// "18:30" → "6:30 PM"
export function fmtTime(time: string) {
    const [h, m] = time.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// every 15 minutes, 7 AM to 10 PM: club meetings don't happen at 3 AM
export const TIMES = Array.from({ length: 61 }, (_, i) => {
    const mins = 7 * 60 + i * 15;
    return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
});

// the first picked weekday on or after `from`
export function firstMeeting(days: Weekday[], from: string) {
    for (let i = 0; i < 7; i++) {
        const day = addDays(from, i);
        if (days.includes(WEEKDAYS[weekdayIndex(day)])) return day;
    }
    return null;
}

// the next meeting on or after `from`, honouring every-other-week
export function nextMeeting(s: Schedule, from: string) {
    // weeks count Monday to Sunday, from the first meeting's week
    const firstWeek = toDays(s.firstDate) - weekdayIndex(s.firstDate);
    const begin = Math.max(toDays(s.firstDate), toDays(from));
    for (let n = begin; n < begin + 21; n++) {
        const day = fromDays(n);
        const week = Math.floor((n - firstWeek) / 7);
        if (s.days.includes(WEEKDAYS[weekdayIndex(day)]) && week % s.interval === 0) return day;
    }
    return null;
}

// "Mon & Thu", "Mon, Wed & Fri", "Weekdays"
export function dayList(days: Weekday[]) {
    const sorted = WEEKDAYS.filter((d) => days.includes(d));
    if (sorted.length === 5 && !sorted.includes("SA") && !sorted.includes("SU")) return "Weekdays";
    const names = sorted.map((d) => DAY_SHORT[d]);
    return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} & ${names.at(-1)}`;
}
