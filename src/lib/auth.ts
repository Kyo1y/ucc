import { auth } from "@/auth";
import { selectFile } from "@/db/tools/files/selectFile";
import { selectMember } from "@/db/tools/members/selectMember";
import { getMemberProjectIds } from "./projects";
import { getAssignedTasks } from "./taskAssignments";
import { getUserFiles } from "./files";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";
import { onboardingStep, type OnboardingStep } from "@/domain/onboarding";
import type { members } from "@/db/schema";

type CurrentMember = Pick<typeof members.$inferSelect, "id" | "role"> & { onboarding: OnboardingStep };

// Request-scoped lookup shared by Server Components and authorize.
export const getCurrentMember = cache(async (): Promise<CurrentMember | null> => {
    await io();
    const memberId = (await auth())?.user.memberId;
    if (!memberId) return null;

    const member = await selectMember({ id: memberId });
    if (!member.ok || member.res.status !== "active") return null;

    return { id: member.res.id, role: member.res.role, onboarding: onboardingStep(member.res) };
});

// what every hub page starts with: the signed-in member, or a redirect to sign in or
// to finish onboarding
export async function requireMember(): Promise<CurrentMember> {
    const member = await getCurrentMember();
    if (!member) redirect("/login");
    if (member.onboarding !== "done") redirect("/welcome");
    return member;
}

async function getProjectRole(userId: string, projectId: string) {
    const memberships = await getMemberProjectIds(userId);
    return memberships.find(m => m.projectId === projectId)?.projectRole ?? null;
};

async function isInTask(userId: string, projectId: string, taskNo: string) {
    const tasks = await getAssignedTasks(userId);
    return (tasks.some(t => t.taskNo === taskNo && t.projectId === projectId));
};


// on the project in any role
async function isProjectMember(userId: string, projectId: string) {
    const role = await getProjectRole(userId, projectId);
    return role !== null;
};

async function isProjectManager(userId: string, projectId: string) {
    const role = await getProjectRole(userId, projectId);
    return role === "manager";
};

async function isManagerOrTaskAssignee(userId: string, projectId: string, taskId: string) {
    const pm = await isProjectManager(userId, projectId);
    return pm || await isInTask(userId, projectId, taskId);
};

async function isManagerOrUploader(userId: string, fileId: string) {
    const userFiles = await getUserFiles(userId);
    const uploader = userFiles.find(f => f.id === fileId) ?? null;
    if (uploader) {
        return true;
    }

    const file = await selectFile({ id: fileId });
    if (!file.ok) {
        return false;
    };
    // org/eboard files have no project
    if (!file.res.projectId) {
        return false;
    };

    return await isProjectManager(userId, file.res.projectId);
};

async function isFileProjectManager(userId: string, fileId: string) {
    const files = await getUserFiles(userId);
    const projectId = files.find(f => f.id === fileId)?.projectId ?? null;
    if (projectId) {
        return await isProjectManager(userId, projectId);
    };
    const file = await selectFile({ id: fileId });
    if (!file.ok) {
        return false;
    };
    // org/eboard files have no project
    if (!file.res.projectId) {
        return false;
    };
    return await isProjectManager(userId, file.res.projectId);
};

const policies = {
    "project:wide-upload": isProjectMember,
    "project:task-upload": isManagerOrTaskAssignee,
    "project:add-analyst": isProjectManager,
    "project:remove-analyst": isProjectManager,
    "project:sow": isProjectManager,
    "project:deliverable-status": isProjectManager,
    "project:assign-task": isProjectManager,
    "project:create-task": isProjectManager,
    "project:update-task": isManagerOrTaskAssignee,
    "project:delete-task": isProjectManager,
    "project:unassign-task": isProjectManager,
    "project:update": isProjectManager,
    "project:bind-term": isProjectManager,
    "project:check-in": isProjectManager,
    "member:update": async(userId: string, targetId: string) => {
        return userId === targetId;
    },
    "file:trash": isManagerOrUploader,
    "file:update-name": isManagerOrUploader,
    "file:move": isFileProjectManager,
} satisfies Record<string, (userId: string, ...args: string[]) => Promise<boolean>>;

// actions only e-board may take: authorize lets e-board through before any policy runs,
// so these have no policy and everyone else is denied
export const EBOARD_ONLY = [
    "project:create",
    "project:add-manager",
    "project:remove-manager",
    // any role change makes or unmakes a manager
    "project:update-role",
    "member:invite",
    // change someone's role, disable or enable them, remove an invite
    "member:manage",
] as const;

export const ACTIONS = Object.keys(policies) as PolicyAction[];

type PolicyAction = keyof typeof policies;
type EboardAction = (typeof EBOARD_ONLY)[number];
type Action = PolicyAction | EboardAction;
type Policy = (userId: string, ...args: string[]) => Promise<boolean>;
// a policy's arguments without the first one (userId), which authorize fills in; e-board-only actions take none
type PolicyArgs<A extends Action> = [A] extends [PolicyAction]
    ? Parameters<(typeof policies)[A]> extends [string, ...infer Rest extends string[]] ? Rest : never
    : [];

function isEboardOnly(action: Action): action is EboardAction {
    return (EBOARD_ONLY as readonly string[]).includes(action);
};


export async function authorize<A extends Action>(
    action: A,
    ...args: PolicyArgs<A>
): Promise<boolean> {
    const user = await getCurrentMember();
    const policy: Policy = policies[action as PolicyAction];

    if (!user) {
        return false;
    };
    if (action === "member:update") {
        return policy(user.id, ...args);
    }
    if (user.role === "eboard") {
        return true;
    };
    if (isEboardOnly(action)) {
        return false;
    };
    if (!policy) {
        return false;
    };

    return policy(user.id, ...args);
};

