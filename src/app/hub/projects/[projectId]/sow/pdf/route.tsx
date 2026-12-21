import { renderToBuffer } from "@react-pdf/renderer";
import { authorize } from "@/lib/auth";
import { listActiveClients } from "@/lib/clients";
import { listMembers } from "@/lib/members";
import { listActiveProjects, listProjectMembers } from "@/lib/projects";
import { getProjectSow, listProjectDeliverables, listProjectMilestones } from "@/lib/sow";
import { toSowDocument } from "./sowDocument";
import { SowPdf } from "./sowPdf";

type DocumentError = Extract<ReturnType<typeof toSowDocument>, { ok: false }>["res"];

// shown as plain text in the tab when the PDF can't be made
const ERRORS: Record<DocumentError, string> = {
    sow_not_ready: "The SOW isn't marked ready yet.",
    client_not_found: "The project's client was archived.",
    missing_project_manager: "The project has no project manager.",
    missing_exec_manager: "The SOW's executive manager was removed or disabled.",
    missing_director_ga: "The SOW's G/A director was removed or disabled.",
    missing_exec_director: "The SOW's executive director was removed or disabled.",
};

// GET /hub/projects/:projectId/sow/pdf → the ready SOW as a PDF, shown in the tab.
// The proxy sends anyone signed out to /login; this checks the project
export async function GET(_req: Request, ctx: RouteContext<"/hub/projects/[projectId]/sow/pdf">) {
    const { projectId } = await ctx.params;

    // the project's team and e-board; it holds the client's contact details
    if (!(await authorize("project:view", projectId)))
        return new Response("You don't have access to this project.", { status: 403 });

    // the same loaders the SOW page uses, so the PDF shows what the page shows
    const [projects, sow, milestones, deliverables, clients, team, members] = await Promise.all([
        listActiveProjects(),
        getProjectSow(projectId),
        listProjectMilestones(projectId),
        listProjectDeliverables(projectId),
        listActiveClients(),
        listProjectMembers(projectId),
        listMembers(),
    ]);
    const project = projects.find((p) => p.id === projectId);
    if (!project || !sow)
        return new Response("Project not found.", { status: 404 });

    const doc = toSowDocument({
        sow,
        milestones,
        deliverables,
        client: clients.find((c) => c.id === project.clientId),
        team,
        members,
    });
    // 409 Conflict: the project exists, but its SOW isn't in a state to print
    if (!doc.ok)
        return new Response(ERRORS[doc.res], { status: 409 });

    const pdf = await renderToBuffer(<SowPdf doc={doc.res} />);
    // filename* allows any characters in the project name, encoded
    const filename = encodeURIComponent(`SOW - ${project.name}.pdf`);
    return new Response(new Uint8Array(pdf), {
        headers: {
            "Content-Type": "application/pdf",
            // inline: the browser shows it in the tab; its download button uses the filename
            "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
        },
    });
}
