import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { listActiveClients } from "@/lib/clients";
import type { listActiveProjects } from "@/lib/projects";

type Props = {
    projects: Awaited<ReturnType<typeof listActiveProjects>>;
    clients: Awaited<ReturnType<typeof listActiveClients>>;
};

export function ActiveProjects({ projects, clients }: Props) {
    return (
        <section aria-label="Active projects" className="mt-6">
            {projects.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active projects yet.</p>
            ) : (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {projects.map((project) => (
                        <li key={project.id}>
                            <Link href={`/hub/projects/${project.id}`} className="block h-full">
                                <Card className="h-full transition-colors hover:bg-muted/50">
                                    <CardHeader className="grid-cols-[1fr_auto]">
                                        <CardTitle>{project.name}</CardTitle>
                                        <Badge variant="secondary">{project.status === "open" ? "Open" : "Ongoing"}</Badge>
                                    </CardHeader>
                                    <CardContent className="space-y-2">
                                        <p className="text-sm text-muted-foreground">{clients.find((c) => c.id === project.clientId)?.name}</p>
                                        {project.description && <p className="text-sm">{project.description}</p>}
                                    </CardContent>
                                </Card>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
