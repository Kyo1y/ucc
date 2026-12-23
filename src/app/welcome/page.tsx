import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentMember } from "@/lib/auth";
import { getMember } from "@/lib/members";
import { fmtPhone } from "@/domain/phone";
import { Onboarding } from "./onboarding";

export const metadata: Metadata = { title: "Welcome", robots: { index: false } };

// the first sign-in onboarding. Hub pages send people here (requireMember in lib/auth.ts)
// until onboarded_at is set
export default function WelcomePage() {
    return (
        <Suspense fallback={<WelcomeSkeleton />}>
            <WelcomeContent />
        </Suspense>
    );
}

async function WelcomeContent() {
    // not requireMember: that one redirects here
    const viewer = await getCurrentMember();
    if (!viewer) redirect("/login");
    if (viewer.onboarding === "done") redirect("/hub");

    const member = await getMember(viewer.id);
    if (!member) notFound();

    return (
        <Onboarding
            role={viewer.role}
            // details already in (they left after step 1, say): pick up at the intro
            start={viewer.onboarding === "details" ? 0 : 1}
            email={member.email}
            initial={{
                // what the e-board typed in the invite
                name: member.name,
                majors: [member.majors[0] ?? null, member.majors[1] ?? null],
                classYear: member.classYear ? String(member.classYear) : "",
                phone: member.phone ? fmtPhone(member.phone) : "",
            }}
        />
    );
}

// just the garnet panel, so the page doesn't flash white
function WelcomeSkeleton() {
    return (
        <div className="grid min-h-dvh flex-1 grid-cols-1 lg:grid-cols-[1fr_1.2fr]">
            <div className="min-h-72 bg-[linear-gradient(160deg,#7d1b32_0%,#5a1223_100%)]" />
        </div>
    );
}
