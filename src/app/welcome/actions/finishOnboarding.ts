"use server";

import { getCurrentMember } from "@/lib/auth";
import { updateMember } from "@/db/tools/members/updateMember";

export type FinishOnboardingResult =
    | { ok: true; res: "done" }
    | { ok: false; res: "unauthorized" | "details_missing" | "member_not_found" };

// "Go to the hub", "Skip intro", and an alumnus's only step once it has saved. Step 1 can't be skipped, so this refuses without it.
// No cache to clear: only getCurrentMember reads onboarded_at, and it isn't cached
export async function finishOnboardingAction(): Promise<FinishOnboardingResult> {
    const member = await getCurrentMember();
    if (!member) return { ok: false, res: "unauthorized" };
    if (member.onboarding === "details") return { ok: false, res: "details_missing" };
    if (member.onboarding === "done") return { ok: true, res: "done" };

    const updated = await updateMember({ id: member.id, onboardedAt: new Date() });
    if (!updated.ok) return { ok: false, res: "member_not_found" };
    return { ok: true, res: "done" };
}
