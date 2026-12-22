import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/hub/ui";
import { listActiveClients, listAllClients } from "@/lib/clients";
import { listMembers } from "@/lib/members";
import { listActiveProjects, listAllProjects, listProjectMembers } from "@/lib/projects";
import { listProjectTerms } from "@/lib/terms";
import { getTermName } from "@/db/tools/terms/createTerm";
import { getCurrentMember } from "@/lib/auth";
import { nyDay } from "@/domain/checkIns";
import { EboardTable } from "./eboard-table";
import { MyProjects } from "./my-projects";
import { OtherProjects } from "./other-projects";
import { ProjectsSkeleton } from "./skeleton";
import { plural, summarize } from "./summary";
import { CreateProjectDialog } from "./create-project-dialog";
import { CompletedProjects, type CompletedProject } from "./completed-projects";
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
    const [summaries, completed] = await Promise.all([
        Promise.all(projects.map((p) => summarize(p, today))),
        listCompleted(member.id),
    ]);

    if (isEboard) {
        return (
            <PageContainer>
                <PageHeader title="Projects" action={<CreateProjectDialog clients={clients} />} />
                <EboardTable summaries={summaries} clients={clients} members={members} today={today} />
                <CompletedProjects projects={completed} />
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
            <CompletedProjects projects={completed} />
        </PageContainer>
    );
}

// finished projects for the folded list, the most recent term first
async function listCompleted(memberId: string): Promise<CompletedProject[]> {
    const [all, clients, terms] = await Promise.all([listAllProjects(), listAllClients(), listProjectTerms()]);
    const done = all.filter((p) => p.status === "completed");
    const teams = await Promise.all(done.map((p) => listProjectMembers(p.id)));
    // terms come earliest first, so a later row is a later term
    const lastTerm = new Map(terms.map((t, i) => [t.projectId, { id: t.termId, order: i }]));

    return done
        .map((p, i) => {
            const pm = teams[i].find((m) => m.projectRole === "manager");
            const term = lastTerm.get(p.id);
            return {
                project: {
                    id: p.id,
                    name: p.name,
                    client: clients.find((c) => c.id === p.clientId)?.name ?? "",
                    term: term ? getTermName(term.id) : null,
                    pm: pm ? { id: pm.memberId, name: pm.name } : null,
                    yours: teams[i].some((m) => m.memberId === memberId),
                },
                order: term?.order ?? -1,
            };
        })
        .sort((a, b) => b.order - a.order)
        .map((x) => x.project);
}
