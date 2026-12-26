"use server";

import { z } from "zod";
import { authorize } from "@/lib/auth";
import { getMember } from "@/lib/members";
import { sendInvite } from "@/email/sendInvite";

const zResendInvite = z.object({ memberId: z.uuid() });

export type ResendInviteResult =
    | { ok: true; res: { emailSent: true } }
    // email_failed: Resend didn't take it; the e-board can send it from their own email
    | { ok: false; res: "unauthorized" | "member_not_found" | "not_invited" | "email_failed" };

// sends the invite email again to someone who hasn't signed in yet. Nothing is saved
export async function resendInviteAction(input: { memberId: string }): Promise<ResendInviteResult> {
    if (!(await authorize("member:invite"))) {
        return { ok: false, res: "unauthorized" };
    }

    const parsed = zResendInvite.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: "member_not_found" };
    }

    const member = await getMember(parsed.data.memberId);
    if (!member) {
        return { ok: false, res: "member_not_found" };
    }
    // someone who already signed in doesn't need an invite; a disabled one shouldn't get one
    if (member.status !== "invited") {
        return { ok: false, res: "not_invited" };
    }

    const emailSent = await sendInvite({ name: member.name, email: member.email });
    return emailSent ? { ok: true, res: { emailSent } } : { ok: false, res: "email_failed" };
}
