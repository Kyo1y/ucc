import { describe, expect, test } from "vitest";
import { fmtPhone, parsePhone } from "./phone";

describe("parsePhone", () => {
    test.each([
        ["(518) 555-0101", "5185550101"],
        ["518-555-0101", "5185550101"],
        ["518.555.0101", "5185550101"],
        ["5185550101", "5185550101"],
        ["+1 (518) 555-0101", "5185550101"],
        ["1 518 555 0101", "5185550101"],
        ["  518 555 0101  ", "5185550101"],
    ])("accepts %j", (raw, digits) => {
        expect(parsePhone(raw)).toEqual({ ok: true, res: digits });
    });

    test.each(["", "   "])("calls %j missing", (raw) => {
        expect(parsePhone(raw)).toEqual({ ok: false, res: "phone_missing" });
    });

    // each would be 10 good digits if the odd characters were stripped first
    test.each(["518a5550101", "518-555-0101 ext", "(518) 555-O101", "518_555_0101", "518/555/0101", "518+5550101"])(
        "rejects %j before stripping anything",
        (raw) => {
            expect(parsePhone(raw)).toEqual({ ok: false, res: "phone_invalid" });
        },
    );

    test.each(["555-0101", "518555010", "25185550101", "518 555 01012"])("rejects the wrong number of digits in %j", (raw) => {
        expect(parsePhone(raw)).toEqual({ ok: false, res: "phone_invalid" });
    });
});

describe("fmtPhone", () => {
    test("formats 10 digits", () => {
        expect(fmtPhone("5185550101")).toBe("(518) 555-0101");
    });

    test("leaves anything else as it is", () => {
        expect(fmtPhone("555-0101")).toBe("555-0101");
    });
});
