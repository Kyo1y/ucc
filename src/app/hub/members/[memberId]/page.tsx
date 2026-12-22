import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageContainer } from "@/components/hub/ui";
import { getCurrentMember } from "@/lib/auth";
import { getMember } from "@/lib/members";
import { getProfile } from "@/lib/profile";
import { classYearOptions } from "@/domain/classYear";
import { nyDay } from "@/domain/checkIns";
import { Profile, type Viewer } from "./profile";
import { ProfileSkeleton } from "./skeleton";

type Props = { params: Promise<{ memberId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const member = await getMember((await params).memberId);
    return { title: member?.name ?? "Profile" };
}

export default function MemberPage({ params }: Props) {
    return (
        <Suspense fallback={<ProfileSkeleton />}>
            <MemberContent params={params} />
        </Suspense>
    );
}

async function MemberContent({ params }: Props) {
    // first: it marks the rest as request-time, and getProfile reads today's date
    const viewer = await getCurrentMember();
    if (!viewer) redirect("/login");

    const { memberId } = await params;
    const profile = await getProfile(memberId);
    if (!profile.ok) notFound();

    const { member } = profile.res;
    // signs the fallback invite draft the e-board can send by hand
    const viewerName = (await getMember(viewer.id))?.name ?? "";
    const as: Viewer = viewer.id === member.id ? "self" : viewer.role === "eboard" ? "eboard" : "member";
    // a past year (an alumnus, say) stays pickable for whoever already has it
    const years = classYearOptions(new Date());
    if (member.classYear && !years.includes(member.classYear)) years.unshift(member.classYear);

    return (
        <PageContainer>
            <Profile profile={profile.res} joined={nyDay(member.createdAt)} viewer={as} viewerName={viewerName} classYears={years} />
        </PageContainer>
    );
}
