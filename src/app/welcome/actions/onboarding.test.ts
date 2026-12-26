import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("next/cache", () => ({ updateTag: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentMember: vi.fn() }));
vi.mock("@/lib/projects", () => ({ getMemberProjectIds: vi.fn() }));
vi.mock("@/db/tools/members/updateMember", () => ({ updateMember: vi.fn() }));

import { updateTag } from "next/cache";
import { getCurrentMember } from "@/lib/auth";
import { getMemberProjectIds } from "@/lib/projects";
import { updateMember } from "@/db/tools/members/updateMember";
import { finishOnboardingAction } from "./finishOnboarding";
import { saveDetailsAction, type SaveDetailsInput } from "./saveDetails";

const ID = "22222222-2222-4222-8222-222222222222";
type Viewer = NonNullable<Awaited<ReturnType<typeof getCurrentMember>>>;
const viewerIs = (v: Partial<Viewer> = {}) =>
    vi.mocked(getCurrentMember).mockResolvedValue({ id: ID, role: "member", onboarding: "details", ...v });

const input: SaveDetailsInput = { name: " Ada Lovelace ", phone: "(518) 555-0100", majors: ["Mathematics"], classYear: "2028" };

beforeEach(() => {
    vi.clearAllMocks();
    viewerIs();
    vi.mocked(getMemberProjectIds).mockResolvedValue([]);
    vi.mocked(updateMember).mockResolvedValue({ ok: true, res: {} });
});

describe("saveDetailsAction", () => {
    test("saves cleaned details on the signed-in member and leaves the flag alone", async () => {
        expect(await saveDetailsAction(input)).toEqual({ ok: true, res: "saved" });
        expect(updateMember).toHaveBeenCalledWith({
            id: ID, name: "Ada Lovelace", phone: "5185550100", majors: ["Mathematics"], classYear: 2028,
        });
    });

    test("takes a past year from alumni, and leaves the flag to finishOnboarding for them too", async () => {
        viewerIs({ role: "alumni" });
        expect(await saveDetailsAction({ ...input, classYear: "2015" })).toEqual({ ok: true, res: "saved" });
        expect(vi.mocked(updateMember).mock.calls[0][0]).toMatchObject({ classYear: 2015 });
        expect(vi.mocked(updateMember).mock.calls[0][0]).not.toHaveProperty("onboardedAt");
    });

    test("clears the team lists of projects they were already put on", async () => {
        vi.mocked(getMemberProjectIds).mockResolvedValue([{ projectId: "p1", projectRole: "analyst" }]);
        await saveDetailsAction(input);
        expect(updateTag).toHaveBeenCalledWith("project:p1:members");
    });

    test("requires every field", async () => {
        expect(await saveDetailsAction({ name: " ", phone: "", majors: [], classYear: "" })).toEqual({
            ok: false,
            res: { name: ["name_required"], phone: ["phone_missing"], majors: ["major_missing"], classYear: ["class_year_missing"] },
        });
        expect(updateMember).not.toHaveBeenCalled();
    });

    test("takes Undeclared, but only on its own", async () => {
        expect((await saveDetailsAction({ ...input, majors: ["Undeclared"] })).ok).toBe(true);
        expect(await saveDetailsAction({ ...input, majors: ["Undeclared", "Music"] })).toEqual({ ok: false, res: { majors: ["undeclared_not_alone"] } });
    });

    test("refuses when signed out", async () => {
        vi.mocked(getCurrentMember).mockResolvedValue(null);
        expect(await saveDetailsAction(input)).toEqual({ ok: false, res: "unauthorized" });
    });
});

describe("finishOnboardingAction", () => {
    test("sets the flag once the details are in", async () => {
        viewerIs({ onboarding: "intro" });
        expect(await finishOnboardingAction()).toEqual({ ok: true, res: "done" });
        expect(updateMember).toHaveBeenCalledWith({ id: ID, onboardedAt: expect.any(Date) });
    });

    test("refuses while details are missing", async () => {
        expect(await finishOnboardingAction()).toEqual({ ok: false, res: "details_missing" });
        expect(updateMember).not.toHaveBeenCalled();
    });

    test("keeps the first date when it's called again", async () => {
        viewerIs({ onboarding: "done" });
        expect(await finishOnboardingAction()).toEqual({ ok: true, res: "done" });
        expect(updateMember).not.toHaveBeenCalled();
    });
});
