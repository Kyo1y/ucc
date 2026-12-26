import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import type { OngoingData } from "./data";

vi.mock("../../actions/tasks/createTask", () => ({ createTaskAction: vi.fn() }));
vi.mock("../../actions/tasks/updateTask", () => ({ updateTaskAction: vi.fn() }));
vi.mock("../../actions/tasks/deleteTask", () => ({ deleteTaskAction: vi.fn() }));
vi.mock("../../actions/tasks/previewDeleteTask", () => ({ previewDeleteTaskAction: vi.fn() }));
vi.mock("../../actions/taskMembers/assignToTask", () => ({ assignToTaskAction: vi.fn() }));
vi.mock("../../actions/taskMembers/removeFromTask", () => ({ removeFromTaskAction: vi.fn() }));
vi.mock("../../actions/sow/deliverables/updateDeliverableStatus", () => ({ updateDeliverableStatusAction: vi.fn() }));
vi.mock("../../actions/checkIns/submitCheckIn", () => ({ submitCheckInAction: vi.fn() }));
vi.mock("../../actions/checkIns/appendCheckIn", () => ({ appendCheckInAction: vi.fn() }));
vi.mock("../../actions/files/projectFiles", () => ({
    addProjectLinkAction: vi.fn(),
    startProjectUploadAction: vi.fn(),
    finishProjectUploadAction: vi.fn(),
}));
vi.mock("../../actions/projects/finishProject", () => ({ finishProjectAction: vi.fn() }));

import { OngoingView } from "./ongoing";
import { OngoingProvider } from "./store";
import { NewTask, TaskBody } from "./task-body";
import { CheckInsView } from "./checkin";

const data: OngoingData = {
    project: { id: "project", name: "Food pantry", description: null, signedAt: "2026-12-01", driveFolderId: null },
    today: "2026-12-18",
    now: new Date("2026-12-18T20:00:00Z"),
    client: undefined,
    team: [],
    people: [],
    oversight: [],
    meetings: [],
    milestones: [{ projectId: "project", id: "milestone", title: "Discovery", description: "", position: 0 }],
    deliverables: [{ id: "deliverable", milestoneId: "milestone", title: "Interviews", description: "", start: "2026-12-14", end: "2026-12-21", completedAt: null }],
    tasks: [{
        id: "task", title: "Review findings", description: "", deadline: "2026-12-18", status: "ongoing",
        milestoneId: null, deliverableId: null, completedAt: null, assignees: [],
    }],
    files: [],
    checkIns: [],
    memberId: "manager",
    completed: false,
    canManage: true,
    canUpload: true,
    canViewPdf: true,
};

function render(overrides: Partial<OngoingData> = {}) {
    return renderToStaticMarkup(createElement(OngoingView, { ...data, ...overrides }));
}

