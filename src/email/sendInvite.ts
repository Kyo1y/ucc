import "server-only";
import { getCurrentMember } from "@/lib/auth";
import { getMember } from "@/lib/members";
import { sendEmail } from "./send";
import { inviteEmail } from "./templates/invite";

// sends the invite on behalf of whoever is signed in. True when Resend took it.
// Never throws: the member is already saved by the time this runs, so a failed
// email is reported, not raised
export async function sendInvite({ name, email }: { name: string; email: string }): Promise<boolean> {
    try {
        const appUrl = process.env.APP_URL;
        const inviter = await getCurrentMember();
        const inviterProfile = inviter ? await getMember(inviter.id) : undefined;
        if (!appUrl || !inviterProfile) {
            console.error("sendInvite: APP_URL is not set or the inviter wasn't found");
            return false;
        }

        const sent = await sendEmail({
            to: email,
            ...inviteEmail({ name, email, invitedBy: inviterProfile.name, appUrl }),
        });
        return sent.ok;
    } catch (e) {
        console.error("sendInvite failed", e);
        return false;
    }
}
