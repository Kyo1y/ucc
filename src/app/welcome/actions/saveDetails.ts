"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { getCurrentMember } from "@/lib/auth";
import { getMemberProjectIds } from "@/lib/projects";
import { zClassYear, zMajors, zPhone } from "@/lib/profileFields";
import { updateMember } from "@/db/tools/members/updateMember";

// messages are codes; the form turns them into words
const zSaveDetails = z.object({
    name: z.string().trim().min(1, "name_required"),
    phone: zPhone,
    majors: zMajors.min(1, "major_missing"),
    classYear: zClassYear,
});

export type SaveDetailsInput = z.input<typeof zSaveDetails>;
type FieldErrors = Partial<Record<keyof SaveDetailsInput, string[]>>;

export type SaveDetailsResult =
    | { ok: true; res: "saved" }
    | { ok: false; res: "unauthorized" | "member_not_found" | FieldErrors };

// onboarding step 1. It leaves onboarded_at to finishOnboarding: updateTag below reloads
// /welcome, which would send an alumnus to the hub before the cover plays. Whose details they are comes from the session, never the input
export async function saveDetailsAction(input: SaveDetailsInput): Promise<SaveDetailsResult> {
    const member = await getCurrentMember();
    if (!member) return { ok: false, res: "unauthorized" };

    const parsed = zSaveDetails.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    const updated = await updateMember({ id: member.id, ...parsed.data });
    if (!updated.ok) return { ok: false, res: "member_not_found" };

    updateTag(`member:${member.id}`);
    updateTag("members");
    // someone can be put on a project before they first sign in; its team list has their name
    for (const { projectId } of await getMemberProjectIds(member.id)) updateTag(`project:${projectId}:members`);

    return { ok: true, res: "saved" };
}
