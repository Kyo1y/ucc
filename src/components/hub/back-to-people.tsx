"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeftIcon } from "lucide-react";

// true once a People card was clicked in this tab, so People is the page before the
// profile. A reload or a pasted link forgets it
let peopleIsBehind = false;

export function leavingPeople(e: React.MouseEvent) {
    // cmd/ctrl/shift-click opens the profile in another tab instead
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    peopleIsBehind = true;
}

// "‹ People" above a profile opened from there. Going back in history keeps the search
// and filter they had; without that history it's a plain link
export function BackToPeople() {
    const router = useRouter();
    return (
        <Link
            href="/hub/people"
            onClick={(e) => {
                if (!peopleIsBehind || e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                router.back();
            }}
            className="-mt-3 mb-5 -ml-1 inline-flex items-center gap-0.5 text-[13px] text-muted-foreground transition hover:text-foreground"
        >
            <ChevronLeftIcon className="size-3.5" /> People
        </Link>
    );
}
