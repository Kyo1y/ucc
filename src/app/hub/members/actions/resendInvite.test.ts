import { beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ authorize: vi.fn() }));
vi.mock("@/lib/members", () => ({ getMember: vi.fn() }));
vi.mock("@/email/sendInvite", () => ({ sendInvite: vi.fn() }));

import { authorize } from "@/lib/auth";
import { getMember } from "@/lib/members";
import { sendInvite } from "@/email/sendInvite";
import { resendInviteAction } from "./resendInvite";

const memberId = "22222222-2222-4222-8222-222222222222";
type Member = NonNullable<Awaited<ReturnType<typeof getMember>>>;
const invited = { id: memberId, name: "Ada Lovelace", email: "ada@example.com", status: "invited" } as Member;

beforeEach(() => {
    vi.mocked(authorize).mockResolvedValue(true);
    vi.mocked(getMember).mockResolvedValue(invited);
    vi.mocked(sendInvite).mockResolvedValue(true);
});

test("sends the invite again to an invited member", async () => {
    const result = await resendInviteAction({ memberId });

    expect(result).toEqual({ ok: true, res: { emailSent: true } });
    expect(authorize).toHaveBeenCalledWith("member:invite");
    expect(sendInvite).toHaveBeenCalledWith({ name: "Ada Lovelace", email: "ada@example.com" });
});

test("refuses anyone who isn't e-board", async () => {
    vi.mocked(authorize).mockResolvedValue(false);

    expect(await resendInviteAction({ memberId })).toEqual({ ok: false, res: "unauthorized" });
    expect(sendInvite).not.toHaveBeenCalled();
});

test("doesn't send to someone who already signed in or was disabled", async () => {
    for (const status of ["active", "disabled"] as const) {
        vi.mocked(getMember).mockResolvedValue({ ...invited, status });
        expect(await resendInviteAction({ memberId })).toEqual({ ok: false, res: "not_invited" });
    }
    expect(sendInvite).not.toHaveBeenCalled();
});

test("reports a missing member or a malformed id", async () => {
    vi.mocked(getMember).mockResolvedValue(undefined);
    expect(await resendInviteAction({ memberId })).toEqual({ ok: false, res: "member_not_found" });
    expect(await resendInviteAction({ memberId: "nope" })).toEqual({ ok: false, res: "member_not_found" });
});

test("reports a failed send so the page can offer the email fallback", async () => {
    vi.mocked(sendInvite).mockResolvedValue(false);

    expect(await resendInviteAction({ memberId })).toEqual({ ok: false, res: "email_failed" });
});
