import { expect, test, vi, describe, beforeEach, type Mock } from "vitest";
import type { Session } from "next-auth";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
// the real one throws too, which is what stops the page
vi.mock("next/navigation", () => ({ redirect: vi.fn((to: string) => { throw new Error(`redirect ${to}`); }) }));
vi.mock("@/db/tools/members/selectMember", () => ({ selectMember: vi.fn() }));
vi.mock("@/db/tools/files/selectFile", () => ({ selectFile: vi.fn() }));
vi.mock("@/lib/projects", () => ({ getMemberProjectIds: vi.fn() }));
vi.mock("@/lib/taskAssignments", () => ({ getAssignedTasks: vi.fn() }));
vi.mock("@/lib/files", () => ({ getUserFiles: vi.fn() }));

import { auth } from "@/auth";
import { selectMember } from "@/db/tools/members/selectMember";
import { getMemberProjectIds } from "@/lib/projects";
import { ACTIONS, EBOARD_ONLY, authorize, requireMember } from "./auth";
import { getAssignedTasks } from "@/lib/taskAssignments";
import { selectFile } from "@/db/tools/files/selectFile";
import { getUserFiles } from "./files";

const mockAuth = auth as unknown as Mock<() => Promise<Session | null>>;

const USER = "user-1";

function loggedInAs(memberId: string) {
    mockAuth.mockResolvedValue({ user: { memberId }, expires: "" } as Session);
};

function memberIs(overrides: { role?: string; status?: string; onboardedAt?: Date } = {}) {
    vi.mocked(selectMember).mockResolvedValue({
        ok: true,
        res: { id: USER, role: "member", status: "active", phone: null, majors: [], classYear: null, onboardedAt: null, ...overrides }
    });
};

type ProjectRole = "analyst" | "manager";

function inProjects(...memberships: [projectId: string, role: ProjectRole][]) {
    vi.mocked(getMemberProjectIds).mockResolvedValue(
        memberships.map(([projectId, projectRole]) => ({ projectId, projectRole }))
    );
};

function assignedTasks(...tasks: [projectId: string, taskNo: string][]) {
    vi.mocked(getAssignedTasks).mockResolvedValue(
        tasks.map(([projectId, taskNo]) => ({ projectId, taskNo, memberId: USER}))
    );
};

function uploaded(...userFiles: [fileId: string, projectId: string | null][]) {
    vi.mocked(getUserFiles).mockResolvedValue(
        userFiles.map(([id, projectId]) => ({ id, projectId}))
    );
};

function fileExists(projectId: string | null) {
    vi.mocked(selectFile).mockResolvedValue({
        ok: true,
        res: { id: "f1", projectId }
    } as never)
};

function fileMissing() {
    vi.mocked(selectFile).mockResolvedValue({ ok: false, res: "file_not_found"});
};

beforeEach(() => {
    loggedInAs(USER);
    memberIs();
    inProjects();
    assignedTasks();
    uploaded();
    fileMissing();
});



describe("authorize: checks before the policies", () => {
    test("denies when there is no session", async () => {
        mockAuth.mockResolvedValue(null);
        expect(await authorize("project:update", "p1")).toBe(false);
    });

    test("denies when the member doesn't exist", async () => {
        vi.mocked(selectMember).mockResolvedValue({ ok: false, res: "" });
        expect(await authorize("project:update", "p1")).toBe(false);
    });

    test.each(["invited", "disabled"])("denies a %s member", async (status) => {
        memberIs({ status });
        expect(await authorize("project:update", "p1")).toBe(false);
    });

    test("eboard is allowed without running the policy", async () => {
        memberIs({ role: "eboard" });
        expect(await authorize("project:update", "p1")).toBe(true);
        expect(getMemberProjectIds).not.toHaveBeenCalled()
    });

    test("a normal active member goes on to the policy", async () => {
        // in NO projects -- from beforeEach above
        expect(await authorize("project:update", "p1")).toBe(false);
        expect(getMemberProjectIds).toHaveBeenCalledWith(USER);
    });
});

const MANAGER_ONLY = [
    "project:add-analyst",
    "project:remove-analyst",
    "project:sow",
    "project:deliverable-status",
    "project:assign-task",
    "project:create-task",
    "project:delete-task",
    "project:unassign-task",
    "project:update",
    "project:bind-term",
    "project:check-in",
] as const;

describe.each(MANAGER_ONLY)("%s (manager only)", (action) => {
    test("allows the project's manager", async () => {
        inProjects(["p1", "manager"]);
        expect(await authorize(action, "p1")).toBe(true);
    });

    test("denies an analyst on the project", async () => {
        inProjects(["p1", "analyst"]);
        expect(await authorize(action, "p1")).toBe(false);
    });

    test("denies a manager of a different project", async () => {
        inProjects(["p2", "manager"]);
        expect(await authorize(action, "p1")).toBe(false);
    });
});

const ANY_MEMBER = ["project:wide-upload"] as const;
describe.each(ANY_MEMBER)("%s (any project member)", (action) => {
    test.each<ProjectRole>(["manager", "analyst"])("allows a %s", async (role) => {
        inProjects(["p1", role]);
        expect(await authorize(action, "p1")).toBe(true);
    });

    test("denies a member outside the project", async () => {
        inProjects(["p2", "manager"]);
        expect(await authorize(action, "p1")).toBe(false);
    });
});

