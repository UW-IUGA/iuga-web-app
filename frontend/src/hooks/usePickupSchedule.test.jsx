import { act, renderHook, waitFor } from "@testing-library/react";
import usePickupSchedule from "./usePickupSchedule";

const schedule = { location: "MGH", room: "416", slots: [] };
const respond = (pickup) => ({ ok: true, json: async () => ({ pickup }) });

afterEach(() => vi.restoreAllMocks());

it("waits until enabled and returns the schedule without interpreting it", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(respond(schedule));
  const { result, rerender } = renderHook(
    ({ enabled }) => usePickupSchedule({ enabled }),
    { initialProps: { enabled: false } },
  );

  expect(fetch).not.toHaveBeenCalled();
  expect(result.current).toBeNull();
  rerender({ enabled: true });

  await waitFor(() => expect(result.current).toEqual(schedule));
  expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/v1/shop/pickup");
});

it.each(["http", "network", "invalid JSON"])(
  "leaves an unavailable schedule unset on %s failure",
  async (failure) => {
    const fetch = vi.spyOn(globalThis, "fetch");
    if (failure === "http") fetch.mockResolvedValue({ ok: false });
    else if (failure === "network") fetch.mockRejectedValue(new Error("offline"));
    else fetch.mockResolvedValue({ ok: true, json: async () => { throw new Error("bad JSON"); } });

    const { result } = renderHook(() => usePickupSchedule());
    await act(async () => {});
    expect(fetch).toHaveBeenCalledOnce();
    expect(result.current).toBeNull();
  },
);

it("ignores a late response after disabling the reader", async () => {
  let finish;
  vi.spyOn(globalThis, "fetch").mockReturnValue(new Promise((resolve) => {
    finish = resolve;
  }));
  const { result, rerender } = renderHook(
    ({ enabled }) => usePickupSchedule({ enabled }),
    { initialProps: { enabled: true } },
  );

  rerender({ enabled: false });
  await act(async () => finish(respond(schedule)));
  expect(result.current).toBeNull();
});
