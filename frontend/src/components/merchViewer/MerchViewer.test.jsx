import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MerchViewer from "./MerchViewer";

const hoodie = { sku: "info-hoodie", name: "Hoodie", image: "hoodie.png" };
const tote = { sku: "info-tote-bag", name: "Tote Bag", image: "tote.png" };

const showBack = () => screen.getByRole("button", { name: "Show the back of the Hoodie" });
const showFront = () => screen.getByRole("button", { name: "Show the front of the Hoodie" });
const visiblePhoto = () => screen.getByRole("img").getAttribute("alt");

// jsdom's pointer events carry no pointer details, so these add them.
function point(target, type, clientX, { pointerId = 1, pointerType = "touch", buttons = 1 } = {}) {
    const event = new MouseEvent(type, { bubbles: true, clientX, buttons });
    Object.defineProperties(event, {
        pointerId: { value: pointerId },
        pointerType: { value: pointerType },
        isPrimary: { value: pointerId === 1 },
    });
    fireEvent(target, event);
}

function drag(target, from, to, { ends = "pointerup" } = {}) {
    point(target, "pointerdown", from);
    point(target, "pointermove", to);
    point(target, ends, to, { buttons: 0 });
}

beforeEach(() => {
    Element.prototype.setPointerCapture = vi.fn();
});

afterEach(() => {
    delete Element.prototype.setPointerCapture;
});

describe("turning with the product photos", () => {
    test("a click shows the other side and names the next one", () => {
        render(<MerchViewer product={hoodie} />);
        expect(visiblePhoto()).toMatch(/hoodie, front/i);

        fireEvent.click(showBack());
        expect(visiblePhoto()).toMatch(/hoodie, back/i);

        fireEvent.click(showFront());
        expect(visiblePhoto()).toMatch(/hoodie, front/i);
    });

    test("the keyboard can reach and use the control", () => {
        render(<MerchViewer product={hoodie} />);
        userEvent.tab();
        expect(showBack()).toHaveFocus();
        act(() => userEvent.keyboard("{enter}"));
        expect(showFront()).toHaveFocus();
    });

    test("a swipe turns the piece once, even though a click follows it", () => {
        render(<MerchViewer product={hoodie} />);
        const control = showBack();
        drag(control, 200, 100);
        fireEvent.click(control, { detail: 1 });
        expect(visiblePhoto()).toMatch(/back/i);
    });

    test("the keyboard still works after a swipe that no click follows", () => {
        render(<MerchViewer product={hoodie} />);
        drag(showBack(), 200, 100);
        fireEvent.click(showFront(), { detail: 0 });
        expect(visiblePhoto()).toMatch(/front/i);
    });

    test.each([
        ["too short", 200, 180, "pointerup"],
        ["taken over by scrolling", 200, 100, "pointercancel"],
    ])("a swipe that is %s leaves the same side showing", (_reason, from, to, ends) => {
        render(<MerchViewer product={hoodie} />);
        drag(showBack(), from, to, { ends });
        expect(visiblePhoto()).toMatch(/front/i);
    });

    test("a second finger does not interrupt a swipe", () => {
        render(<MerchViewer product={hoodie} />);
        const control = showBack();
        const secondFinger = { pointerId: 2 };
        point(control, "pointerdown", 200);
        point(control, "pointermove", 100);
        point(control, "pointerdown", 150, secondFinger);
        point(control, "pointerup", 150, { ...secondFinger, buttons: 0 });
        point(control, "pointerup", 100, { buttons: 0 });
        expect(visiblePhoto()).toMatch(/back/i);
    });

    test("a mouse released outside the piece does not turn it on the way back", () => {
        render(<MerchViewer product={hoodie} />);
        const control = showBack();
        const mouse = { pointerType: "mouse" };
        point(control, "pointerdown", 200, mouse);
        point(control, "pointermove", 100, { ...mouse, buttons: 0 });
        point(control, "pointerup", 100, { ...mouse, buttons: 0 });
        expect(visiblePhoto()).toMatch(/front/i);
    });

    test("a piece with no back photo offers no control", () => {
        render(<MerchViewer product={tote} />);
        expect(visiblePhoto()).toMatch(/canvas tote/i);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    test("a product with no recorded views shows its plain photo", () => {
        render(<MerchViewer product={{ sku: "info-hat", name: "Hat", image: "hat.png" }} />);
        expect(screen.getByRole("img", { name: "Hat" })).toHaveAttribute("src", "hat.png");
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
});
