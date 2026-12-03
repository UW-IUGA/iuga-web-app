import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import useDelayedSkeleton from "./useDelayedSkeleton";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useDelayedSkeleton", () => {
  it("does not show for a load that finishes within the delay", () => {
    const { result, rerender } = renderHook(({ loading }) => useDelayedSkeleton(loading), {
      initialProps: { loading: true },
    });

    act(() => vi.advanceTimersByTime(150));
    rerender({ loading: false });
    act(() => vi.advanceTimersByTime(1000));

    expect(result.current).toBe(false);
  });

  it("shows after the delay, and holds the minimum before hiding", () => {
    const { result, rerender } = renderHook(({ loading }) => useDelayedSkeleton(loading), {
      initialProps: { loading: true },
    });

    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe(true);

    rerender({ loading: false });
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe(true);

    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe(false);
  });
});
