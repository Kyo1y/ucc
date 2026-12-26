import { z } from "zod";
import { parseClassYear } from "@/domain/classYear";
import { parsePhone } from "@/domain/phone";
import { UNION_MAJORS } from "@/lib/majors";

// The rules for a member's own details, shared by Edit profile and the onboarding.
// Messages are codes; fieldError in src/domain/profileErrors.ts turns them into words

// parsePhone looks at the string exactly as it arrived, then hands back the digits
export const zPhone = z.string().transform((raw, ctx) => {
    const phone = parsePhone(raw);
    if (!phone.ok) {
        ctx.addIssue({ code: "custom", message: phone.res });
        return z.NEVER;
    }
    return phone.res;
});

export const zMajors = z.array(z.enum(UNION_MAJORS, "major_not_listed"))
    .max(2, "too_many_majors")
    .refine((m) => new Set(m).size === m.length, "major_repeated")
    .refine((m) => m.length < 2 || !m.includes("Undeclared"), "undeclared_not_alone");

function classYear(raw: string, ctx: z.RefinementCtx) {
    const year = parseClassYear(raw);
    if (!year.ok) {
        ctx.addIssue({ code: "custom", message: year.res });
        return z.NEVER;
    }
    return year.res;
}

export const zClassYear = z.string().transform(classYear);
// Edit profile: an empty field clears the year
export const zOptionalClassYear = z.string().transform((raw, ctx) => (raw.trim() === "" ? null : classYear(raw, ctx)));
