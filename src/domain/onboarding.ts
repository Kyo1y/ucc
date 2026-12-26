import type { members } from "@/db/schema";

// Where someone is in the first sign-in onboarding. The only place that decides it:
// - details: phone, major or class year is still missing
// - intro: their details are in, but they haven't finished or skipped the intro
// - done: onboarded_at is set. Clearing a major later doesn't bring the onboarding back
export type OnboardingStep = "details" | "intro" | "done";

type Fields = Pick<typeof members.$inferSelect, "phone" | "majors" | "classYear" | "onboardedAt">;

export function onboardingStep(m: Fields): OnboardingStep {
    if (m.onboardedAt) return "done";
    if (!m.phone || m.majors.length === 0 || !m.classYear) return "details";
    return "intro";
}
