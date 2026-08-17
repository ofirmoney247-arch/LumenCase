import { CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CaseDetail } from "../api/types";

type CoachPlacement = "top" | "right" | "bottom" | "left" | "center";
type PracticeStepId = "intro" | "return" | "invoice-number" | "invoice-date" | "total" | "create-action" | "complete-action" | "resolve" | "complete";

interface PracticeGuideProps {
  practiceCaseId: string;
  reviewCase: CaseDetail | null;
  onReturnToCase: () => void;
  onRestart: () => Promise<void>;
  onExit: () => void;
}

interface PracticeStep {
  id: PracticeStepId;
  eyebrow: string;
  title: string;
  description: string;
  selector?: string;
  placement: CoachPlacement;
  progress?: number;
  actionHint?: string;
}

interface TargetBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

const EXPECTED_TOTAL = "₪ 4,680.00";
const VIEWPORT_PADDING = 14;
const TARGET_PADDING = 7;
const TOOLTIP_GAP = 18;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum));
}

function valuesMatch(actual: string, expected: string) {
  return actual.replace(/[\s,]/g, "") === expected.replace(/[\s,]/g, "");
}

function choosePlacement(
  preferred: CoachPlacement,
  target: DOMRect,
  tooltipWidth: number,
  tooltipHeight: number
): Exclude<CoachPlacement, "center"> {
  const available = {
    top: target.top - TOOLTIP_GAP - VIEWPORT_PADDING,
    right: window.innerWidth - target.right - TOOLTIP_GAP - VIEWPORT_PADDING,
    bottom: window.innerHeight - target.bottom - TOOLTIP_GAP - VIEWPORT_PADDING,
    left: target.left - TOOLTIP_GAP - VIEWPORT_PADDING
  };
  const required = { top: tooltipHeight, right: tooltipWidth, bottom: tooltipHeight, left: tooltipWidth };
  const candidates: Array<Exclude<CoachPlacement, "center">> = [
    preferred === "center" ? "bottom" : preferred,
    "right",
    "left",
    "bottom",
    "top"
  ];

  return candidates.find((placement) => available[placement] >= required[placement])
    ?? candidates.reduce((best, placement) => available[placement] > available[best] ? placement : best);
}

function getPracticeStep(hasStarted: boolean, practiceCaseId: string, reviewCase: CaseDetail | null): PracticeStep {
  if (!hasStarted) {
    return {
      id: "intro",
      eyebrow: "Hands-on chapter",
      title: "Let’s review one fictional case together",
      description: "I created LC-GUIDE for Bluebird Event Studio. You will make six real decisions while I point to the next control and wait for the API to confirm each step.",
      placement: "center"
    };
  }

  if (!reviewCase || reviewCase.id !== practiceCaseId) {
    return {
      id: "return",
      eyebrow: "Practice paused",
      title: "Return to LC-GUIDE",
      description: "The guided case is still safe and ready. Return to it to continue from the exact step you reached.",
      placement: "center"
    };
  }

  const fields = reviewCase.documents.flatMap((document) => document.fields);
  const invoiceNumber = fields.find((field) => field.label === "Invoice number");
  const invoiceDate = fields.find((field) => field.label === "Invoice date");
  const total = fields.find((field) => field.label === "Total amount");

  if (!invoiceNumber || !invoiceDate || !total) {
    return {
      id: "return",
      eyebrow: "Practice needs a reset",
      title: "Prepare the fictional case again",
      description: "The expected practice fields are not available. Resetting recreates only LC-GUIDE and does not touch the other demo cases.",
      placement: "center"
    };
  }

  if (invoiceNumber.decision === "Pending") {
    return {
      id: "invoice-number",
      eyebrow: "Step 1 of 6 · Verify",
      title: "Confirm the invoice number",
      description: "The extractor is 99% confident and BES-1042 matches our fictional source. Keep Verified selected and click Review.",
      selector: "[data-practice-field='Invoice number']",
      placement: "left",
      progress: 1,
      actionHint: "Click Review on Invoice number"
    };
  }

  if (invoiceDate.decision === "Pending") {
    return {
      id: "invoice-date",
      eyebrow: "Step 2 of 6 · Verify",
      title: "Confirm the invoice date",
      description: "This high-confidence date also matches the fictional document. Keep Verified selected and record the decision.",
      selector: "[data-practice-field='Invoice date']",
      placement: "left",
      progress: 2,
      actionHint: "Click Review on Invoice date"
    };
  }

  if (total.decision !== "Corrected" || !valuesMatch(total.displayValue, EXPECTED_TOTAL)) {
    return {
      id: "total",
      eyebrow: "Step 3 of 6 · Correct",
      title: "Fix the low-confidence total",
      description: `The fictional source shows ${EXPECTED_TOTAL}, not ₪ 4,860.00. Replace the value, choose Corrected, and click Review.`,
      selector: "[data-practice-field='Total amount']",
      placement: "left",
      progress: 3,
      actionHint: `Enter ${EXPECTED_TOTAL} · choose Corrected · click Review`
    };
  }

  const action = reviewCase.followUpActions[0];
  if (!action) {
    return {
      id: "create-action",
      eyebrow: "Step 4 of 6 · Follow up",
      title: "Create the prepared next step",
      description: "I filled a safe example asking finance to confirm the corrected total. Review the draft and click Add action to save it.",
      selector: "[data-practice='action-form'], [data-tour='follow-up-actions']",
      placement: "left",
      progress: 4,
      actionHint: "Click Add action"
    };
  }

  if (action.status === "Open") {
    return {
      id: "complete-action",
      eyebrow: "Step 5 of 6 · Complete",
      title: "Close the follow-up",
      description: "Imagine that finance confirmed the corrected amount. Click the checkbox beside the action to complete it and move the case forward.",
      selector: "[data-practice='action-checkbox']",
      placement: "left",
      progress: 5,
      actionHint: "Click the action checkbox"
    };
  }

  if (reviewCase.status !== "Resolved") {
    return {
      id: "resolve",
      eyebrow: "Step 6 of 6 · Resolve",
      title: "Resolve the finished case",
      description: "Every required field is reviewed and no action remains open. Choose Resolved, then click Update status.",
      selector: "[data-practice='status-editor']",
      placement: "left",
      progress: 6,
      actionHint: "Choose Resolved · click Update status"
    };
  }

  return {
    id: "complete",
    eyebrow: "Practice complete",
    title: "You finished a real workflow",
    description: "You verified extracted data, corrected an uncertain value, managed follow-up work, resolved the case, and produced an audit trail through the real API.",
    selector: "[data-tour='audit-history']",
    placement: "top",
    progress: 6
  };
}

