import { useSyncExternalStore } from "react";
import { localDay } from "./dates";

// Kept out of dates.ts so that file stays plain functions: server code (the
// SOW PDF route) imports it, and a module that imports a hook can't run there

const noSubscribe = () => () => {};
// today in the browser; null while rendering on the server, whose clock and
// time zone can differ from the person's
export function useToday() {
    return useSyncExternalStore(noSubscribe, () => localDay(new Date()), () => null);
}
