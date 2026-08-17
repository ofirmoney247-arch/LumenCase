import { useCallback, useEffect, useRef, useState } from "react";

export const PRODUCT_TOUR_STORAGE_KEY = "lumencase.product-tour.v1";

function hasCompletedTour() {
  try {
    return window.localStorage.getItem(PRODUCT_TOUR_STORAGE_KEY) === "complete";
  } catch {
    return false;
  }
}

function rememberCompletedTour() {
  try {
    window.localStorage.setItem(PRODUCT_TOUR_STORAGE_KEY, "complete");
  } catch {
    // The tour still works when storage is unavailable; it simply cannot remember dismissal.
  }
}

export function useProductTour(isWorkspaceReady: boolean) {
  const [isTourOpen, setIsTourOpen] = useState(false);
  const checkedFirstVisit = useRef(false);

  useEffect(() => {
    if (!isWorkspaceReady || checkedFirstVisit.current) return;

    checkedFirstVisit.current = true;
    if (!hasCompletedTour()) setIsTourOpen(true);
  }, [isWorkspaceReady]);

  const startTour = useCallback(() => setIsTourOpen(true), []);
  const finishTour = useCallback(() => {
    rememberCompletedTour();
    setIsTourOpen(false);
  }, []);

  return { isTourOpen, startTour, finishTour };
}
