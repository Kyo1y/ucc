import { describe, expect, test } from "vitest";
import { parseClassYear } from "./classYear";

describe("parseClassYear", () => {
    test.each([["2028", 2028], ["1998", 1998], [" 2030 ", 2030]])("accepts %j", (raw, year) => {
        expect(parseClassYear(raw)).toEqual({ ok: true, res: year });
    });

    test.each(["", "  "])("calls %j missing", (raw) => {
        expect(parseClassYear(raw)).toEqual({ ok: false, res: "class_year_missing" });
    });

    test.each(["28", "202", "20280", "0000", "'28", "2o28", "20.8", "-202"])("rejects %j", (raw) => {
        expect(parseClassYear(raw)).toEqual({ ok: false, res: "class_year_invalid" });
    });
});
