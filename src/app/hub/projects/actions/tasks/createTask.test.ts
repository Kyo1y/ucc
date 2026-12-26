import { beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ authorize: vi.fn() }));
vi.mock("@/db/tools/tasks/createTask", () => ({ createTask: vi.fn() }));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

import { authorize } from "@/lib/auth";
import { createTask } from "@/db/tools/tasks/createTask";
import { updateTag } from "next/cache";
import { createTaskAction } from "./createTask";

const projectId = "11111111-1111-4111-8111-111111111111";
const memberId = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
    vi.mocked(authorize).mockResolvedValue(true);
    vi.mocked(createTask).mockResolvedValue({ ok: true, res: { taskNo: "created" } });
});

test("creates a task using the default status and invalidates the assignment caches", async () => {
    const draft = {
        projectId,
        title: "Review findings",
        description: "Check the sources",
        deadline: "2026-12-21",
        status: "cancelled",
        milestoneId: null,
        deliverableId: null,
        assignees: [memberId],
    };
    const result = await createTaskAction(draft);

    expect(result.ok).toBe(true);
    expect(createTask).toHaveBeenCalledWith({
        projectId,
        title: "Review findings",
        description: "Check the sources",
        deadline: new Date("2026-12-21"),
        milestoneId: null,
        deliverableId: null,
        assignees: [memberId],
    });
    expect(authorize).toHaveBeenCalledWith("project:assign-task", projectId);
    expect(updateTag).toHaveBeenCalledWith(`project:${projectId}:tasks`);
    expect(updateTag).toHaveBeenCalledWith(`project:${projectId}:task-assignments`);
    expect(updateTag).toHaveBeenCalledWith(`member:${memberId}:task-assignments`);
});
