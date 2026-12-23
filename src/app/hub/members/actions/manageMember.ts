"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize, getCurrentMember } from "@/lib/auth";
import { selectMember } from "@/db/tools/members/selectMember";
import { updateMember } from "@/db/tools/members/updateMember";
import { deleteMember } from "@/db/tools/members/deleteMember";
import type { members } from "@/db/schema";

// the e-board's three-dot menu on a People card. Every action here is e-board only,
// and no one can use it on themselves: that's how the last e-board member could lock
// everyone out

type Member = typeof members.$inferSelect;
type Refusal = "unauthorized" | "self" | "member_not_found";

const zMemberId = z.uuid();

// the checks all three share. Reads the row fresh, not from the cache, since what
// happens next depends on its current status
async function target(memberId: string): Promise<{ ok: true; res: Member } | { ok: false; res: Refusal }> {
    if (!(await authorize("member:manage"))) return { ok: false, res: "unauthorized" };
    if (!zMemberId.safeParse(memberId).success) return { ok: false, res: "member_not_found" };

    const viewer = await getCurrentMember();
    if (viewer?.id === memberId) return { ok: false, res: "self" };

    const found = await selectMember({ id: memberId });
    if (!found.ok) return { ok: false, res: "member_not_found" };
    return { ok: true, res: found.res };
}

// People, profiles and pickers all read the member through these
function clearMember(memberId: string) {
    updateTag("members");
    updateTag(`member:${memberId}`);
}

// ---- role ----

const zRole = z.enum(["member", "eboard", "alumni"]);

export type ChangeRoleResult =
    // removedFrom: projects they were taken off because they became e-board
    | { ok: true; res: { role: Member["role"]; removedFrom: string[] } }
    | { ok: false; res: Refusal | "role_invalid" | "member_disabled" };

export async function changeMemberRoleAction(input: { memberId: string; role: Member["role"] }): Promise<ChangeRoleResult> {
    const found = await target(input.memberId);
    if (!found.ok) return found;
    const member = found.res;

    const role = zRole.safeParse(input.role);
    if (!role.success) return { ok: false, res: "role_invalid" };
    // enable them first; the menu doesn't offer roles for disabled people
    if (member.status === "disabled") return { ok: false, res: "member_disabled" };
    if (member.role === role.data) return { ok: true, res: { role: role.data, removedFrom: [] } };

    // becoming e-board takes them off every open or ongoing project (see updateMember)
    const updated = await updateMember({ id: member.id, role: role.data });
    if (!updated.ok) return { ok: false, res: "member_not_found" };
    const removedFrom: string[] = updated.res.removedFrom;

    clearMember(member.id);
    for (const projectId of removedFrom) {
        updateTag(`project:${projectId}:members`);
        updateTag(`project:${projectId}:task-assignments`);
    }
    if (removedFrom.length) {
        // their permissions and unfinished assignments changed with the projects they left
        updateTag(`member:${member.id}:projects`);
        updateTag(`member:${member.id}:task-assignments`);
    }

    return { ok: true, res: { role: role.data, removedFrom } };
}

// ---- disable / enable ----

export type SetDisabledResult =
    | { ok: true; res: { status: Member["status"] } }
    | { ok: false; res: Refusal };

// disabling only blocks sign-in: getCurrentMember turns away anyone not active, so they're
// signed out on their next request. Projects, history and Drive access stay as they are
export async function setMemberDisabledAction(input: { memberId: string; disabled: boolean }): Promise<SetDisabledResult> {
    const found = await target(input.memberId);
    if (!found.ok) return found;
    const member = found.res;

    // enabled again, someone who never signed in goes back to waiting on their first sign-in
    const status: Member["status"] = input.disabled ? "disabled" : member.googleSub ? "active" : "invited";
    if (member.status === status) return { ok: true, res: { status } };

    const updated = await updateMember({ id: member.id, status });
    if (!updated.ok) return { ok: false, res: "member_not_found" };

    clearMember(member.id);
    return { ok: true, res: { status } };
}

// ---- remove invite ----

export type RemoveInviteResult =
    | { ok: true; res: { memberId: string } }
    | { ok: false; res: Refusal | "not_invited" | "member_on_project" };

// deletes the row of someone who was invited but never signed in. Anyone who has
// signed in is disabled instead, so their history stays
export async function removeInviteAction(input: { memberId: string }): Promise<RemoveInviteResult> {
    const found = await target(input.memberId);
    if (!found.ok) return found;
    const member = found.res;

    if (member.status !== "invited") return { ok: false, res: "not_invited" };

    const deleted = await deleteMember({ id: member.id });
    if (!deleted.ok) {
        // already put on a project: take them off it first
        if (deleted.res === "member_on_project" || deleted.res === "member_on_sow") {
            return { ok: false, res: "member_on_project" };
        }
        return { ok: false, res: "member_not_found" };
    }

    clearMember(member.id);
    return { ok: true, res: { memberId: member.id } };
}
