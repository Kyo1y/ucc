// a recurring SOW meeting, stored as RFC 5545 (iCalendar) lines:
//   DTSTART;TZID=America/New_York:20260112T183000
//   DURATION:PT60M
//   RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE

export const TIMEZONE = "America/New_York";
// RFC 5545 weekday codes, Monday first
export const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export type Schedule = {
    firstDate: string; // YYYY-MM-DD, the first meeting
    time: string; // HH:MM, 24h, in TIMEZONE
    minutes: number; // meeting length
    days: Weekday[]; // repeats on these days, firstDate's weekday included
    interval: 1 | 2; // every week, or every other week
};

// the weekday of a YYYY-MM-DD date
export function weekdayOf(date: string): Weekday {
    // getUTCDay counts from Sunday = 0
    return WEEKDAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
}

export function toIcal(s: Schedule): string {
    // fixed order and no duplicates, so the same schedule is always the same string
    const days = WEEKDAYS.filter((d) => s.days.includes(d));
    return [
        `DTSTART;TZID=${TIMEZONE}:${s.firstDate.replaceAll("-", "")}T${s.time.replace(":", "")}00`,
        `DURATION:PT${s.minutes}M`,
        `RRULE:FREQ=WEEKLY;INTERVAL=${s.interval};BYDAY=${days.join(",")}`,
    ].join("\n");
}

const ICAL = new RegExp(
    `^DTSTART;TZID=${TIMEZONE}:(\\d{4})(\\d{2})(\\d{2})T(\\d{2})(\\d{2})00\\n` +
    `DURATION:PT(\\d+)M\\n` +
    `RRULE:FREQ=WEEKLY;INTERVAL=([12]);BYDAY=([A-Z,]+)$`,
);

// reads back what toIcal wrote; null for "" (not set yet) or anything else
export function fromIcal(ical: string): Schedule | null {
    const m = ICAL.exec(ical);
    if (!m) return null;
    const [, y, mo, d, h, mi, minutes, interval, days] = m;
    return {
        firstDate: `${y}-${mo}-${d}`,
        time: `${h}:${mi}`,
        minutes: Number(minutes),
        days: days.split(",") as Weekday[],
        interval: interval === "2" ? 2 : 1,
    };
}
