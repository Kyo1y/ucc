import { beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ authorize: vi.fn(), getCurrentMember: vi.fn() }));
vi.mock("@/lib/members", () => ({ getMember: vi.fn() }));
vi.mock("@/db/tools/members/addMember", () => ({ addMember: vi.fn() }));
vi.mock("@/email/send", () => ({ sendEmail: vi.fn() }));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

import { authorize, getCurrentMember } from "@/lib/auth";
import { getMember } from "@/lib/members";
import { addMember } from "@/db/tools/members/addMember";
import { sendEmail } from "@/email/send";
import { updateTag } from "next/cache";
import { inviteMemberAction } from "./inviteMember";

const inviterId = "11111111-1111-4111-8111-111111111111";
const memberId = "22222222-2222-4222-8222-222222222222";
const input = { name: "  Ada Lovelace ", email: " Ada@Example.com ", role: "member" as const };

beforeEach(() => {
    vi.stubEnv("APP_URL", "https://unioncc.app");
    vi.mocked(authorize).mockResolvedValue(true);
    vi.mocked(getCurrentMember).mockResolvedValue({ id: inviterId, role: "eboard", onboarding: "done" });
    vi.mocked(getMember).mockResolvedValue({ id: inviterId, name: "Grace Hopper" } as Awaited<ReturnType<typeof getMember>>);
    vi.mocked(addMember).mockResolvedValue({ ok: true, res: { id: memberId } });
    vi.mocked(sendEmail).mockResolvedValue({ ok: true, res: { id: "email-id" } });
});

test("saves the member, clears the members cache, then emails the invite", async () => {
    const result = await inviteMemberAction(input);

    expect(result).toEqual({ ok: true, res: { memberId, emailSent: true } });
    expect(authorize).toHaveBeenCalledWith("member:invite");
    expect(addMember).toHaveBeenCalledWith({ name: "Ada Lovelace", email: "ada@example.com", role: "member" });
    expect(updateTag).toHaveBeenCalledWith("members");
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({
        to: "ada@example.com",
        subject: "You're invited to the UCC Hub",
    }));
    // the row is saved before the email goes out
    expect(vi.mocked(addMember).mock.invocationCallOrder[0])
        .toBeLessThan(vi.mocked(sendEmail).mock.invocationCallOrder[0]);
});

test("invites alumni too", async () => {
    await inviteMemberAction({ ...input, role: "alumni" });

    expect(addMember).toHaveBeenCalledWith(expect.objectContaining({ role: "alumni" }));
});

test("refuses anyone who isn't e-board and saves nothing", async () => {
    vi.mocked(authorize).mockResolvedValue(false);

    const result = await inviteMemberAction(input);

    expect(result).toEqual({ ok: false, res: "unauthorized" });
    expect(addMember).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
});

test("returns field errors for a blank name, a bad email or an unknown role", async () => {
    const result = await inviteMemberAction({ name: " ", email: "not-an-email", role: "admin" as "member" });

    expect(result).toEqual({
        ok: false,
        res: { name: ["name_required"], email: ["email_invalid"], role: ["role_invalid"] },
    });
    expect(addMember).not.toHaveBeenCalled();
});

test("reports a taken email and sends nothing", async () => {
    vi.mocked(addMember).mockResolvedValue({ ok: false, res: "email_taken" });

    const result = await inviteMemberAction(input);

    expect(result).toEqual({ ok: false, res: "email_taken" });
    expect(updateTag).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
});

test("keeps the member when the email fails", async () => {
    vi.mocked(sendEmail).mockResolvedValue({ ok: false, res: { message: "rate limited" } });

    const result = await inviteMemberAction(input);

    expect(result).toEqual({ ok: true, res: { memberId, emailSent: false } });
});

test("keeps the member when sending throws", async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error("network down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await inviteMemberAction(input);

    expect(result).toEqual({ ok: true, res: { memberId, emailSent: false } });
});

test("doesn't send when APP_URL is missing, but still saves the member", async () => {
    vi.stubEnv("APP_URL", "");
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await inviteMemberAction(input);

    expect(result).toEqual({ ok: true, res: { memberId, emailSent: false } });
    expect(sendEmail).not.toHaveBeenCalled();
});
