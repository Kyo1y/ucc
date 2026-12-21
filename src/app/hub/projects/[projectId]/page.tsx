import { listActiveProjects } from "@/lib/projects"
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Ongoing } from "./ongoing";
import { OngoingSkeleton, SowSkeleton } from "./skeleton";
import { Sow } from "./sow";

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
    const [{ projectId }, allProjects] = await Promise.all([params, listActiveProjects()])
    const project = allProjects.find((p) => p.id === projectId);
    if (!project) notFound();

    if (project.status === "ongoing") {
        return (
            <Suspense fallback={<OngoingSkeleton />}>
                <Ongoing project={project} searchParams={searchParams} />
            </Suspense>
        );
    };
    // the SOW runs edge to edge; its header (back link, name) is part of the editor
    return (
        <Suspense fallback={<SowSkeleton />}>
            <Sow projectId={projectId} projectName={project.name} clientId={project.clientId} />
        </Suspense>
    )
}