export function PracticeGuide({ practiceCaseId, reviewCase, onReturnToCase, onRestart, onExit }: PracticeGuideProps) {
  const [hasStarted, setHasStarted] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string>();
  const [targetBox, setTargetBox] = useState<TargetBox | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<CSSProperties>({});
  const [resolvedPlacement, setResolvedPlacement] = useState<CoachPlacement>("center");
  const tooltipRef = useRef<HTMLElement>(null);
  const step = useMemo(
    () => getPracticeStep(hasStarted, practiceCaseId, reviewCase),
    [hasStarted, practiceCaseId, reviewCase]
  );

  const updateLayout = useCallback(() => {
    const tooltip = tooltipRef.current;
    if (!tooltip) return;

    const tooltipWidth = tooltip.offsetWidth || Math.min(360, window.innerWidth - VIEWPORT_PADDING * 2);
    const tooltipHeight = tooltip.offsetHeight || 250;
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
      left: clamp(left, VIEWPORT_PADDING, window.innerWidth - tooltipWidth - VIEWPORT_PADDING),
      top: clamp(top, VIEWPORT_PADDING, window.innerHeight - tooltipHeight - VIEWPORT_PADDING)
    });
  }, [step]);

  useLayoutEffect(() => {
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
  }, [step, updateLayout]);

  useEffect(() => {
    if (!step.selector) tooltipRef.current?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onExit();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onExit, step]);

  const restart = async () => {
    setIsRestarting(true);
    setRestartError(undefined);
    try {
      await onRestart();
      setHasStarted(true);
    } catch {
      setRestartError("The practice case could not be reset. Check the API and try again.");
    } finally {
      setIsRestarting(false);
    }
  };

  return createPortal(
    <div className="practice-guide-layer" aria-live="polite">
      {!targetBox && <div className="practice-backdrop" aria-hidden="true" />}
      {targetBox && <div className="practice-target" style={targetBox} aria-hidden="true" />}
      <section
        className="tour-tooltip practice-coach"
        data-placement={resolvedPlacement}
        data-practice-step={step.id}
        style={tooltipStyle}
        role="dialog"
        aria-modal={targetBox ? undefined : true}
        aria-labelledby="practice-title"
        aria-describedby="practice-description"
        tabIndex={-1}
        ref={tooltipRef}
      >
        <div className="tour-meta"><span>{step.eyebrow}</span><span>LC-GUIDE</span></div>
        {step.id === "complete" && <span className="practice-complete-mark" aria-hidden="true">✓</span>}
        <h2 id="practice-title">{step.title}</h2>
        <p id="practice-description">{step.description}</p>

        {step.id === "intro" && (
          <div className="practice-scenario">
            <div><span>Account</span><strong>Bluebird Event Studio</strong></div>
            <div><span>Document</span><strong>Equipment invoice</strong></div>
            <div><span>Your role</span><strong>Human reviewer</strong></div>
          </div>
        )}

        {step.actionHint && <div className="practice-task"><span aria-hidden="true" /><div><small>Your next action</small><strong>{step.actionHint}</strong></div></div>}
        {restartError && <p className="tour-start-error" role="alert">{restartError}</p>}

        {step.progress && (
          <div className="tour-progress practice-progress" aria-label={`Practice step ${step.progress} of 6`}>
            {[1, 2, 3, 4, 5, 6].map((progressStep) => (
              <span
                className={step.id === "complete" || progressStep < (step.progress ?? 0) ? "complete" : progressStep === step.progress ? "active" : ""}
                key={progressStep}
              />
            ))}
          </div>
        )}

        <div className="practice-actions">
          <button className="tour-skip" type="button" onClick={onExit}>{step.id === "complete" ? "Close guide" : "Exit practice"}</button>
          {step.id === "intro" && <button className="tour-next" type="button" onClick={() => setHasStarted(true)}>Begin together <span aria-hidden="true">→</span></button>}
          {step.id === "return" && (
            <div>
              <button className="tour-back" type="button" disabled={isRestarting} onClick={() => void restart()}>{isRestarting ? "Resetting…" : "Reset case"}</button>
              <button className="tour-next" type="button" onClick={onReturnToCase}>Return to case</button>
            </div>
          )}
          {step.id === "complete" && (
            <div>
              <button className="tour-back" type="button" disabled={isRestarting} onClick={() => void restart()}>{isRestarting ? "Resetting…" : "Practice again"}</button>
              <button className="tour-next" type="button" onClick={onExit}>Finish</button>
            </div>
          )}
          {step.progress && step.id !== "complete" && <span className="practice-waiting"><i /> Waiting for your action</span>}
        </div>
      </section>
    </div>,
    document.body
  );
}
