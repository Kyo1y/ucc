"use client";

import { createContext, use } from "react";
import type { listActiveClients } from "@/lib/clients";
import type { listMembers } from "@/lib/members";
import type { listProjectMembers } from "@/lib/projects";
import type { listProjectFiles } from "@/lib/files";
import type { getProjectSow, listProjectDeliverables, listProjectMilestones } from "@/lib/sow";
import { sowChecks, type Check } from "./checks";

export type SowRecord = NonNullable<Awaited<ReturnType<typeof getProjectSow>>>;
export type Milestone = Awaited<ReturnType<typeof listProjectMilestones>>[number];
export type Deliverable = Awaited<ReturnType<typeof listProjectDeliverables>>[number];
export type TeamMember = Awaited<ReturnType<typeof listProjectMembers>>[number];
export type Member = Awaited<ReturnType<typeof listMembers>>[number];
export type Client = Awaited<ReturnType<typeof listActiveClients>>[number];
export type SignedFile = Awaited<ReturnType<typeof listProjectFiles>>[number];

// what the server loads for the SOW page (see sow.tsx)
export type SowData = {
    projectName: string;
    started?: boolean;
    sow: SowRecord;
    milestones: Milestone[];
    deliverables: Deliverable[];
    client: Client | undefined; // undefined if the client was archived
    team: TeamMember[];
    members: Member[];
    signedFile: SignedFile | undefined; // undefined until the signed copy is uploaded
    // the PM or e-board, while the SOW is a draft
    canEdit: boolean;
    // e-board adds and removes PMs and changes roles
    isEboard: boolean;
    // the PM or e-board uploads the signed copy and starts the project
    canSign: boolean;
};

type Sow = SowData & {
    projectId: string;
    // marked ready: frozen for signing
    ready: boolean;
    // what's still missing before Mark ready, always in step with the data
    checks: Check[];
};

const SowContext = createContext<Sow | null>(null);

// every block of the editor reads the server's data from here, so nothing
// has to pass projectId and permissions down through each layer
export function SowProvider({ data, children }: { data: SowData; children: React.ReactNode }) {
    const value: Sow = {
        ...data,
        projectId: data.sow.projectId,
        ready: data.sow.status === "ready",
        checks: sowChecks(data),
    };
    return <SowContext value={value}>{children}</SowContext>;
}

export function useSow() {
    const sow = use(SowContext);
    if (!sow) throw new Error("useSow outside <SowProvider>");
    return sow;
}
