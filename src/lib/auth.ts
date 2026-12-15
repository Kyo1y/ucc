import { auth } from "@/auth";
import { selectFile } from "@/db/tools/files/selectFile";
import { selectMember } from "@/db/tools/members/selectMember";
import { getMemberProjectIds } from "./projects";
import { getAssignedTasks } from "./tasks";
import { getUserFiles } from "./files";


async function getProjectRole(userId: string, projectId: string) {
    const memberships = await getMemberProjectIds(userId);
    return memberships.find(m => m.projectId === projectId)?.projectRole ?? null;
};

async function isInTask(userId: string, projectId: string, taskNo: string) {
    const tasks = await getAssignedTasks(userId);
    return (tasks.some(t => t.taskNo === taskNo && t.projectId === projectId));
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
    "project:wide-upload": async (userId: string, projectId: string) => {
        const role = await getProjectRole(userId, projectId);
        return role !== null;
    },
    "project:task-upload": isManagerOrTaskAssignee,
    "project:add-analyst": isProjectManager,
    "project:remove-analyst": isProjectManager,
    "project:sow": isProjectManager,
    "project:deliverable-status": isProjectManager,
    "project:assign-task": isProjectManager,
    "project:create-task": isProjectManager,
    "project:update-task": isManagerOrTaskAssignee,
    "project:unassign-task": isProjectManager,
    "project:update": isProjectManager,
    "project:bind-term": isProjectManager,
    "member:update": async(userId: string, targetId: string) => {
        return userId === targetId;
    },
    "file:trash": isManagerOrUploader,
    "file:update-name": isManagerOrUploader,
    "file:move": isFileProjectManager,
} satisfies Record<string, (userId: string, ...args: string[]) => Promise<boolean>>;

export const ACTIONS = Object.keys(policies) as Action[];

type Action = keyof typeof policies;
type Policy = (userId: string, ...args: string[]) => Promise<boolean>;
// a policy's arguments without the first one (userId), which authorize fills in
type PolicyArgs<A extends Action> = Parameters<(typeof policies)[A]> extends [string, ...infer Rest extends string[]] ? Rest : never;


export async function authorize<A extends Action>(
    action: A,
    ...args: PolicyArgs<A>
): Promise<boolean> {
    const session = await auth();
    if (!session) {
        return false;
    };
    const user = await selectMember({ id: session.user.memberId });
    if (!user.ok) {
        return false;
    };
    if (user.res.status !== "active") {
        return false;
    };
    if (user.res.role === "eboard") {
        return true;
    };
    const policy: Policy = policies[action];
    if (!policy) {
        return false;
    };

    return policy(user.res.id, ...args);
};

