// plain-text words of the invite. No React here, so the browser can import it too:
// the e-board's "send it from your email" fallback builds its draft from this

export const INVITE_SUBJECT = "You're invited to the UCC Hub";

// "Ada Lovelace" -> "Ada"
export function firstName(name: string) {
    return name.trim().split(/\s+/)[0];
}

type InviteTextInput = {
    name: string;
    email: string;
    // the e-board member sending it from their own account
    invitedBy: string;
    appUrl: string;
};

// the draft an e-board member sends by hand when the automated invite didn't go out
export function inviteFallbackText({ name, email, invitedBy, appUrl }: InviteTextInput) {
    return [
        `Hi ${firstName(name)},`,
        `${invitedBy} added you to the UCC Hub, the member workspace of Union Consulting Collaborative. Your projects, tasks and check-ins all live there.`,
        `Sign in with the Google account for ${email}:\n${appUrl}/login`,
        `(Our automated invite didn't go through, so ${firstName(invitedBy)} is sending this one personally.)`,
        `${invitedBy}\nUnion Consulting Collaborative`,
    ].join("\n\n");
}
