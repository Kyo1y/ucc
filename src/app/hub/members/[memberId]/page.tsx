import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackToPeople } from "@/components/hub/back-to-people";
import { PageContainer } from "@/components/hub/ui";
import { requireMember } from "@/lib/auth";
import { getMember } from "@/lib/members";
import { getProfile } from "@/lib/profile";
import { nyDay } from "@/domain/checkIns";
import { Profile, type Viewer } from "./profile";
import { ProfileSkeleton } from "./skeleton";

type Props = {
    params: Promise<{ memberId: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const member = await getMember((await params).memberId);
    return { title: member?.name ?? "Profile" };
}

export default function MemberPage({ params, searchParams }: Props) {
    return (
        <Suspense fallback={<ProfileSkeleton />}>
            <MemberContent params={params} searchParams={searchParams} />
        </Suspense>
    );
}

async function MemberContent({ params, searchParams }: Props) {
    // first: it marks the rest as request-time, and getProfile reads today's date
    const viewer = await requireMember();

    const [{ memberId }, { from }] = await Promise.all([params, searchParams]);
    const profile = await getProfile(memberId);
    if (!profile.ok) notFound();

    const { member } = profile.res;
    // signs the fallback invite draft the e-board can send by hand
    const viewerName = (await getMember(viewer.id))?.name ?? "";
    const as: Viewer = viewer.id === member.id ? "self" : viewer.role === "eboard" ? "eboard" : "member";

    return (
        <PageContainer>
            {from === "people" && <BackToPeople />}
            <Profile profile={profile.res} joined={nyDay(member.createdAt)} viewer={as} viewerName={viewerName} />
        </PageContainer>
    );
}
