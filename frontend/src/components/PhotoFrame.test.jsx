import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import PhotoFrame from "./PhotoFrame";

const photos = [
    { src: "one.jpg", alt: "First photo" },
    { src: "two.jpg", alt: "Second photo" },
    { src: "three.jpg", alt: "Third photo" },
];

// jsdom has no layout, so the photo is given a 400px-wide box starting at x=100.
const clickPhotoAt = (clientX) => {
    const stage = document.querySelector(".photoFrame__stage");
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue({ left: 100, width: 400 });
    fireEvent.click(stage, { clientX });
};

describe("PhotoFrame without arrows", () => {
    test("leaves out the arrow buttons", () => {
        render(<PhotoFrame photos={photos} index={1} onIndexChange={vi.fn()} showArrows={false} />);

        expect(screen.queryByRole("button", { name: /previous|next/i })).not.toBeInTheDocument();
    });

    test("a click on either half of the photo goes forward", () => {
        const onIndexChange = vi.fn();
        render(<PhotoFrame photos={photos} index={1} onIndexChange={onIndexChange} showArrows={false} />);

        clickPhotoAt(150);
        clickPhotoAt(450);

        expect(onIndexChange.mock.calls).toEqual([[2], [2]]);
    });
});
