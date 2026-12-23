import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { closeCover, COVER_MS, coverReady, getCover } from "./welcomeCover";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
    // run out any cover a test left up; the module keeps its state between tests
    vi.runAllTimers();
    vi.useRealTimers();
});

test("resolves once it has closed, not before", async () => {
    const closed = vi.fn();
    void closeCover("Maya").then(closed);
    await vi.advanceTimersByTimeAsync(COVER_MS.closed - 1);
    expect(closed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(closed).toHaveBeenCalled();
});

test("a fast hub waits for the hold, then it lifts and goes", () => {
    void closeCover("Maya");
    vi.advanceTimersByTime(COVER_MS.closed);
    coverReady();
    vi.advanceTimersByTime(COVER_MS.hold - COVER_MS.closed - 1);
    expect(getCover()).toEqual({ firstName: "Maya", phase: "in" });
    vi.advanceTimersByTime(1);
    expect(getCover()?.phase).toBe("out");
    vi.advanceTimersByTime(COVER_MS.lift);
    expect(getCover()).toBeNull();
});

test("a slow hub keeps it up until it's ready", () => {
    void closeCover("Maya");
    vi.advanceTimersByTime(3000);
    expect(getCover()?.phase).toBe("in");
    coverReady();
    vi.advanceTimersByTime(0);
    expect(getCover()?.phase).toBe("out");
});

test("lifts by itself if the hub never reports", () => {
    void closeCover("Maya");
    vi.advanceTimersByTime(COVER_MS.giveUp);
    expect(getCover()?.phase).toBe("out");
});

test("an ordinary hub visit shows nothing", () => {
    coverReady();
    vi.runAllTimers();
    expect(getCover()).toBeNull();
});
