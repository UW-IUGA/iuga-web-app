import { useEffect, useRef, useState } from "react";
import useMediaQuery from "./useMediaQuery";

// Steps through `count` slides, one every `intervalMs`, wrapping around.
//
// `playing` lets the caller stop the rotation, for example while it is off
// screen. Hovering the element that receives `holdProps` also holds the current
// slide, and so does moving keyboard focus into it unless `holdOnFocus` is
// false. Visitors who prefer reduced motion get no rotation at all; `goTo`
// still moves by hand.
//
// A pause keeps the time left on the current slide, and any change of slide,
// automatic or by hand, starts the next one with the full interval.
export default function useAutoAdvance(count, { intervalMs, playing = true, holdOnFocus = true }) {
    const [index, setIndex] = useState(0);
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const autoplay = !useMediaQuery("(prefers-reduced-motion: reduce)");
    const remaining = useRef(intervalMs);
    const running = autoplay && playing && !hovered && !focused && count > 1;

    useEffect(() => {
        remaining.current = intervalMs;
    }, [index, intervalMs]);

    // A timer owns the slide change so the pace never depends on CSS events.
    useEffect(() => {
        if (!running) return undefined;
        const startedAt = performance.now();
        const timer = setTimeout(() => {
            setIndex((current) => (current + 1) % count);
        }, remaining.current);
        return () => {
            clearTimeout(timer);
            remaining.current = Math.max(0, remaining.current - (performance.now() - startedAt));
        };
    }, [running, index, count]);

    const holdProps = {
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        ...(holdOnFocus && {
            onFocus: () => setFocused(true),
            onBlur: (blurEvent) => {
                if (!blurEvent.currentTarget.contains(blurEvent.relatedTarget)) setFocused(false);
            },
        }),
    };

    return { index, goTo: setIndex, running, autoplay, holdProps };
}
