"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Source_Serif_4 } from "next/font/google";
import { cn } from "@/lib/utils";
import { coverReady, getCover, subscribeCover } from "@/lib/welcomeCover";

// not preloaded: this sits in the root layout, and /welcome has already loaded the font
const serif = Source_Serif_4({ subsets: ["latin"], weight: "600", preload: false });

// in the root layout, so it stays up while /welcome gives way to /hub. The motion is in
// globals.css, along with why it ignores Reduce Motion
export function WelcomeCover() {
    const cover = useSyncExternalStore(subscribeCover, getCover, () => null);
    const phase = cover?.phase;

    // tells the hub's .reveal blocks to wait, then ease in as the cover lifts
    useEffect(() => {
        const root = document.documentElement;
        if (phase) {
            root.dataset.cover = phase;
            return;
        }
        // the blocks take a little longer than the cover does
        const t = setTimeout(() => delete root.dataset.cover, 400);
        return () => clearTimeout(t);
    }, [phase]);

    if (!cover) return null;
    return (
        <div
            data-phase={cover.phase}
            className="welcome-cover fixed inset-0 z-[100] flex items-center justify-center bg-[linear-gradient(160deg,#7d1b32_0%,#5a1223_100%)] px-6 text-white"
        >
            <div className="welcome-cover-inner flex max-w-3xl flex-col items-center gap-6 sm:gap-7">
                {/* Mark's shapes without its tile; the parts arrive one by one */}
                <svg viewBox="5 5 14 15" aria-hidden className="h-24 w-auto overflow-visible sm:h-28 lg:h-32">
                    <path className="roof" d="M6 9.5 12 6l6 3.5H6Z" fill="#fff" />
                    <rect className="pillar" x="7" y="10.5" width="2" height="6" rx=".5" fill="#fff" />
                    <rect className="pillar" x="11" y="10.5" width="2" height="6" rx=".5" fill="#fff" />
                    <rect className="pillar" x="15" y="10.5" width="2" height="6" rx=".5" fill="#fff" />
                    <rect className="base" x="6" y="17.5" width="12" height="1.6" rx=".5" fill="#e2c58f" />
                </svg>
                <p role="status" className={cn(serif.className, "words text-center text-4xl leading-[1.1] tracking-[-0.02em] text-balance break-words sm:text-5xl")}>
                    You’re in{cover.firstName && `, ${cover.firstName}`}.
                </p>
            </div>
        </div>
    );
}

// goes inside the hub page's Suspense: its effect only runs once the content beside it is in
export function WelcomeCoverReady() {
    useEffect(() => coverReady(), []);
    return null;
}
