// The garnet cover that plays once between the onboarding and the hub: it closes over
// /welcome, the route changes behind it, and it lifts when the hub has loaded.
// It outlives both pages, so its state is here and components/welcome-cover.tsx, in the
// root layout, draws it. The times match the keyframes in globals.css

export const COVER_MS = {
    // the screen is fully garnet
    closed: 390,
    // the earliest it lifts: the logo is built and the line has been read
    hold: 860,
    // how long the lift takes
    lift: 440,
    // lifts anyway if the hub never says it's ready
    giveUp: 8000,
};

export type Cover = { firstName: string; phase: "in" | "out" } | null;

let cover: Cover = null;
let closedAt = 0;
let giveUp: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: Cover) {
    cover = next;
    listeners.forEach((l) => l());
}

export const getCover = () => cover;

export function subscribeCover(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
}

// resolves once nothing behind the cover can be seen, which is when to change the route
export function closeCover(firstName: string): Promise<void> {
    closedAt = Date.now();
    set({ firstName, phase: "in" });
    clearTimeout(giveUp);
    giveUp = setTimeout(lift, COVER_MS.giveUp);
    return new Promise((resolve) => setTimeout(resolve, COVER_MS.closed));
}

// the hub's content is on the page. Does nothing on an ordinary visit
export function coverReady() {
    if (cover?.phase !== "in") return;
    setTimeout(lift, Math.max(0, COVER_MS.hold - (Date.now() - closedAt)));
}

function lift() {
    if (cover?.phase !== "in") return;
    clearTimeout(giveUp);
    set({ ...cover, phase: "out" });
    setTimeout(() => set(null), COVER_MS.lift);
}
