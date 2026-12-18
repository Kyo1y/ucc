"use client";

import { useEffect } from "react";

// fields where typing happens; buttons, checkboxes and the like are left alone
const TEXT_FIELD = "textarea, input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=file], [type=range], [type=color]), [contenteditable]:not([contenteditable=false])";

// Esc takes the cursor out of a text field; fields that autosave on blur save then
export function EscapeBlur() {
    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            // a component that handles Esc itself calls preventDefault; Esc while
            // typing with an input method (e.g. Japanese) cancels that instead
            if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
            const el = document.activeElement;
            if (el instanceof HTMLElement && el.matches(TEXT_FIELD)) el.blur();
        }
        // on document, so it runs after the page's own key handlers
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, []);
    return null;
}
