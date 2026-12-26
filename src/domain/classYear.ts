// Class years are typed, not picked, so any year works, alumni's included.
// The forms and their server actions both run parseClassYear

export type ClassYearError = "class_year_missing" | "class_year_invalid";

// a 4-digit number and nothing else
export function parseClassYear(raw: string): { ok: true; res: number } | { ok: false; res: ClassYearError } {
    const trimmed = raw.trim();
    if (trimmed === "") return { ok: false, res: "class_year_missing" };
    if (!/^[1-9]\d{3}$/.test(trimmed)) return { ok: false, res: "class_year_invalid" };
    return { ok: true, res: Number(trimmed) };
}