describe("ongoing projects", () => {
    test("fresh loads show active milestones with every dock closed", () => {
        const html = render();
        expect(html).toContain("Food pantry");
        expect(html).toContain('aria-label="Open Discovery"');
        expect(html).not.toContain('aria-label="Open project dock"');
        expect(html).toContain('aria-label="Mark &quot;Review findings&quot; done"');
    });

    test("read-only members cannot start management actions", () => {
        const html = render({ canManage: false, canUpload: false, canViewPdf: false, memberId: "viewer" });
        expect(html).toContain("Read only");
        expect(html).not.toContain("New task");
        expect(html).not.toContain("Write check-in");
        expect(html).toMatch(/<button[^>]*aria-label="Mark &quot;Review findings&quot; done"[^>]*disabled/);
    });

    test("a completed project is read-only even for the task's assignee, and nothing on it is late", () => {
        const html = render({
            completed: true,
            canManage: false,
            canUpload: false,
            today: "2026-12-28",
            tasks: [{ ...data.tasks[0], assignees: ["manager"] }],
        });
        expect(html).toContain("Completed");
        expect(html).toContain("Read only");
        expect(html).not.toContain("New task");
        expect(html).not.toMatch(/task(s)? late/);
        expect(html).not.toContain("was due");
        expect(html).toMatch(/<button[^>]*aria-label="Mark &quot;Review findings&quot; done"[^>]*disabled/);
    });

    test("a submitted check-in disables writing another one on Sunday", () => {
        const sunday: OngoingData = {
            ...data,
            today: "2026-12-20",
            now: new Date("2026-12-20T20:00:00Z"),
            checkIns: [{
                id: "check-in", projectId: data.project.id, authorId: data.memberId,
                weekOf: "2026-12-18", submittedAt: data.now, status: "good",
                report: "Client meeting went well", blockers: null, lastClientContact: "2026-12-18", done: [],
            }],
        };
        const html = renderToStaticMarkup(createElement(OngoingProvider, { data: sunday } as Parameters<typeof OngoingProvider>[0], createElement(CheckInsView)));
        expect(html).toMatch(/<button type="button" disabled=""[^>]*>[\s\S]*?Write check-in<\/button>/);
        expect(html).toContain("This week&#x27;s check-in is done. You can add to it using");
        expect(html).toContain("Add to this");
        expect(render(sunday)).not.toContain('aria-label="Check-in"');
    });

    test("the new task editor shows the creation fields and the shared date picker", () => {
        const html = renderToStaticMarkup(createElement(OngoingProvider, { data } as Parameters<typeof OngoingProvider>[0], createElement(NewTask, {
            initialLocation: { milestoneId: null, deliverableId: null },
            onCreated: vi.fn(), onDiscard: vi.fn(),
        })));
        expect(html).toContain('aria-label="Title"');
        expect(html).toContain('aria-label="Task location: Project-wide"');
        expect(html).not.toContain('aria-label="Milestone"');
        expect(html).not.toContain('aria-label="Deliverable"');
        expect(html).toContain('aria-label="Due date: Select date"');
        expect(html).toContain('aria-label="Notes"');
        expect(html).toContain("Assign");
        expect(html).not.toContain(">Files<");
        expect(html).not.toContain("Add file");
        expect(html).not.toContain(">Status<");
        expect(html).not.toContain(">Cancelled<");
        expect(html).toContain("Create task");
        expect(html).toContain('aria-keyshortcuts="Meta+Enter Control+Enter"');
        expect(html).not.toContain('type="date"');
    });

    test.each([
        { deliverableId: null, label: "Discovery" },
        { deliverableId: "deliverable", label: "Discovery › Interviews" },
    ])("a new task can begin in $label", ({ deliverableId, label }) => {
        const html = renderToStaticMarkup(createElement(OngoingProvider, { data } as Parameters<typeof OngoingProvider>[0], createElement(NewTask, {
            initialLocation: { milestoneId: "milestone", deliverableId },
            onCreated: vi.fn(), onDiscard: vi.fn(),
        })));
        expect(html).toContain(`aria-label="Task location: ${label}"`);
        expect(html).toContain("Create task");
    });

    test("an existing task shows its location and a compact move control", () => {
        const html = renderToStaticMarkup(createElement(OngoingProvider, { data } as Parameters<typeof OngoingProvider>[0], createElement(TaskBody, {
            task: { ...data.tasks[0], milestoneId: "milestone", deliverableId: "deliverable" },
        })));
        expect(html).toContain('aria-label="Move task: Discovery › Interviews"');
        expect(html).not.toContain('aria-label="Milestone"');
        expect(html).not.toContain('aria-label="Deliverable"');
        expect(html).toContain(">Status<");
        expect(html).toContain("Delete task");
        expect(html).toContain("Add file");
    });

    test("an ongoing project with no milestones still renders the project-wide tasks", () => {
        const html = render({ milestones: [], deliverables: [] });
        expect(html).toContain("Project-wide");
        expect(html).toContain("Review findings");
        expect(html).not.toContain("NaN");
    });
});
