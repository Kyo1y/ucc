"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { getMemberProjectIds } from "@/lib/projects";
import { updateMember } from "@/db/tools/members/updateMember";
import { zMajors, zOptionalClassYear, zPhone } from "@/lib/profileFields";
import type { members } from "@/db/schema";

const zUpdateProfile = z.object({
    memberId: z.uuid(),
    phone: zPhone,
    majors: zMajors,
    classYear: zOptionalClassYear,
});

export type UpdateProfileInput = z.input<typeof zUpdateProfile>;
type FieldErrors = Partial<Record<keyof UpdateProfileInput, string[]>>;

export type UpdateProfileResult =
    | { ok: true; res: Pick<typeof members.$inferSelect, "phone" | "majors" | "classYear"> }
    | { ok: false; res: "unauthorized" | "member_not_found" | FieldErrors };

export async function updateProfileAction(input: UpdateProfileInput): Promise<UpdateProfileResult> {
    const parsed = zUpdateProfile.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { memberId, phone, majors, classYear } = parsed.data;

    // only the person themselves; the e-board doesn't edit profiles
    if (!(await authorize("member:update", memberId))) {
        return { ok: false, res: "unauthorized" };
    }

    const updated = await updateMember({ id: memberId, phone, majors, classYear });
    if (!updated.ok) {
        return { ok: false, res: "member_not_found" };
    }

    updateTag(`member:${memberId}`);
    // listMembers and each team list carry the phone too
    updateTag("members");
    for (const { projectId } of await getMemberProjectIds(memberId)) updateTag(`project:${projectId}:members`);

    return { ok: true, res: { phone, majors, classYear } };
}
