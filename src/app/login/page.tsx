import type { Metadata } from "next";
import { Source_Serif_4 } from "next/font/google";
import { LockIcon } from "lucide-react";
import { Mark } from "@/components/brand";
import { SignInButton } from "@/components/sign-in-btn";

// only the headline uses the serif, so it's loaded here instead of the root layout
const serif = Source_Serif_4({ subsets: ["latin"], weight: "600" });

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
    return (
        <main className="grid min-h-dvh flex-1 grid-cols-1 lg:grid-cols-2">
            {/* left: brand panel, hidden on phones */}
            <aside className="relative hidden flex-col justify-between overflow-hidden bg-[linear-gradient(160deg,#7d1b32_0%,#5a1223_100%)] p-14 text-white lg:flex xl:p-20">
                {/* decorative rings in the bottom-right corner */}
                <div aria-hidden className="pointer-events-none absolute -right-64 -bottom-80 size-[900px] rounded-full border-[80px] border-white/[0.03]" />
                <div aria-hidden className="pointer-events-none absolute -right-40 -bottom-56 size-[640px] rounded-full border-[80px] border-white/[0.04]" />

                <div className="relative flex items-center gap-3.5">
                    <span className="rounded-[14px] bg-white/10 p-2 ring-1 ring-white/15">
                        <Mark className="size-9" />
                    </span>
                    <span className="text-[16px] leading-snug font-semibold tracking-tight">
                        Union Consulting
                        <br />
                        Collaborative
                    </span>
                </div>

                <div className="reveal relative">
                    <p className="text-[12px] font-semibold tracking-[0.2em] text-[#e2c58f] uppercase">The member workspace</p>
                    <h1 className={`${serif.className} mt-6 text-6xl leading-[1.05] tracking-[-0.02em] xl:text-7xl`}>
                        Good work.
                        <br />
                        Greater impact.
                    </h1>
                    <p className="mt-8 max-w-sm text-[16px] leading-relaxed text-white/75">
                        A shared home for the people and projects of Union Consulting Collaborative.
                    </p>
                </div>

                <p className="relative text-[13px] tracking-wide text-white/50">Built around our people. Focused on our work.</p>
            </aside>

            {/* right: sign in */}
            <section className="flex min-w-0 items-center justify-center px-6 py-16">
                <div className="reveal w-full max-w-md">
                    <div className="mb-10 flex items-center gap-2.5 text-[15px] font-semibold tracking-tight lg:hidden">
                        <Mark /> Union Consulting Collaborative
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[13px] text-muted-foreground ring-1 ring-black/[0.08]">
                        <LockIcon className="size-3.5 text-primary" /> Members only
                    </span>
                    <h2 className="mt-6 text-[32px] leading-tight font-semibold tracking-[-0.03em]">Welcome to your workspace.</h2>
                    <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                        Sign in with your Google account to see your work.
                    </p>

                    <div className="mt-10">
                        <SignInButton />
                    </div>

                    <hr className="mt-10 border-black/[0.06]" />
                    <p className="mt-6 text-[13px] leading-relaxed text-muted-foreground">
                        Only invited members can sign in. If you can&apos;t get in, ask an e-board member to add you.
                    </p>
                </div>
            </section>
        </main>
    );
}
