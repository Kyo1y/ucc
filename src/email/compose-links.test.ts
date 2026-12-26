import { expect, test } from "vitest";
import { composeLinks } from "./compose-links";
import { inviteFallbackText } from "./templates/invite-text";

test("encodes spaces as %20, not +, and keeps line breaks", () => {
    const { gmail, mailto } = composeLinks({ to: "ada@example.com", subject: "Hi there", body: "a b\nc & d" });

    expect(mailto).toBe("mailto:ada@example.com?subject=Hi%20there&body=a%20b%0Ac%20%26%20d");
    expect(gmail).toBe("https://mail.google.com/mail/?view=cm&fs=1&to=ada%40example.com&su=Hi%20there&body=a%20b%0Ac%20%26%20d");
});

test("the fallback draft names the sender and links to the login page", () => {
    const text = inviteFallbackText({
        name: "Ada Lovelace",
        email: "ada@example.com",
        invitedBy: "Grace Hopper",
        appUrl: "https://unioncc.app",
    });

    expect(text.startsWith("Hi Ada,")).toBe(true);
    expect(text).toContain("Sign in with the Google account for ada@example.com:\nhttps://unioncc.app/login");
    expect(text).toContain("so Grace is sending this one personally");
});
