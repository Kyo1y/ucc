import { beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ authorize: vi.fn(), getCurrentMember: vi.fn() }));
vi.mock("@/db/tools/members/selectMember", () => ({ selectMember: vi.fn() }));
vi.mock("@/db/tools/members/updateMember", () => ({ updateMember: vi.fn() }));
vi.mock("@/db/tools/members/deleteMember", () => ({ deleteMember: vi.fn() }));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

import { authorize, getCurrentMember } from "@/lib/auth";
import { selectMember } from "@/db/tools/members/selectMember";
import { updateMember } from "@/db/tools/members/updateMember";
import { deleteMember } from "@/db/tools/members/deleteMember";
import { updateTag } from "next/cache";
import { changeMemberRoleAction, removeInviteAction, setMemberDisabledAction } from "./manageMember";

const viewerId = "11111111-1111-4111-8111-111111111111";
const memberId = "22222222-2222-4222-8222-222222222222";
const projectId = "33333333-3333-4333-8333-333333333333";

type Row = { id: string; name: string; email: string; role: string; status: string; googleSub: string | null };
const base: Row = { id: memberId, name: "Ada Lovelace", email: "ada@example.com", role: "member", status: "active", googleSub: "sub-1" };
function withMember(fields: Partial<Row> = {}) {
    vi.mocked(selectMember).mockResolvedValue({ ok: true, res: { ...base, ...fields } });
}

beforeEach(() => {
    vi.mocked(authorize).mockResolvedValue(true);
    vi.mocked(getCurrentMember).mockResolvedValue({ id: viewerId, role: "eboard", onboarding: "done" });
    withMember();
    vi.mocked(updateMember).mockResolvedValue({ ok: true, res: { member: base, removedFrom: [] } });
    vi.mocked(deleteMember).mockResolvedValue({ ok: true, res: base });
});

// ---- shared refusals ----

test("every action is e-board only", async () => {
    vi.mocked(authorize).mockResolvedValue(false);

    expect(await changeMemberRoleAction({ memberId, role: "alumni" })).toEqual({ ok: false, res: "unauthorized" });
    expect(await setMemberDisabledAction({ memberId, disabled: true })).toEqual({ ok: false, res: "unauthorized" });
    expect(await removeInviteAction({ memberId })).toEqual({ ok: false, res: "unauthorized" });
    expect(authorize).toHaveBeenCalledWith("member:manage");
    expect(updateMember).not.toHaveBeenCalled();
    expect(deleteMember).not.toHaveBeenCalled();
});

test("no one can use the menu on themselves", async () => {
    vi.mocked(getCurrentMember).mockResolvedValue({ id: memberId, role: "eboard", onboarding: "done" });

    expect(await changeMemberRoleAction({ memberId, role: "member" })).toEqual({ ok: false, res: "self" });
    expect(await setMemberDisabledAction({ memberId, disabled: true })).toEqual({ ok: false, res: "self" });
    expect(await removeInviteAction({ memberId })).toEqual({ ok: false, res: "self" });
    expect(updateMember).not.toHaveBeenCalled();
});

test("a malformed or unknown id is member_not_found", async () => {
    expect(await setMemberDisabledAction({ memberId: "nope", disabled: true })).toEqual({ ok: false, res: "member_not_found" });

    vi.mocked(selectMember).mockResolvedValue({ ok: false, res: "Such Member Does Not Exist" });
    expect(await setMemberDisabledAction({ memberId, disabled: true })).toEqual({ ok: false, res: "member_not_found" });
});

// ---- role ----

test("changes the role and clears the member caches", async () => {
    const result = await changeMemberRoleAction({ memberId, role: "alumni" });

    expect(result).toEqual({ ok: true, res: { role: "alumni", removedFrom: [] } });
    expect(updateMember).toHaveBeenCalledWith({ id: memberId, role: "alumni" });
    expect(updateTag).toHaveBeenCalledWith("members");
    expect(updateTag).toHaveBeenCalledWith(`member:${memberId}`);
});

test("making someone e-board clears the caches of the projects they were taken off", async () => {
    vi.mocked(updateMember).mockResolvedValue({ ok: true, res: { member: base, removedFrom: [projectId] } });

    const result = await changeMemberRoleAction({ memberId, role: "eboard" });

    expect(result).toEqual({ ok: true, res: { role: "eboard", removedFrom: [projectId] } });
    expect(updateTag).toHaveBeenCalledWith(`project:${projectId}:members`);
    expect(updateTag).toHaveBeenCalledWith(`project:${projectId}:task-assignments`);
    expect(updateTag).toHaveBeenCalledWith(`member:${memberId}:projects`);
    expect(updateTag).toHaveBeenCalledWith(`member:${memberId}:task-assignments`);
});

test("the same role is a no-op, and a disabled member's role can't change", async () => {
    expect(await changeMemberRoleAction({ memberId, role: "member" })).toEqual({ ok: true, res: { role: "member", removedFrom: [] } });

    withMember({ status: "disabled" });
    expect(await changeMemberRoleAction({ memberId, role: "eboard" })).toEqual({ ok: false, res: "member_disabled" });
    expect(updateMember).not.toHaveBeenCalled();
});

test("an unknown role is refused", async () => {
    const result = await changeMemberRoleAction({ memberId, role: "admin" as "member" });

    expect(result).toEqual({ ok: false, res: "role_invalid" });
});

// ---- disable / enable ----

test("disables a member", async () => {
    const result = await setMemberDisabledAction({ memberId, disabled: true });

    expect(result).toEqual({ ok: true, res: { status: "disabled" } });
    expect(updateMember).toHaveBeenCalledWith({ id: memberId, status: "disabled" });
    expect(updateTag).toHaveBeenCalledWith("members");
});

test("enabling returns someone to active, or to invited if they never signed in", async () => {
    withMember({ status: "disabled" });
    expect(await setMemberDisabledAction({ memberId, disabled: false })).toEqual({ ok: true, res: { status: "active" } });

    withMember({ status: "disabled", googleSub: null });
    expect(await setMemberDisabledAction({ memberId, disabled: false })).toEqual({ ok: true, res: { status: "invited" } });
    expect(updateMember).toHaveBeenLastCalledWith({ id: memberId, status: "invited" });
});

// ---- remove invite ----

test("removes an invite by deleting the row", async () => {
    withMember({ status: "invited", googleSub: null });

    const result = await removeInviteAction({ memberId });

    expect(result).toEqual({ ok: true, res: { memberId } });
    expect(deleteMember).toHaveBeenCalledWith({ id: memberId });
    expect(updateTag).toHaveBeenCalledWith("members");
});

test("only invites can be removed; anyone who signed in is disabled instead", async () => {
    expect(await removeInviteAction({ memberId })).toEqual({ ok: false, res: "not_invited" });
    expect(deleteMember).not.toHaveBeenCalled();
});

test("an invited member already put on a project can't be removed", async () => {
    withMember({ status: "invited", googleSub: null });
    vi.mocked(deleteMember).mockResolvedValue({ ok: false, res: "member_on_project" });

    expect(await removeInviteAction({ memberId })).toEqual({ ok: false, res: "member_on_project" });
    expect(updateTag).not.toHaveBeenCalled();
});
