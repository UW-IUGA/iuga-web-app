/*
Purpose: One short bar per slide of an auto-advancing carousel. Bars before the
         current slide are full, and the current one fills over the slide's time.

Expected Request Information:
- count, index: how many slides there are and which one is showing.
- durationMs: how long a slide shows; the current bar fills over this time.
- running: false freezes the current bar where it is.
- animated: false shows no filling bar (reduced motion: nothing rotates).
- className: optional, for the caller's sizing and placement.

Expected Response Information:
- Decoration only, hidden from assistive technology; the carousel itself
  announces its position.
*/

function ProgressSteps({ count, index, durationMs, running, animated, className = "" }) {
    return (
        <span className={`progressSteps ${className}`.trim()} aria-hidden="true">
            {Array.from({ length: count }, (_, position) => (
                <span key={position} className={position < index ? "isDone" : undefined}>
                    {position === index && animated && (
                        <span
                            key={index}
                            className="progressSteps__fill"
                            style={{
                                animationDuration: `${durationMs}ms`,
                                animationPlayState: running ? "running" : "paused",
                            }}
                        />
                    )}
                </span>
            ))}
        </span>
    );
}

export default ProgressSteps;
