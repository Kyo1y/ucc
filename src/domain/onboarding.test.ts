import { expect, test } from "vitest";
import { onboardingStep } from "./onboarding";

const filled = { phone: "5185550100", majors: ["Undeclared"], classYear: 2028, onboardedAt: null };

test("asks for details until phone, major and class year are all in", () => {
    expect(onboardingStep({ ...filled, phone: null })).toBe("details");
    expect(onboardingStep({ ...filled, majors: [] })).toBe("details");
    expect(onboardingStep({ ...filled, classYear: null })).toBe("details");
});

test("goes to the intro once the details are in", () => {
    expect(onboardingStep(filled)).toBe("intro");
});

test("stays done, even if a detail is cleared later", () => {
    expect(onboardingStep({ ...filled, majors: [], onboardedAt: new Date() })).toBe("done");
});
