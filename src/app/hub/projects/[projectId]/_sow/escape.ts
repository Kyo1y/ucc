import { useEffect } from "react";

// popups that hand focus back to their trigger when they close
const POPUP = '[data-slot="popover-content"], [data-slot="select-content"], [role="dialog"]';

// Esc in a picker (dates, people, meetings, the checklist) closes it AND
// leaves it, so nothing stays focused behind it. Two cases:
//  - focus was inside the popup: the popup hands it back to its trigger, and
//    this takes it off again. Only when it lands outside every popup: Esc in
//    the time list inside the meeting editor still returns to the editor
//  - focus never left the trigger (the meeting editor opens that way): the
//    trigger is still focused after the popup closes, so blur it then
export function useEscapeLeavesPickers() {
    useEffect(() => {
        let until = 0;
        function onKeyDown(e: KeyboardEvent) {
            if (e.key !== "Escape") return;
            const el = document.activeElement as HTMLElement | null;
            if (!el) return;
            if (el.closest(POPUP)) until = performance.now() + 600;
            else if (el.matches("[data-popup-open]")) {
                // blur now, and again if the closing popup focuses it back
                until = performance.now() + 600;
                setTimeout(() => {
                    if (document.activeElement === el) el.blur();
                }, 0);
            }
        }
        function onFocusIn(e: FocusEvent) {
            if (performance.now() > until) return;
            const el = e.target as HTMLElement;
            if (el.closest(POPUP)) return;
            until = 0;
            el.blur();
        }
        // capture: runs before the popup's own Esc handling moves focus
        document.addEventListener("keydown", onKeyDown, true);
        document.addEventListener("focusin", onFocusIn);
        return () => {
            document.removeEventListener("keydown", onKeyDown, true);
            document.removeEventListener("focusin", onFocusIn);
        };
    }, []);
}
