import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/hub/ui";
import { listActiveClients } from "@/lib/clients";
import { getMemberProjectIds, listActiveProjects } from "@/lib/projects";
import { getCurrentMember } from "@/lib/auth";
import { ActiveProjects } from "./active-projects";
import { CreateProjectDialog } from "./create-project-dialog";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
    return (
        <Suspense>
            <ProjectsContent />
        </Suspense>
    );
}

async function ProjectsContent() {
    const member = await getCurrentMember();
    if (!member) redirect("/login");

    const isEboard = member.role === "eboard";
    const [clients, projects, memberships] = await Promise.all([
        listActiveClients(),
        listActiveProjects(),
        isEboard ? [] : getMemberProjectIds(member.id),
    ]);

    return (
        <PageContainer>
            <PageHeader
                title="Projects"
                subtitle="Every open and ongoing project."
                action={isEboard && <CreateProjectDialog clients={clients} />}
            />
            <ActiveProjects projects={projects} clients={clients} memberships={memberships} isEboard={isEboard} />
        </PageContainer>
    );
}
