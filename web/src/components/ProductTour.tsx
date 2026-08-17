import { CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type TourPlacement = "top" | "right" | "bottom" | "left" | "center";

interface TourStep {
  eyebrow: string;
  title: string;
  description: string;
  selector?: string;
  placement: TourPlacement;
  tip?: string;
}

interface ProductTourProps {
  isOpen: boolean;
  onFinish: () => void;
  onStartPractice: () => Promise<void>;
}

interface TargetBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

const VIEWPORT_PADDING = 14;
const TARGET_PADDING = 8;
const TOOLTIP_GAP = 18;

export const PRODUCT_TOUR_STEPS: TourStep[] = [
  {
    eyebrow: "Welcome to LumenCase",
    title: "Turn extracted documents into resolved cases",
    description: "This fictional CRM combines document review with human decisions, follow-up work, workflow status, and a complete audit trail.",
    placement: "center",
    tip: "Everything in this workspace is synthetic and safe to explore."
  },
  {
    eyebrow: "Queue health",
    title: "See the workload at a glance",
    description: "The dashboard separates cases that need review, active work, follow-ups, and recently resolved cases so a reviewer knows what needs attention first.",
    selector: "[data-tour='dashboard']",
    placement: "bottom",
    tip: "Recent case shortcuts open the matching case in the workspace."
  },
  {
    eyebrow: "Review queue",
    title: "Find and select a case",
    description: "Search by reference or account, narrow the list by workflow status or priority, then select a case to open its working record.",
    selector: "[data-tour='case-queue']",
    placement: "right",
    tip: "Start with LC-24017 to try the complete field-review flow."
  },
  {
    eyebrow: "Case workspace",
    title: "Understand the customer and workflow",
    description: "Each case connects a fictional account, contact, owner, due date, priority, and workflow status. Status changes are checked by backend rules.",
    selector: "[data-tour='case-summary']",
    placement: "left",
    tip: "A case cannot resolve while required fields or follow-up actions remain open."
  },
  {
    eyebrow: "Human verification",
    title: "Review the extracted values",
    description: "Confidence scores come from the mock extractor. The reviewer verifies correct values, edits uncertain ones, chooses Corrected, and can add a note before saving.",
    selector: "[data-tour='field-review']",
    placement: "left",
    tip: "The human decision—not the confidence score—becomes the recorded outcome."
  },
  {
    eyebrow: "Next steps",
    title: "Keep unfinished work moving",
    description: "Add a follow-up action, assign an owner and due date, then complete it with the checkbox. The case status changes with the remaining work.",
    selector: "[data-tour='follow-up-actions']",
    placement: "left",
    tip: "Creating an action moves the case to Follow-up required."
  },
  {
    eyebrow: "Traceability",
    title: "Every important decision leaves a trail",
    description: "The audit history records field decisions, corrections, actions, and status changes so the case tells a clear story from intake to resolution.",
    selector: "[data-tour='audit-history']",
    placement: "left",
    tip: "Next, the guide can create a safe fictional case and complete it with you step by step."
  }
];

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum));
}

function choosePlacement(
  preferred: TourStep["placement"],
  target: DOMRect,
  tooltipWidth: number,
  tooltipHeight: number
): Exclude<TourPlacement, "center"> {
  const available = {
    top: target.top - TOOLTIP_GAP - VIEWPORT_PADDING,
    right: window.innerWidth - target.right - TOOLTIP_GAP - VIEWPORT_PADDING,
    bottom: window.innerHeight - target.bottom - TOOLTIP_GAP - VIEWPORT_PADDING,
    left: target.left - TOOLTIP_GAP - VIEWPORT_PADDING
  };
  const required = { top: tooltipHeight, right: tooltipWidth, bottom: tooltipHeight, left: tooltipWidth };
  const candidates: Array<Exclude<TourPlacement, "center">> = [
    preferred === "center" ? "bottom" : preferred,
    "right",
    "left",
    "bottom",
    "top"
  ];

  return candidates.find((placement) => available[placement] >= required[placement])
    ?? candidates.reduce((best, placement) => available[placement] > available[best] ? placement : best);
}

