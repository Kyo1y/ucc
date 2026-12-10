import { auth } from "@/auth";
import { selectFile } from "@/db/tools/files/selectFile";
import { selectMember } from "@/db/tools/members/selectMember";
import { isInProject } from "@/db/tools/projectMembers/isInProject";
import { isInTask } from "@/db/tools/taskMembers/isInTask";


async function isProjectManager(userId: string, projectId: string) {
    const projectAssignment = await isInProject({ memberId: userId, projectId });
    if (!projectAssignment.ok) {
        return false;
    };
    if (projectAssignment.res.projectRole !== "manager") {
        return false;
    };
    return true;
};

async function isManagerOrTaskAssignee(userId: string, projectId: string, taskId: string) {
    const projectAssignment = await isInProject({ memberId: userId, projectId });
    if (!projectAssignment.ok) {
        return false;
    };
    if (projectAssignment.res.projectRole == "manager") {
        return true;
    };
    const taskAssignment = await isInTask({ memberId: userId, projectId, taskNo: taskId });
    if (!taskAssignment.ok) {
        return false;
    };
    return true;
};

async function isManagerOrUploader(userId: string, fileId: string) {
    const file = await selectFile({ id: fileId });
    if (!file.ok) {
        return false;
    };
    // org/eboard files have no project
    if (!file.res.projectId) {
        return false;
    };
    const projectAssignment = await isInProject({ memberId: userId, projectId: file.res.projectId });
    if (!projectAssignment.ok) {
        return false;
    };
    if (projectAssignment.res.projectRole == "manager") {
        return true;
    };
    if (file.res.uploadedBy !== userId) {
        return false;
    };
    return true;
};

async function isFileProjectManager(userId: string, fileId: string) {
    const file = await selectFile({ id: fileId });
    if (!file.ok) {
        return false;
    };
    // org/eboard files have no project
    if (!file.res.projectId) {
        return false;
    };
    return isProjectManager(userId, file.res.projectId);
};

const policies = {
    "project:wide-upload": async (userId: string, projectId: string) => {
        const assignment = await isInProject({ memberId: userId, projectId });
        if (!assignment.ok) {
            return false;
        };
        return true;
    },
    "project:task-upload": isManagerOrTaskAssignee,
    "project:add-analyst": isProjectManager,
    "project:remove-analyst": isProjectManager,
    "project:sow": isProjectManager,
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

    return policy(user.res.id, ...args);
};

