import { notFound } from "next/navigation";
import { authorize } from "@/lib/auth";
import { listActiveClients } from "@/lib/clients";
import { listMembers } from "@/lib/members";
import { listProjectFiles } from "@/lib/files";
import { listProjectMembers } from "@/lib/projects";
import { getProjectSow, listProjectDeliverables, listProjectMilestones } from "@/lib/sow";
import { SowEditor } from "./sow-editor";

type Props = { projectId: string; projectName: string; clientId: string };

// loads everything the SOW shows; the editor is read-only for anyone who can't edit
export async function Sow({ projectId, projectName, clientId }: Props) {
    const [canEdit, isEboard, sow, milestones, deliverables, clients, team, members, files] = await Promise.all([
        authorize("project:sow", projectId),
        authorize("project:create"),
        getProjectSow(projectId),
        listProjectMilestones(projectId),
        listProjectDeliverables(projectId),
        listActiveClients(),
        listProjectMembers(projectId),
        listMembers(),
        listProjectFiles(projectId),
    ]);
    // every project gets a SOW when it's created
    if (!sow) notFound();

    return (
        <SowEditor
            projectName={projectName}
            // once ready, the SOW is frozen for everyone
            canEdit={canEdit && sow.status === "draft"}
            isEboard={isEboard}
            // the PM or e-board uploads the signed copy, after the SOW is frozen
            canSign={canEdit}
            sow={sow}
            milestones={milestones}
            deliverables={deliverables}
            // undefined if the client was archived
            client={clients.find((c) => c.id === clientId)}
            team={team}
            members={members}
            // undefined until the signed copy is uploaded
            signedFile={files.find((f) => f.id === sow.signedFileId)}
        />
    );
}
