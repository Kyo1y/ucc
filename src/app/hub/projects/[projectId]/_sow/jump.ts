// What the checklist does when it jumps somewhere: it scrolls to the field,
// focuses it, and flashes it so the eye lands there.
// The block around the target dims (a cell of the grid; in the timeline, just
// that milestone: the closest [data-dim]) and the target glows amber on top.
// The target is the element with the id, or the closest [data-flash] around
// it (a row wrapping a field).
// The dim is an overlay laid over the block for the length of the flash, so
// rows with their own white background dim too; the target is lifted above
// it. Both play with element.animate, not a class, so a re-render can't cut
// them short

// asks whoever holds a target that isn't on screen (the people drawer on
// narrow screens) to show it; detail is the target id
export const REVEAL_EVENT = "sow:reveal";

const TIMING = { duration: 1600, easing: "ease-out" } as const;
const hold = <T extends object>(off: T, on: T) => [off, { ...on, offset: 0.12 }, { ...on, offset: 0.55 }, off];
let undoLast: (() => void) | null = null;

function flash(target: HTMLElement) {
    undoLast?.();
    const block = target.parentElement?.closest<HTMLElement>("[data-dim]");
    const restore: (() => void)[] = [];

    if (block) {
        if (getComputedStyle(block).position === "static") {
            block.style.position = "relative";
            restore.push(() => block.style.removeProperty("position"));
        }
        const overlay = document.createElement("div");
        overlay.setAttribute("aria-hidden", "true");
        overlay.style.cssText = "position:absolute;inset:0;z-index:5;pointer-events:none;background:rgba(0,0,0,0.05)";
        block.appendChild(overlay);
        restore.push(() => overlay.remove());
        overlay.animate(hold({ opacity: 0 }, { opacity: 1 }), TIMING);
        // above the overlay, so the target stays bright
        if (getComputedStyle(target).position === "static") {
            target.style.position = "relative";
            restore.push(() => target.style.removeProperty("position"));
        }
        target.style.zIndex = "6";
        restore.push(() => target.style.removeProperty("z-index"));
    }

    // an opaque tint (amber over white), so the dim doesn't show through
    const glow = target.animate(hold(
        { boxShadow: "0 0 0 3px rgba(178, 94, 9, 0)", backgroundColor: "rgba(248, 241, 233, 0)" },
        { boxShadow: "0 0 0 3px rgba(178, 94, 9, 0.28)", backgroundColor: "rgba(248, 241, 233, 1)" },
    ), TIMING);

    const undo = () => {
        restore.forEach((f) => f());
        if (undoLast === undo) undoLast = null;
    };
    undoLast = undo;
    glow.finished.then(undo, undo);
}

export function jumpTo(target: string, retried = false) {
    const el = document.getElementById(target);
    if (!el) {
        // not on screen: ask for it, then try once more
        if (retried) return;
        document.dispatchEvent(new CustomEvent(REVEAL_EVENT, { detail: target }));
        setTimeout(() => jumpTo(target, true), 120);
        return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const focusable = el.matches("textarea, input, button, [tabindex]")
        ? el
        : el.querySelector<HTMLElement>("textarea, input, button:not([tabindex='-1'])");
    // after the scroll has started, so focusing doesn't jump the page first
    setTimeout(() => focusable?.focus({ preventScroll: true }), 250);
    flash(el.closest<HTMLElement>("[data-flash]") ?? el);
}
