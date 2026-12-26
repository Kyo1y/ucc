"use client";

import { MailIcon } from "lucide-react";
import { composeLinks } from "@/email/compose-links";
import { INVITE_SUBJECT, inviteFallbackText } from "@/email/templates/invite-text";

type Props = {
    name: string;
    email: string;
    // the signed-in e-board member, who sends the draft from their own account
    invitedBy: string;
};

// for when the automated invite didn't go out: opens a filled-in draft in the
// e-board member's own email, so all that's left is pressing Send
export function InviteFallback({ name, email, invitedBy }: Props) {
    // only ever shown after a failed send, so this runs in the browser
    const appUrl = typeof window === "undefined" ? "" : window.location.origin;
    const links = composeLinks({
        to: email,
        subject: INVITE_SUBJECT,
        body: inviteFallbackText({ name, email, invitedBy, appUrl }),
    });

    return (
        <div className="flex flex-col items-stretch gap-2.5">
            <a
                href={links.gmail}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-[14px] font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90"
            >
                <MailIcon className="size-4" /> Open the draft in Gmail
            </a>
            <a href={links.mailto} className="text-center text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Use another mail app
            </a>
        </div>
    );
}
