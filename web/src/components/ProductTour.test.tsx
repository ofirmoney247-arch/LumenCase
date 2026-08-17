import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRODUCT_TOUR_STORAGE_KEY, useProductTour } from "../hooks/useProductTour";
import { ProductTour } from "./ProductTour";

function TourStateHarness({ ready = true }: { ready?: boolean }) {
  const { isTourOpen, startTour, finishTour } = useProductTour(ready);

  return (
    <>
      <button onClick={startTour}>Replay tour</button>
      <button onClick={finishTour}>Finish stored tour</button>
      {isTourOpen && <span>Tour is open</span>}
    </>
  );
}

describe("ProductTour", () => {
  beforeEach(() => window.localStorage.clear());

  it("moves forward and backward through the guided workflow", () => {
    const onFinish = vi.fn();
    const onStartPractice = vi.fn().mockResolvedValue(undefined);
    render(
      <>
        <div data-tour="dashboard">Dashboard target</div>
        <ProductTour isOpen onFinish={onFinish} onStartPractice={onStartPractice} />
      </>
    );

    expect(screen.getByRole("dialog")).toHaveTextContent("Turn extracted documents into resolved cases");
    const firstNextButton = screen.getByRole("button", { name: /next/i });

    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(firstNextButton).toHaveFocus();

    fireEvent.click(firstNextButton);
    expect(screen.getByRole("dialog")).toHaveTextContent("See the workload at a glance");

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Turn extracted documents into resolved cases");

    fireEvent.click(screen.getByRole("button", { name: "Skip tour" }));
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it("opens once for a first visit, remembers dismissal, and still supports replay", () => {
    const firstVisit = render(<TourStateHarness />);
    expect(screen.getByText("Tour is open")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Finish stored tour" }));
    expect(screen.queryByText("Tour is open")).not.toBeInTheDocument();
    expect(window.localStorage.getItem(PRODUCT_TOUR_STORAGE_KEY)).toBe("complete");

    firstVisit.unmount();
    render(<TourStateHarness />);
    expect(screen.queryByText("Tour is open")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Replay tour" }));
    expect(screen.getByText("Tour is open")).toBeInTheDocument();
  });

  it("hands the final explanation step to the guided practice", async () => {
    const onStartPractice = vi.fn().mockResolvedValue(undefined);
    render(<ProductTour isOpen onFinish={vi.fn()} onStartPractice={onStartPractice} />);

    for (let step = 1; step < 7; step += 1) {
      fireEvent.click(screen.getByRole("button", { name: /next/i }));
    }

    fireEvent.click(screen.getByRole("button", { name: "Start guided practice" }));
    await waitFor(() => expect(onStartPractice).toHaveBeenCalledOnce());
  });
});
