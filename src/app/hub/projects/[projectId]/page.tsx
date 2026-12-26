import { listAllProjects } from "@/lib/projects"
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
    const [{ projectId }, allProjects] = await Promise.all([params, listAllProjects()])
    const project = allProjects.find((p) => p.id === projectId);
    // closed projects have no page
    if (!project || project.status === "closed") notFound();

    // a completed project shows the same page, read-only
    if (project.status === "ongoing" || project.status === "completed") {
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
