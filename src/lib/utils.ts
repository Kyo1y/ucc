export { cn } from "cn"

// Layout coordinates use unscaled CSS pixels, while client rects and pointers use viewport pixels.
export function pageZoom() {
    const root = document.documentElement;
    return root.currentCSSZoom ?? (Number(getComputedStyle(root).zoom) || 1);
}
