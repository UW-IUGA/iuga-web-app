/*
Purpose: Decide when a loading skeleton shows, so a quick load never flashes one and a shown skeleton is not removed at once.
Expected Request Information: isLoading, whether content is still loading; optional delay and minimum in milliseconds.
Expected Response Information: true while the skeleton should be drawn: after isLoading has lasted the delay, and until the minimum has passed since it appeared.
*/

import { useEffect, useRef, useState } from "react";

export const SKELETON_DELAY_MS = 200;
export const SKELETON_MIN_MS = 400;

export default function useDelayedSkeleton(
  isLoading,
  { delay = SKELETON_DELAY_MS, minimum = SKELETON_MIN_MS } = {},
) {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    if (isLoading) {
      if (visible) return undefined;
      const timer = setTimeout(() => {
        shownAt.current = Date.now();
        setVisible(true);
      }, delay);
      return () => clearTimeout(timer);
    }
    if (!visible) return undefined;
    const remaining = minimum - (Date.now() - shownAt.current);
    const timer = setTimeout(() => setVisible(false), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [isLoading, visible, delay, minimum]);

  return visible;
}
