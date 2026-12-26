import type { listProjectTasks } from "@/lib/tasks";
import type { listProjectDeliverables, listProjectMilestones } from "@/lib/sow";
import type { listProjectMembers } from "@/lib/projects";
import type { listProjectFiles } from "@/lib/files";
import type { listProjectCheckIns } from "@/lib/checkIns";
import type { listActiveClients } from "@/lib/clients";

export type Task = Pick<Awaited<ReturnType<typeof listProjectTasks>>[number], "title" | "status" | "milestoneId" | "deliverableId" | "completedAt"> & {
    id: string;
    description: string;
    deadline: string | null;
    assignees: string[];
};
export type TaskStatus = Task["status"];

export type Milestone = Awaited<ReturnType<typeof listProjectMilestones>>[number];
export type Deliverable = Pick<Awaited<ReturnType<typeof listProjectDeliverables>>[number], "id" | "milestoneId" | "title" | "description" | "completedAt"> & {
    start: string;
    end: string;
};
export type TeamMember = Awaited<ReturnType<typeof listProjectMembers>>[number];
export type FileKind = "pdf" | "doc" | "sheet" | "slides" | "file" | "link";
export type ProjectFile = Pick<Awaited<ReturnType<typeof listProjectFiles>>[number], "id" | "scope" | "name" | "url" | "milestoneId" | "deliverableId" | "uploadedBy" | "createdAt"> & {
    kind: FileKind;
    taskId: string | null;
};
export type CheckIn = Awaited<ReturnType<typeof listProjectCheckIns>>[number];
export type CheckInStatus = CheckIn["status"];

// what a link from the projects page asks to open when the page loads:
// ?deliverable=<id>, ?task=<taskNo>, ?tasks=late, ?checkin
export type OpenOnLoad = { deliverable: string | null; task: string | null; lateTasks: boolean; checkIn: boolean };

export type OngoingData = {
    project: { id: string; name: string; description: string | null; signedAt: string; driveFolderId: string | null };
    today: string;
    now: Date;
    client: Awaited<ReturnType<typeof listActiveClients>>[number] | undefined;
    team: TeamMember[];
    people: { id: string; name: string }[];
    // id is null for the advisor, who isn't a member
    oversight: { label: string; id: string | null; name: string }[];
    meetings: { label: string; next: string; time: string; when: string; length: string }[];
    milestones: Milestone[];
    deliverables: Deliverable[];
    tasks: Task[];
    files: ProjectFile[];
    checkIns: CheckIn[];
    memberId: string;
    // a finished project: nothing on it can be changed, by anyone
    completed: boolean;
    canManage: boolean;
    canUpload: boolean;
    canViewPdf: boolean;
    openOnLoad?: OpenOnLoad;
};
