import { listActiveClients } from "@/lib/clients";
import { listActiveProjects } from "@/lib/projects";
import { ActiveProjects } from "./active-projects";
import { CreateProjectDialog } from "./create-project-dialog";

export default async function ProjectsPage() {
    const [clients, projects] = await Promise.all([listActiveClients(), listActiveProjects()]);

    return (
        <main className="p-6">
            <div className="flex items-center justify-between">
                <h1 className="text-xl font-semibold">Projects</h1>
                <CreateProjectDialog clients={clients} />
            </div>
            <ActiveProjects projects={projects} clients={clients} />
        </main>
    );
}
