"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { addMember } from "@/db/tools/members/addMember";
import { sendInvite } from "@/email/sendInvite";

// messages are codes; the form turns them into words
const zInviteMember = z.object({
    name: z.string().trim().min(1, "name_required"),
    email: z.string().trim().toLowerCase().pipe(z.email("email_invalid")),
    role: z.enum(["member", "eboard", "alumni"], "role_invalid"),
});

export type InviteMemberInput = z.input<typeof zInviteMember>;
type FieldErrors = Partial<Record<keyof InviteMemberInput, string[]>>;

export type InviteMemberResult =
    // emailSent false: the member is saved, only the email didn't go out
    | { ok: true; res: { memberId: string; emailSent: boolean } }
    | { ok: false; res: "unauthorized" | "email_taken" | FieldErrors };

export async function inviteMemberAction(input: InviteMemberInput): Promise<InviteMemberResult> {
    if (!(await authorize("member:invite"))) {
        return { ok: false, res: "unauthorized" };
    }

    const parsed = zInviteMember.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { name, email, role } = parsed.data;

    // status defaults to "invited"; the first Google sign-in turns it "active"
    const added = await addMember({ name, email, role });
    if (!added.ok) {
        // addMember's only expected failure
        return { ok: false, res: "email_taken" };
    }
    const memberId: string = added.res.id;

    // listMembers and the People page read from this tag
    updateTag("members");

    // the row comes first: an email must never point at a member who doesn't exist
    const emailSent = await sendInvite({ name, email });

    return { ok: true, res: { memberId, emailSent } };
}
