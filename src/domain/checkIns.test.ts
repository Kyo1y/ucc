import { describe, expect, test } from "vitest";
import { checkInDue, weekOfForSubmit } from "./checkIns";

const start = "2026-12-14";
const friday = "2026-12-18";

describe("weekly check-ins", () => {
    test.each([friday, "2026-12-19", "2026-12-20"])("a submitted check-in stays done on %s", (today) => {
        expect(weekOfForSubmit(today, start, [friday])).toBe(friday);
        expect(checkInDue(today, start, [friday])).toEqual({ state: "done", weekOf: friday, daysLate: 0, missed: [] });
    });

    test("Monday opens the next week after a submitted check-in", () => {
        expect(checkInDue("2026-12-21", start, [friday])).toEqual({ state: "not_due", weekOf: "2026-12-25", daysLate: 0, missed: [] });
    });

    test.each(["2026-12-19", "2026-12-20", "2026-12-21"])("an unsent check-in can still be sent late on %s", (today) => {
        expect(weekOfForSubmit(today, start, [])).toBe(friday);
        expect(checkInDue(today, start, [])).toMatchObject({ state: "late", weekOf: friday, missed: [] });
    });

    test("a missing check-in becomes missed on Tuesday", () => {
        expect(checkInDue("2026-12-22", start, [])).toEqual({ state: "not_due", weekOf: "2026-12-25", daysLate: 0, missed: [friday] });
    });

    test("a project started over the weekend has its first check-in the following Friday", () => {
        expect(checkInDue("2026-12-20", "2026-12-19", [])).toEqual({ state: "not_due", weekOf: "2026-12-25", daysLate: 0, missed: [] });
    });
});
