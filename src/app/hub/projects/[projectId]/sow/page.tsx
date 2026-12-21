import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { listActiveProjects } from "@/lib/projects";
import { Sow } from "../sow";
import { SowSkeleton } from "../skeleton";

export default async function ProjectSow({ params }: { params: Promise<{ projectId: string }> }) {
    const { projectId } = await params;
    const project = (await listActiveProjects()).find((p) => p.id === projectId);
    if (!project) notFound();
    if (project.status === "open") redirect(`/hub/projects/${projectId}`);

    return (
        <Suspense fallback={<SowSkeleton />}>
            <Sow projectId={projectId} projectName={project.name} clientId={project.clientId} started />
        </Suspense>
    );
}
