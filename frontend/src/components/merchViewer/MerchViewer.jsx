/*
Purpose: Show one piece of merch that a visitor can turn from front to back. The piece is drawn in 3D when the
         browser and the visitor allow it, and shown with its product photos when they do not.

Expected Request Information:
- product: { sku, name, image }. A SKU missing from garments.js shows its plain photo.
- hasHint: turn the piece a little once on touch screens. Set it on one piece per page.
*/
import { useEffect, useRef, useState } from "react";
import { garments } from "./garments";
import useGarmentModel from "./useGarmentModel";

// Every product photo is this wide; the views in garments.js are measured against it.
const PHOTO_WIDTH = 1080;
// Smaller movements are a shaky tap, not a drag.
const TAP_SLOP = 8;
const TURN_DISTANCE = 40;

function GarmentPhoto({ image, view, isShown }) {
    const fit = view.w >= view.h ? { width: "82%" } : { height: "82%" };

    return (
        <div className="merchViewer__photo" data-shown={isShown} aria-hidden={!isShown}>
            <div className="merchViewer__crop" style={{ ...fit, aspectRatio: `${view.w} / ${view.h}` }}>
                <img
                    src={image}
                    alt={view.alt}
                    decoding="async"
                    style={{
                        width: `${(PHOTO_WIDTH / view.w) * 100}%`,
                        left: `${(-view.x / view.w) * 100}%`,
                        top: `${(-view.y / view.h) * 100}%`,
                    }}
                />
            </div>
        </div>
    );
}

function Garment({ product, garment, hasHint }) {
    const { front, back } = garment.views;
    const canTurn = Boolean(back);
    const [turns, setTurns] = useState(0);
    const isBack = turns % 2 !== 0;
    const hostRef = useRef(null);
    const pressStart = useRef(null);
    const wasDragged = useRef(false);
    const { modelRef, isReady } = useGarmentModel({ hostRef, model: garment.model, hasHint: canTurn && hasHint });

    useEffect(() => {
        if (isReady) modelRef.current?.turnTo(turns);
    }, [isReady, turns, modelRef]);

    const release = (event) => {
        if (!event.isPrimary) return;
        const start = pressStart.current;
        pressStart.current = null;
        if (start === null || !wasDragged.current) return;
        const distance = event.type === "pointercancel" ? 0 : event.clientX - start;
        if (Math.abs(distance) > TURN_DISTANCE) setTurns(turns + Math.sign(distance));
        else modelRef.current?.turnTo(turns);
        if (event.pointerType !== "mouse") modelRef.current?.rest();
    };

    const pointerHandlers = {
        onPointerDown: (event) => {
            if (!event.isPrimary) return;
            wasDragged.current = false;
            if (canTurn && event.button === 0) pressStart.current = event.clientX;
        },
        onPointerMove: (event) => {
            if (!event.isPrimary) return;
            // A button released outside the piece never reports its release here.
            if (event.buttons === 0) pressStart.current = null;
            const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
            if (pressStart.current !== null) {
                const distance = event.clientX - pressStart.current;
                if (!wasDragged.current && Math.abs(distance) < TAP_SLOP) return;
                if (!wasDragged.current) event.currentTarget.setPointerCapture(event.pointerId);
                wasDragged.current = true;
                modelRef.current?.dragBy((distance / width) * Math.PI);
            } else if (event.pointerType === "mouse") {
                modelRef.current?.follow(
                    ((event.clientX - left) / width) * 2 - 1,
                    ((event.clientY - top) / height) * 2 - 1,
                );
            }
        },
        onPointerUp: release,
        onPointerCancel: release,
        onPointerLeave: (event) => {
            if (event.pointerType === "mouse") modelRef.current?.rest();
        },
    };

    const handleClick = (event) => {
        // A drag has already turned the piece by the time its click arrives. Keyboard clicks have a detail of 0.
        const endsDrag = wasDragged.current && event.detail !== 0;
        wasDragged.current = false;
        if (!endsDrag) setTurns(turns + 1);
    };

    return (
        <div className="merchViewer" data-modeled={isReady} {...(canTurn ? {} : pointerHandlers)}>
            <GarmentPhoto image={product.image} view={front} isShown={!isBack} />
            {canTurn && <GarmentPhoto image={product.image} view={back} isShown={isBack} />}
            <div className="merchViewer__model" ref={hostRef} aria-hidden="true" />
            {canTurn && (
                <>
                    <span className="merchViewer__sides" aria-hidden="true">
                        <span data-current={!isBack} />
                        <span data-current={isBack} />
                    </span>
                    <button
                        type="button"
                        className="merchViewer__turn"
                        aria-label={`Show the ${isBack ? "front" : "back"} of the ${product.name}`}
                        onClick={handleClick}
                        {...pointerHandlers}
                    />
                </>
            )}
        </div>
    );
}

export default function MerchViewer({ product, hasHint = false }) {
    const garment = garments[product.sku];
    if (garment) return <Garment product={product} garment={garment} hasHint={hasHint} />;

    return (
        <div className="merchViewer">
            <img className="merchViewer__plainPhoto" src={product.image} alt={product.name} decoding="async" />
        </div>
    );
}
