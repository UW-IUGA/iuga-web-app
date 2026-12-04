import { useEffect, useState } from "react";

// Whether any part of the element is on screen, kept current as the page scrolls.
// True where IntersectionObserver is missing (jsdom), so the element behaves as visible.
export default function useOnScreen(ref) {
    const [onScreen, setOnScreen] = useState(true);

    useEffect(() => {
        const node = ref.current;
        if (!node || typeof IntersectionObserver === "undefined") return undefined;

        const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
        observer.observe(node);
        return () => observer.disconnect();
    }, [ref]);

    return onScreen;
}
