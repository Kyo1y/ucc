import type { ClassYearError } from "./classYear";
import type { PhoneError } from "./phone";

// The codes from src/lib/profileFields.ts, in words. Kept apart from the rules so the
// forms don't load zod in the browser

type MajorError = "major_missing" | "major_not_listed" | "too_many_majors" | "major_repeated" | "undeclared_not_alone";

const FIELD_ERRORS: Record<PhoneError | ClassYearError | MajorError | "name_required", string> = {
    name_required: "Add your name",
    phone_missing: "Add a phone number",
    phone_invalid: "Enter a 10-digit US number, like (518) 555-0100",
    major_missing: "Pick your major, or Undeclared",
    major_not_listed: "Pick your majors from the list",
    too_many_majors: "Pick at most two majors",
    major_repeated: "Pick two different majors",
    undeclared_not_alone: "Undeclared can't be paired with a major",
    class_year_missing: "Add your class year",
    class_year_invalid: "Enter a 4-digit year, like 2028",
};

// the first code of a field, in words
export function fieldError(codes?: string[]): string | undefined {
    const code = codes?.[0];
    return code && (FIELD_ERRORS[code as keyof typeof FIELD_ERRORS] ?? code);
}
