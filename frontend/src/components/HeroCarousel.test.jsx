import { act, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { pastEventDetails, pastEvents } from "../assets/data/PastEventsData";
import HeroCarousel from "./HeroCarousel";

const [newest, second] = pastEvents;
const carousel = () =>
  screen.getByRole("region", { name: "Recent IUGA events" });

afterEach(() => {
  vi.useRealTimers();
});

describe("HeroCarousel", () => {
  test("opens on the newest past event with its details and host", () => {
    render(<HeroCarousel />);

    expect(within(carousel()).getByText(newest.name)).toBeInTheDocument();
    expect(
      within(carousel()).getByText(pastEventDetails(newest)),
    ).toBeInTheDocument();
    expect(
      within(carousel()).getByAltText(newest.photos[0].alt),
    ).toBeInTheDocument();
    expect(within(carousel()).getByText(newest.host.name)).toBeInTheDocument();
  });

  // jsdom has no layout, so the photo is given a 400px-wide box starting at x=100.
  const clickPhotoAt = (clientX) => {
    const stage = carousel().querySelector(".photoFrame__stage");
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue({
      left: 100,
      width: 400,
    });
    fireEvent.click(stage, { clientX });
  };

  test("has no arrow buttons", () => {
    render(<HeroCarousel />);

    expect(
      within(carousel()).queryByRole("button", { name: /previous|next/i }),
    ).not.toBeInTheDocument();
  });

  test("a click anywhere on the photo goes forward, the way the progress bars fill", () => {
    render(<HeroCarousel />);

    clickPhotoAt(400);
    expect(within(carousel()).getByText(second.name)).toBeInTheDocument();

    clickPhotoAt(150);
    expect(
      within(carousel()).getByText(pastEvents[2].name),
    ).toBeInTheDocument();
  });

  test("clicking past the last event wraps to the first", () => {
    render(<HeroCarousel />);

    pastEvents.forEach(() => clickPhotoAt(150));

    expect(within(carousel()).getByText(newest.name)).toBeInTheDocument();
  });

  test("moves on to the next event by itself", () => {
    vi.useFakeTimers();
    render(<HeroCarousel />);

    act(() => vi.advanceTimersByTime(3500));

    expect(within(carousel()).getByText(second.name)).toBeInTheDocument();
  });

  test("holds the current event while hovered", () => {
    vi.useFakeTimers();
    render(<HeroCarousel />);

    fireEvent.mouseEnter(carousel());
    act(() => vi.advanceTimersByTime(10000));

    expect(within(carousel()).getByText(newest.name)).toBeInTheDocument();
  });

  test("the icon-only gallery control opens the currently shown event's photos", () => {
    render(<HeroCarousel />);
    clickPhotoAt(400);

    expect(
      within(carousel()).queryByText("View photos"),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: `View photos from ${second.name}` }),
    );

    const viewer = screen.getByRole("dialog", {
      name: `${second.name} photos`,
    });
    expect(
      within(viewer).getByText(`1 / ${second.photos.length}`),
    ).toBeInTheDocument();
  });

  test("gallery navigation crosses event boundaries and updates the photo count", () => {
    render(<HeroCarousel />);
    fireEvent.click(
      screen.getByRole("button", { name: `View photos from ${newest.name}` }),
    );
    const viewer = screen.getByRole("dialog", {
      name: `${newest.name} photos`,
    });
    const last = pastEvents.at(-1);

    fireEvent.click(
      within(viewer).getByRole("button", { name: "Previous photo" }),
    );
    expect(viewer).toHaveAccessibleName(`${last.name} photos`);
    expect(
      within(viewer).getByText(`${last.photos.length} / ${last.photos.length}`),
    ).toBeInTheDocument();

    fireEvent.keyDown(viewer, { key: "ArrowRight" });
    expect(viewer).toHaveAccessibleName(`${newest.name} photos`);
    expect(
      within(viewer).getByText(`1 / ${newest.photos.length}`),
    ).toBeInTheDocument();

    for (let i = 0; i < newest.photos.length; i++) {
      fireEvent.click(
        within(viewer).getByRole("button", { name: "Next photo" }),
      );
    }
    expect(viewer).toHaveAccessibleName(`${second.name} photos`);
    expect(
      within(viewer).getByText(`1 / ${second.photos.length}`),
    ).toBeInTheDocument();
  });
});
