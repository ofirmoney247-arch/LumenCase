import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CaseListItem } from "../api/types";
import { CaseList } from "./CaseList";

const exampleCase: CaseListItem = {
  id: "case-1",
  reference: "LC-24017",
  title: "Verify supplier invoice details",
  accountName: "Aster & Finch Logistics",
  contactName: "Adina Levy",
  status: "NeedsReview",
  priority: "High",
  ownerName: "Maya Cohen",
  dueAtUtc: "2026-08-18T12:00:00Z",
  pendingFieldCount: 3,
  openActionCount: 0
};

describe("CaseList", () =>
{
  it("selects a case and sends filter changes to its parent", () =>
  {
    const onSelectCase = vi.fn();
    const onFiltersChange = vi.fn();

    render(
      <CaseList
        cases={[exampleCase]}
        filters={{ query: "", status: "All", priority: "All" }}
        isLoading={false}
        onSelectCase={onSelectCase}
        onFiltersChange={onFiltersChange}
      />
    );

    fireEvent.click(screen.getByText("Verify supplier invoice details"));
    expect(onSelectCase).toHaveBeenCalledWith("case-1");

    fireEvent.change(screen.getByPlaceholderText("Search reference or account"), { target: { value: "aster" } });
    expect(onFiltersChange).toHaveBeenCalledWith({ query: "aster", status: "All", priority: "All" });
  });
});
