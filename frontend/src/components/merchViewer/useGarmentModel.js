import { useEffect, useRef, useState } from "react";
import useMediaQuery from "../../hooks/useMediaQuery";

const HINT_DELAY_MS = 600;

function whenSeen(element, options, onSeen) {
    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        onSeen();
    }, options);
    observer.observe(element);
    return observer;
}

/*
 * @behavior Loads a garment's 3D drawing into `hostRef` as it comes near the screen. Nothing loads for a visitor
 *           who asked for less motion, and a drawing that fails or is lost leaves isReady false.
 * @param model — a garment's `model` entry from garments.js; leave it out for a product with none
 * @param hasHint — turn the piece a little once on touch screens, where no hover shows that it can turn
 * @returns { modelRef, isReady } — modelRef holds the drawing's controls while isReady is true
 */
export default function useGarmentModel({ hostRef, model, hasHint }) {
    const modelRef = useRef(null);
    const [isReady, setIsReady] = useState(false);
    const wantsLessMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

    useEffect(() => {
        if (!model || wantsLessMotion || typeof IntersectionObserver === "undefined") return undefined;
        const host = hostRef.current;
        let isGone = false;
        let hintTimer;
        let hintObserver;

        const discard = () => {
            modelRef.current?.destroy();
            modelRef.current = null;
            setIsReady(false);
        };

        const start = async () => {
            try {
                const { createGarmentRenderer } = await import("./garmentRenderer");
                const drawing = await createGarmentRenderer({ host, model, onLost: discard });
                if (isGone) {
                    drawing.destroy();
                    return;
                }
                modelRef.current = drawing;
                setIsReady(true);
            } catch (error) {
                console.warn("Showing the product photo instead of the 3D garment.", error);
                return;
            }
            if (!hasHint || !window.matchMedia("(hover: none)").matches) return;
            hintObserver = whenSeen(host, { threshold: 0.9 }, () => {
                hintTimer = setTimeout(() => modelRef.current?.hint(), HINT_DELAY_MS);
            });
        };

        const nearbyObserver = whenSeen(host, { rootMargin: "300px" }, start);
        return () => {
            isGone = true;
            nearbyObserver.disconnect();
            hintObserver?.disconnect();
            clearTimeout(hintTimer);
            discard();
        };
    }, [hostRef, model, wantsLessMotion, hasHint]);

    return { modelRef, isReady };
}
