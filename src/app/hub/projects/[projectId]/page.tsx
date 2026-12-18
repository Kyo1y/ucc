import { listActiveProjects } from "@/lib/projects"
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageContainer } from "@/components/hub/ui";
import { SowSkeleton } from "./skeleton";
import { Sow } from "./sow";

export default async function ProjectPage({
  params
}: {
  params: Promise<{ projectId: string }>
}) {
    const [{ projectId }, allProjects] = await Promise.all([params, listActiveProjects()])
    const project = allProjects.find((p) => p.id === projectId);
    if (!project) notFound();

    if (project.status === "ongoing") {
        return (
            <PageContainer>
                <h1>ongoing view</h1>
            </PageContainer>
        );
    };
    // the SOW runs edge to edge; its header (back link, name) is part of the editor
    return (
        <Suspense fallback={<SowSkeleton />}>
            <Sow projectId={projectId} projectName={project.name} clientId={project.clientId} />
        </Suspense>
    )
}
