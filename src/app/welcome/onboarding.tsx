"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Source_Serif_4 } from "next/font/google";
import { Mark } from "@/components/brand";
import { PrimaryButton } from "@/components/hub/ui";
import { cn } from "@/lib/utils";
import { closeCover } from "@/lib/welcomeCover";
import { DetailsForm, type Details } from "./details-form";
import { SLIDES } from "./slides";
import { finishOnboardingAction } from "./actions/finishOnboarding";

// the headline's serif, as on /login
const serif = Source_Serif_4({ subsets: ["latin"], weight: "600" });

type Role = keyof typeof SLIDES;
type Props = { role: Role; start: number; email: string; initial: Details };

const ERRORS = {
    unauthorized: "You've been signed out. Reload the page to sign in again.",
    details_missing: "Some of your details are missing. Reload the page to fill them in.",
    member_not_found: "Your profile couldn't be found. Try reloading the page.",
} as const;

// Step 0 is the details form, the same for everyone; the rest are the role's slides.
// Alumni have no slides yet, so their form is the whole thing
export function Onboarding({ role, start, email, initial }: Props) {
    const router = useRouter();
    const [step, setStep] = useState(start);
    const [name, setName] = useState(initial.name);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const slides = SLIDES[role];
    const slide = step > 0 ? slides[step - 1] : null;
    const total = slides.length + 1;
    const last = step === slides.length;
    const first = name.trim().split(/\s+/)[0];

    // phones and tablets: the buttons are at the bottom, so start the next step at its title
    function go(to: number) {
        setStep(to);
        window.scrollTo({ top: 0, behavior: "instant" });
    }

    function finish() {
        setError(null);
        startTransition(async () => {
            const result = await finishOnboardingAction();
            if (!result.ok) {
                setError(ERRORS[result.res]);
                return;
            }
            // the page changes behind the cover; the hub lifts it once it has loaded
            await closeCover(first ?? "");
            router.replace("/hub");
        });
    }

    return (
        <div className="grid min-h-dvh flex-1 grid-cols-1 grid-rows-[auto_1fr] lg:grid-cols-[1fr_1.2fr] lg:grid-rows-1">
            {/* garnet panel: what this step is. On phones it sits on top */}
            <header className="relative flex flex-col justify-between gap-10 overflow-hidden bg-[linear-gradient(160deg,#7d1b32_0%,#5a1223_100%)] p-7 text-white sm:p-10 lg:p-14 xl:p-16">
                <div aria-hidden className="pointer-events-none absolute -right-64 -bottom-80 size-[740px] rounded-full border-[80px] border-white/[0.03]" />
                <div className="relative flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
                    <span className="rounded-[10px] bg-white/10 p-1 ring-1 ring-white/15"><Mark /></span> UCC Hub
                </div>
                <div aria-live="polite" className="relative max-w-md">
                    <h1 className={cn(serif.className, "text-4xl leading-[1.08] tracking-[-0.02em] text-balance lg:text-5xl")}>
                        {slide ? slide.title : `Welcome${first ? `, ${first}` : ""}.`}
                    </h1>
                    <p className="mt-5 text-[16px] leading-relaxed text-pretty text-white/80">
                        {slide ? slide.body : "Start with a few details. They go on your profile, where everyone in the hub can see them."}
                    </p>
                </div>
                {total > 1 ? (
                    <div className="relative">
                        <div aria-hidden className="flex max-w-60 gap-1.5">
                            {Array.from({ length: total }, (_, i) => (
                                <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= step ? "bg-[#e2c58f]" : "bg-white/20")} />
                            ))}
                        </div>
                        <p className="mt-3 text-[13px] text-white/75">Step {step + 1} of {total}</p>
                    </div>
                ) : <div />}
            </header>

            <main className="flex min-w-0 flex-col p-7 sm:p-10 lg:p-14 xl:p-16">
                <div className="mx-auto flex w-full max-w-[500px] flex-1 flex-col gap-8">
                    {!slide ? (
                        <DetailsForm
                            initial={initial}
                            email={email}
                            name={name}
                            onName={setName}
                            submitLabel={total > 1 ? "Continue" : "Go to the hub"}
                            onSaved={() => (slides.length ? go(1) : finish())}
                            busy={pending}
                            error={error}
                        />
                    ) : (
                        <>
                            {/* keyed so each slide eases in */}
                            <div key={step} className="reveal my-auto"><slide.Preview /></div>
                            <div className="flex flex-col gap-3">
                                {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
                                <div className="flex items-center justify-between gap-3">
                                    {/* the last step's main button already does this */}
                                    {last ? <span /> : (
                                        <button type="button" onClick={finish} disabled={pending} className="h-11 text-[14px] text-muted-foreground underline-offset-4 hover:underline disabled:opacity-40">
                                            Skip intro
                                        </button>
                                    )}
                                    <div className="flex gap-2">
                                        {/* no way back into the details: they're saved, and Edit profile has them */}
                                        {step > 1 && (
                                            <button type="button" onClick={() => go(step - 1)} disabled={pending} className="h-11 rounded-full bg-secondary px-5 text-[14px] font-medium transition hover:bg-black/[0.08] disabled:opacity-40">
                                                Back
                                            </button>
                                        )}
                                        <PrimaryButton type="button" onClick={last ? finish : () => go(step + 1)} disabled={pending} className="h-11">
                                            {!last ? "Next" : pending ? "Opening…" : "Go to the hub"}
                                        </PrimaryButton>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}
