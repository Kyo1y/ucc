import { Suspense } from "react";
import { PageContainer, PageHeader } from "@/components/hub/ui";
import { WelcomeCoverReady } from "@/components/welcome-cover";
import { requireMember } from "@/lib/auth";
import { getMember, listMembers } from "@/lib/members";
import { listActiveProjects } from "@/lib/projects";
import { latestStartedTerm } from "@/lib/terms";
import { TIMEZONE } from "@/lib/meetingSchedule";
import { getTermName } from "@/db/tools/terms/createTerm";
import { nyDay } from "@/domain/checkIns";
import { plural, summarize } from "./projects/summary";
import { EboardHome } from "./_home/eboard-home";
import { MemberHome, myTasks } from "./_home/member-home";
import { HomeSkeleton } from "./_home/skeleton";

const WEEK = 7 * 24 * 60 * 60 * 1000;

export default function HubPage() {
    return (
        <Suspense fallback={<HomeSkeleton />}>
            <HomeContent />
            <WelcomeCoverReady />
        </Suspense>
    );
}

async function HomeContent() {
    // first: it marks the rest as request-time, so new Date() below is allowed
    const viewer = await requireMember();

    const now = new Date();
    const today = nyDay(now);
    const [me, projects] = await Promise.all([getMember(viewer.id), listActiveProjects()]);
    // the same per-project facts the projects page works out, from the same cached loaders
    const summaries = await Promise.all(projects.map((p) => summarize(p, today)));
    const title = `${greeting(now)}, ${me?.name.split(" ")[0] ?? "there"}`;

    // the e-board gets only their view, whatever else they're on
    if (viewer.role === "eboard") {
        const invited = (await listMembers()).filter((m) => m.status === "invited").length;
        return (
            <PageContainer>
                <PageHeader title={title} subtitle={dateLine(now)} />
                <EboardHome summaries={summaries} viewerId={viewer.id} invited={invited} today={today} />
            </PageContainer>
        );
    }

    const mine = summaries.filter((s) => s.team.some((t) => t.memberId === viewer.id));
    const tasks = myTasks(mine, viewer.id);
    const late = tasks.filter((t) => t.late).length;
    const taskLine = tasks.length ? `${plural(tasks.length, "task")}${late ? `, ${late} late` : ""}` : "No tasks";

    return (
        <PageContainer>
            <PageHeader title={title} subtitle={`${dateLine(now)} · ${taskLine}`} />
            <MemberHome mine={mine} tasks={tasks} viewerId={viewer.id} today={today} />
        </PageContainer>
    );
}

// by the hour in New York, where the club is
function greeting(now: Date) {
    const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: TIMEZONE }).format(now));
    return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

// "Monday, December 21 · Fall 2026, week 15"; between terms, just the date
function dateLine(now: Date) {
    const date = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: TIMEZONE });
    const term = latestStartedTerm(now);
    if (now > term.endsOn) return date;
    const week = Math.floor((now.getTime() - term.startsOn.getTime()) / WEEK) + 1;
    return `${date} · ${getTermName(term.id)}, week ${week}`;
}