const TASK_ACTIONS = ["project:task-upload", "project:update-task"] as const;
describe.each(TASK_ACTIONS)("%s (manager or assignee)", (action) => {
    test("allows the manager without looking at tasks", async () => {
        inProjects(["p1", "manager"]);
        expect(await authorize(action, "p1", "t1")).toBe(true);
        expect(getAssignedTasks).not.toHaveBeenCalled();
    });

    test("allows an analyst assigned to the task", async () => {
        inProjects(["p1", "analyst"]);
        assignedTasks(["p1", "t1"]);
        expect(await authorize(action, "p1", "t1")).toBe(true);
    });

    test("denies an analyst assigned to a different task", async () => {
        inProjects(["p1", "analyst"]);
        assignedTasks(["p1", "t2"]);
        expect(await authorize(action, "p1", "t1")).toBe(false);
    });

    test("denies when the assigned task belongs to another project", async () => {
        inProjects(["p1", "analyst"]);
        assignedTasks(["p2", "t1"]);
        expect(await authorize(action, "p1", "t1")).toBe(false);
    });
});

describe("member:update", () => {
    test("allows updating yourself", async () => {
        expect(await authorize("member:update", USER)).toBe(true);
    });

    test("denies updating someone else", async () => {
        expect(await authorize("member:update", "user-2")).toBe(false);
    });
});

const FILE_EDIT_ACTIONS = ["file:trash", "file:update-name"] as const;
describe.each(FILE_EDIT_ACTIONS)("%s (uploader or project manager)", (action) => {
    test("allows the uploader without looking up the file", async () => {
        uploaded(["f1", "p1"]);
        expect(await authorize(action, "f1")).toBe(true);
        expect(selectFile).not.toHaveBeenCalled();
    });

    test("allows the manager of the file's project", async () => {
        fileExists("p1");
        inProjects(["p1", "manager"]);
        expect(await authorize(action, "f1")).toBe(true);
    });

    test("denies an analyst on the file's project", async () => {
        fileExists("p1");
        inProjects(["p1", "analyst"]);
        expect(await authorize(action, "f1")).toBe(false);
    });

    test("denies a manager of a different project", async () => {
        fileExists("p1");
        inProjects(["p2", "manager"]);
        expect(await authorize(action, "f1")).toBe(false);
    });

    test("denies an org file the user didn't upload", async () => {
        fileExists(null);
        inProjects(["p1", "manager"]);
        expect(await authorize(action, "f1")).toBe(false);
    });

    test("denies when the file doesn't exist", async () => {
        expect(await authorize(action, "f1")).toBe(false);
    });
});

describe("file:move (project manager only)", () => {
    test("allows a manager who uploaded it, without looking up the file", async () => {
        uploaded(["f1", "p1"]);
        inProjects(["p1", "manager"]);
        expect(await authorize("file:move", "f1")).toBe(true);
        expect(selectFile).not.toHaveBeenCalled();
    });

    test("denies an analyst even if they uploaded it", async () => {
        uploaded(["f1", "p1"]);
        inProjects(["p1", "analyst"]);
        expect(await authorize("file:move", "f1")).toBe(false);
    });

    test("allows the project's manager when someone else uploaded it", async () => {
        fileExists("p1");
        inProjects(["p1", "manager"]);
        expect(await authorize("file:move", "f1")).toBe(true);
    });

    test("denies an org file", async () => {
        fileExists(null);
        expect(await authorize("file:move", "f1")).toBe(false);
    });

    test("denies when the file doesn't exist", async () => {
        expect(await authorize("file:move", "f1")).toBe(false);
    });
});


describe.each(EBOARD_ONLY)("%s (e-board only)", (action) => {
    test("allows e-board", async () => {
        memberIs({ role: "eboard" });
        expect(await authorize(action)).toBe(true);
    });

    test("denies a member, even one who manages a project", async () => {
        inProjects(["p1", "manager"]);
        expect(await authorize(action)).toBe(false);
    });
});

describe("coverage", () => {
    const TESTED = [
        ...MANAGER_ONLY,
        ...TASK_ACTIONS,
        ...FILE_EDIT_ACTIONS,
        ...ANY_MEMBER,
        "member:update",
        "file:move",
    ];

    test("every action in policies has tests", () => {
        expect(new Set(TESTED)).toEqual(new Set(ACTIONS));
    });

    test("denies an action that doesn't exist", async () => {
        expect(await authorize("project:nope" as never)).toBe(false);
    });
});

describe("requireMember", () => {
    test("sends a signed-out visitor to sign in", async () => {
        mockAuth.mockResolvedValue(null);
        await expect(requireMember()).rejects.toThrow("redirect /login");
    });

    test("sends a member who hasn't onboarded to /welcome", async () => {
        await expect(requireMember()).rejects.toThrow("redirect /welcome");
    });

    test("returns an onboarded member", async () => {
        memberIs({ onboardedAt: new Date() });
        expect(await requireMember()).toEqual({ id: USER, role: "member", onboarding: "done" });
    });
});
