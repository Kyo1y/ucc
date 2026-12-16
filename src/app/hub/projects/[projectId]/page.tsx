import { listActiveProjects } from "@/lib/projects"
import { notFound } from "next/navigation";
import { Suspense } from "react";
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
            <h1>ongoing view</h1>
        );
    };
    return (
        <section>
            <Suspense fallback={<div>Loading SOW...</div>}>
                <Sow projectId={projectId} clientId={project.clientId} />
            </Suspense>
        </section>
    )
}