export function ProductTour({ isOpen, onFinish, onStartPractice }: ProductTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [isStartingPractice, setIsStartingPractice] = useState(false);
  const [practiceStartError, setPracticeStartError] = useState<string>();
  const [targetBox, setTargetBox] = useState<TargetBox | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<CSSProperties>({});
  const [resolvedPlacement, setResolvedPlacement] = useState<TourPlacement>("center");
  const tooltipRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedElement = useRef<HTMLElement | null>(null);
  const step = PRODUCT_TOUR_STEPS[stepIndex];
  const isLastStep = stepIndex === PRODUCT_TOUR_STEPS.length - 1;

  const updateLayout = useCallback(() => {
    const tooltip = tooltipRef.current;
    if (!tooltip) return;

    const tooltipWidth = tooltip.offsetWidth || Math.min(380, window.innerWidth - VIEWPORT_PADDING * 2);
    const tooltipHeight = tooltip.offsetHeight || 260;
    const target = step.selector ? document.querySelector<HTMLElement>(step.selector) : null;

    if (!target) {
      setTargetBox(null);
      setResolvedPlacement("center");
      setTooltipStyle({
        left: clamp((window.innerWidth - tooltipWidth) / 2, VIEWPORT_PADDING, window.innerWidth - tooltipWidth - VIEWPORT_PADDING),
        top: clamp((window.innerHeight - tooltipHeight) / 2, VIEWPORT_PADDING, window.innerHeight - tooltipHeight - VIEWPORT_PADDING)
      });
      return;
    }

    const rect = target.getBoundingClientRect();
    const placement = choosePlacement(step.placement, rect, tooltipWidth, tooltipHeight);
    const maxLeft = window.innerWidth - tooltipWidth - VIEWPORT_PADDING;
    const maxTop = window.innerHeight - tooltipHeight - VIEWPORT_PADDING;
    let left = rect.left + (rect.width - tooltipWidth) / 2;
    let top = rect.top + (rect.height - tooltipHeight) / 2;

    if (placement === "top") top = rect.top - tooltipHeight - TOOLTIP_GAP;
    if (placement === "right") left = rect.right + TOOLTIP_GAP;
    if (placement === "bottom") top = rect.bottom + TOOLTIP_GAP;
    if (placement === "left") left = rect.left - tooltipWidth - TOOLTIP_GAP;

    setResolvedPlacement(placement);
    setTargetBox({
      top: clamp(rect.top - TARGET_PADDING, VIEWPORT_PADDING / 2, window.innerHeight - VIEWPORT_PADDING / 2),
      left: clamp(rect.left - TARGET_PADDING, VIEWPORT_PADDING / 2, window.innerWidth - VIEWPORT_PADDING / 2),
      width: Math.min(rect.width + TARGET_PADDING * 2, window.innerWidth - VIEWPORT_PADDING),
      height: Math.min(rect.height + TARGET_PADDING * 2, window.innerHeight - VIEWPORT_PADDING)
    });
    setTooltipStyle({
      left: clamp(left, VIEWPORT_PADDING, maxLeft),
      top: clamp(top, VIEWPORT_PADDING, maxTop)
    });
  }, [step]);

  useEffect(() => {
    if (!isOpen) return;

    previouslyFocusedElement.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setStepIndex(0);
    setIsStartingPractice(false);
    setPracticeStartError(undefined);
    return () => previouslyFocusedElement.current?.focus();
  }, [isOpen]);

  const startPractice = async () => {
    setIsStartingPractice(true);
    setPracticeStartError(undefined);
    try {
      await onStartPractice();
    } catch {
      setPracticeStartError("The practice case could not be prepared. Check the API and try again.");
    } finally {
      setIsStartingPractice(false);
    }
  };

  useLayoutEffect(() => {
    if (!isOpen) return;

    const target = step.selector ? document.querySelector<HTMLElement>(step.selector) : null;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    target?.scrollIntoView?.({ behavior: reduceMotion ? "auto" : "smooth", block: "center", inline: "nearest" });
    updateLayout();

    const settleTimer = window.setTimeout(updateLayout, 360);
    window.addEventListener("resize", updateLayout);
    window.addEventListener("scroll", updateLayout, true);

    return () => {
      window.clearTimeout(settleTimer);
      window.removeEventListener("resize", updateLayout);
      window.removeEventListener("scroll", updateLayout, true);
    };
  }, [isOpen, step, updateLayout]);

  useEffect(() => {
    if (!isOpen) return;

    tooltipRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onFinish();
      if (event.key === "ArrowRight" && !isLastStep) setStepIndex((current) => current + 1);
      if (event.key === "ArrowLeft" && stepIndex > 0) setStepIndex((current) => current - 1);
      if (event.key === "Tab") {
        const focusableButtons = Array.from(tooltipRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
        const firstButton = focusableButtons[0];
        const lastButton = focusableButtons[focusableButtons.length - 1];
        if (!firstButton || !lastButton) return;

        if (event.shiftKey && (document.activeElement === firstButton || document.activeElement === tooltipRef.current)) {
          event.preventDefault();
          lastButton.focus();
        } else if (!event.shiftKey && document.activeElement === lastButton) {
          event.preventDefault();
          firstButton.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLastStep, isOpen, onFinish, stepIndex]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div className="product-tour" aria-live="polite">
      <div className={`tour-backdrop ${targetBox ? "" : "dimmed"}`} aria-hidden="true" />
      {targetBox && <div className="tour-target" style={targetBox} aria-hidden="true" />}
      <div
        className="tour-tooltip"
        data-placement={resolvedPlacement}
        style={tooltipStyle}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-description"
        tabIndex={-1}
        ref={tooltipRef}
      >
        <div className="tour-meta">
          <span>{step.eyebrow}</span>
          <span>{stepIndex + 1} of {PRODUCT_TOUR_STEPS.length}</span>
        </div>
        <h2 id="tour-title">{step.title}</h2>
        <p id="tour-description">{step.description}</p>
        {stepIndex === 0 && (
          <div className="tour-flow" aria-label="LumenCase workflow">
            <span>Open case</span><b>→</b><span>Review fields</span><b>→</b><span>Follow up</span><b>→</b><span>Resolve</span>
          </div>
        )}
        {step.tip && <div className="tour-tip"><span aria-hidden="true">✦</span><p>{step.tip}</p></div>}
        {practiceStartError && <p className="tour-start-error" role="alert">{practiceStartError}</p>}
        <div className="tour-progress" aria-label={`Tour step ${stepIndex + 1} of ${PRODUCT_TOUR_STEPS.length}`}>
          {PRODUCT_TOUR_STEPS.map((tourStep, index) => (
            <span className={index === stepIndex ? "active" : index < stepIndex ? "complete" : ""} key={tourStep.title} />
          ))}
        </div>
        <div className="tour-actions">
          <button className="tour-skip" type="button" onClick={onFinish}>{isLastStep ? "Explore on my own" : "Skip tour"}</button>
          <div>
            {stepIndex > 0 && <button className="tour-back" type="button" onClick={() => setStepIndex((current) => current - 1)}>Back</button>}
            <button
              className="tour-next"
              type="button"
              disabled={isStartingPractice}
              onClick={() => isLastStep ? void startPractice() : setStepIndex((current) => current + 1)}
            >
              {isLastStep ? isStartingPractice ? "Preparing…" : "Start guided practice" : <>Next <span aria-hidden="true">→</span></>}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
