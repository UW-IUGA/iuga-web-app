/*
Purpose: The attendance action in an event's detail: the event's own outside link, before the event starts.
Authentication/Authorization Requirements: Auth context is mocked; no sign-in or network.
Expected Request Information: None; the listed event carries everything the detail shows.
Expected Response Information: What a visitor sees about attending an event.
*/
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeEvent } from "../../utils/calendar/calendar";
import EventDetail from "./EventDetail";

let isAuthenticated = true;
const signIn = vi.fn();

vi.mock("../../context/AuthContext", () => ({
  useAuthContext: () => ({ isAuthenticated, signIn }),
}));

const LISTED = {
  eId: "game-night",
  eName: "Game Night",
  eStartDate: new Date(Date.now() + 86_400_000).toISOString(),
  eLocation: "MGH 120",
  eLabels: ["Social"],
  eThumbnailPath: "/assets/events/game-night.webp",
};

const SIGN_UP_LINK = {
  title: "Register on Handshake",
  url: "https://example.org",
};

const hoursFromNow = (hours) =>
  new Date(Date.now() + hours * 3_600_000).toISOString();

const renderDetail = (listed = LISTED) =>
  render(<EventDetail event={normalizeEvent(listed)} />);

beforeEach(() => {
  isAuthenticated = true;
  signIn.mockReset();
  global.fetch = vi.fn(() => Promise.reject(new Error("no request expected")));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("EventRsvp", () => {
  it("shows the event's photo", () => {
    const { container } = renderDetail();
    expect(container.querySelector(".detail__photo")).toHaveAttribute(
      "src",
      LISTED.eThumbnailPath,
    );
  });

  it("links to the event's own sign-up page in a new tab", () => {
    renderDetail({ ...LISTED, eAltLink: SIGN_UP_LINK });

    const link = screen.getByRole("link", { name: /More info/ });
    expect(link).toHaveAttribute("href", "https://example.org");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noreferrer"));
  });

  it("names the platform on the outside link, from its host", () => {
    renderDetail({ ...LISTED, eAltLink: { url: "https://lu.ma/iuga-workshop" } });

    expect(
      screen.getByRole("link", { name: /RSVP on Luma/ }),
    ).toHaveAttribute("href", "https://lu.ma/iuga-workshop");
  });

  it("gives guests the event link without asking them to sign in", () => {
    isAuthenticated = false;
    const url = "https://example.org/signup?from=discord";
    renderDetail({ ...LISTED, eAltLink: { title: "Event link", url } });

    expect(screen.getByRole("link", { name: /More info/ })).toHaveAttribute("href", url);
    expect(screen.queryByRole("button", { name: /Sign in/ })).not.toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("offers no built-in RSVP and loads nothing beyond the listed event", () => {
    renderDetail({ ...LISTED, eAltLink: SIGN_UP_LINK });

    expect(screen.queryByRole("button", { name: "RSVP" })).not.toBeInTheDocument();
    expect(screen.queryByText("Attending")).not.toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("hides the link once an event has already happened", () => {
    renderDetail({ ...LISTED, eStartDate: hoursFromNow(-24), eAltLink: SIGN_UP_LINK });

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("hides the link once an event has started, even while it is still going", () => {
    renderDetail({
      ...LISTED,
      eStartDate: hoursFromNow(-1),
      eEndDate: hoursFromNow(1),
      eAltLink: SIGN_UP_LINK,
    });

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it.each([-1, 0, 1])(
    "enforces the start cutoff with the event starting in %i ms",
    (offset) => {
      const now = new Date();
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(now);
      renderDetail({
        ...LISTED,
        eStartDate: new Date(now.getTime() + offset).toISOString(),
        eAltLink: SIGN_UP_LINK,
      });

      expect(Boolean(screen.queryByRole("link", { name: /More info/ }))).toBe(offset > 0);
    },
  );

  it("does not link to a stored link that is not a web address", () => {
    renderDetail({ ...LISTED, eAltLink: { title: "Event link", url: "javascript:alert(1)" } });

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows nothing about attending when the event has no sign-up link", () => {
    const { container } = renderDetail();

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(container.querySelector(".eventRsvp")).toBeNull();
  });
});
