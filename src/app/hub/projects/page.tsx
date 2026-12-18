import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/hub/ui";
import { listActiveClients } from "@/lib/clients";
import { listActiveProjects } from "@/lib/projects";
import { ActiveProjects } from "./active-projects";
import { CreateProjectDialog } from "./create-project-dialog";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
    const [clients, projects] = await Promise.all([listActiveClients(), listActiveProjects()]);

    return (
        <PageContainer>
            <PageHeader
                title="Projects"
                subtitle="Every open and ongoing project."
                action={<CreateProjectDialog clients={clients} />}
            />
            <ActiveProjects projects={projects} clients={clients} />
        </PageContainer>
    );
}
