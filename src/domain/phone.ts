// US phone numbers, stored as 10 digits with no formatting.
// The profile form and its server action both run parsePhone: the form for quick
// feedback, the action because anyone can call it directly with any string

// characters a phone number may be written with: digits, spaces, ( ) - . and a leading +
const PHONE_CHARS = /^\+?[\d\s().-]+$/;

// what the phone field drops as it's typed, so letters never make it in
export const PHONE_JUNK = /[^\d\s()+.-]/g;

export type PhoneError = "phone_missing" | "phone_invalid";

// checks the raw string first, so letters or anything else odd fail before a
// single character is stripped; only a string that passes gets cleaned to digits
export function parsePhone(raw: string): { ok: true; res: string } | { ok: false; res: PhoneError } {
    const trimmed = raw.trim();
    if (trimmed === "") return { ok: false, res: "phone_missing" };
    if (!PHONE_CHARS.test(trimmed)) return { ok: false, res: "phone_invalid" };
    const digits = trimmed.replace(/\D/g, "");
    // 10 digits, or 11 with the US country code in front
    if (digits.length === 10) return { ok: true, res: digits };
    if (digits.length === 11 && digits.startsWith("1")) return { ok: true, res: digits.slice(1) };
    return { ok: false, res: "phone_invalid" };
}

// 5185550101 -> (518) 555-0101; anything else (an old row, say) is shown as it is
export function fmtPhone(phone: string) {
    if (!/^\d{10}$/.test(phone)) return phone;
    return `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}`;
}
