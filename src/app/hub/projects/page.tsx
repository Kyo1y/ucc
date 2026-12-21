import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/hub/ui";
import { listActiveClients } from "@/lib/clients";
import { listMembers } from "@/lib/members";
import { listActiveProjects } from "@/lib/projects";
import { getCurrentMember } from "@/lib/auth";
import { nyDay } from "@/domain/checkIns";
import { EboardTable } from "./eboard-table";
import { MyProjects } from "./my-projects";
import { OtherProjects } from "./other-projects";
import { ProjectsSkeleton } from "./skeleton";
import { plural, summarize } from "./summary";
import { CreateProjectDialog } from "./create-project-dialog";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
    return (
        <Suspense fallback={<ProjectsSkeleton />}>
            <ProjectsContent />
        </Suspense>
    );
}

async function ProjectsContent() {
    const member = await getCurrentMember();
    if (!member) redirect("/login");

    const isEboard = member.role === "eboard";
    const today = nyDay(new Date());
    const [clients, projects, members] = await Promise.all([
        listActiveClients(),
        listActiveProjects(),
        listMembers(),
    ]);
    const summaries = await Promise.all(projects.map((p) => summarize(p, today)));

    if (isEboard) {
        return (
            <PageContainer>
                <PageHeader title="Projects" action={<CreateProjectDialog clients={clients} />} />
                <EboardTable summaries={summaries} clients={clients} members={members} today={today} />
            </PageContainer>
        );
    }

    // the projects you're on, ongoing first; your open tasks across them
    const mine = summaries
        .filter((s) => s.team.some((t) => t.memberId === member.id))
        .sort((a, b) => (a.status === "ongoing" ? 0 : 1) - (b.status === "ongoing" ? 0 : 1));
    const tasks = mine.flatMap((s) => s.status === "ongoing" ? s.tasks.filter((t) => t.assignees.includes(member.id)) : []);
    const late = tasks.filter((t) => t.late).length;
    const others = summaries.filter((s) => !mine.includes(s));

    return (
        <PageContainer>
            <PageHeader title="Projects" subtitle={tasks.length ? `You have ${plural(tasks.length, "task")}, ${late} late.` : "You have no tasks right now."} />
            <MyProjects mine={mine} memberId={member.id} clients={clients} today={today} />
            {others.length > 0 && <OtherProjects projects={others} clients={clients} />}
        </PageContainer>
    );
}
