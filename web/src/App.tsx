import { useCallback, useEffect, useState } from "react";
import { ApiError, getCase, getCases, getDashboard, resetPracticeCase } from "./api/client";
import type { CaseDetail, CaseFilters, CaseListItem, Dashboard as DashboardData } from "./api/types";
import { CaseDetail as CaseDetailPanel } from "./components/CaseDetail";
import { CaseList } from "./components/CaseList";
import { Dashboard } from "./components/Dashboard";
import { PracticeGuide } from "./components/PracticeGuide";
import { ProductTour } from "./components/ProductTour";
import { useProductTour } from "./hooks/useProductTour";

const initialFilters: CaseFilters = { query: "", status: "All", priority: "All" };

export function App() {
  const [filters, setFilters] = useState<CaseFilters>(initialFilters);
  const [dashboard, setDashboard] = useState<DashboardData>();
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>();
  const [selectedCase, setSelectedCase] = useState<CaseDetail | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string>();
  const [detailError, setDetailError] = useState<string>();
  const [practiceCaseId, setPracticeCaseId] = useState<string>();
  const [isPracticeActive, setIsPracticeActive] = useState(false);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(undefined);
    try {
      const [nextDashboard, nextCases] = await Promise.all([getDashboard(), getCases(filters)]);
      setDashboard(nextDashboard);
      setCases(nextCases);
    } catch (cause) {
      setOverviewError(cause instanceof ApiError ? cause.message : "Could not load the review queue.");
      setCases([]);
    } finally {
      setOverviewLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (cases.length === 0) {
      setSelectedCaseId(undefined);
      return;
    }

    if (!selectedCaseId || !cases.some((reviewCase) => reviewCase.id === selectedCaseId)) {
      setSelectedCaseId(cases[0].id);
    }
  }, [cases, selectedCaseId]);

  useEffect(() => {
    if (!selectedCaseId) {
      setSelectedCase(null);
      return;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError(undefined);
    void getCase(selectedCaseId)
      .then((reviewCase) => {
        if (!cancelled) setSelectedCase(reviewCase);
      })
      .catch((cause) => {
        if (!cancelled) setDetailError(cause instanceof ApiError ? cause.message : "Could not load the case.");
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => { cancelled = true; };
  }, [selectedCaseId]);

  const handleCaseChanged = (reviewCase: CaseDetail) => {
    setSelectedCase(reviewCase);
    void loadOverview();
  };

  const currentCase = selectedCase?.id === selectedCaseId ? selectedCase : null;
  const tourReady = Boolean(dashboard && currentCase && !overviewLoading && !detailLoading && !overviewError && !detailError);
  const { isTourOpen, startTour, finishTour } = useProductTour(tourReady);

  const preparePracticeCase = useCallback(async () => {
    const practiceCase = await resetPracticeCase();
    const [nextDashboard, nextCases] = await Promise.all([getDashboard(), getCases(initialFilters)]);
    setFilters(initialFilters);
    setDashboard(nextDashboard);
    setCases(nextCases);
    setSelectedCaseId(practiceCase.id);
    setSelectedCase(practiceCase);
    setOverviewError(undefined);
    setDetailError(undefined);
    setPracticeCaseId(practiceCase.id);
    setIsPracticeActive(true);
  }, []);

  const beginGuidedPractice = useCallback(async () => {
    await preparePracticeCase();
    finishTour();
  }, [finishTour, preparePracticeCase]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="LumenCase home"><span className="brand-mark">L</span><span>Lumen<span>Case</span></span></a>
        <div className="topbar-copy"><span>Document review CRM</span><small>Fictional portfolio project · synthetic data only</small></div>
        <button
          className="tour-launch-button"
          type="button"
          onClick={startTour}
          disabled={!tourReady || isPracticeActive}
          title={isPracticeActive ? "Finish or exit the guided practice first" : tourReady ? "Replay the guided product tour" : "The tour is available when the workspace finishes loading"}
        >
          <span aria-hidden="true">?</span>
          Tour
        </button>
        <button className="refresh-button" onClick={() => void loadOverview()} disabled={overviewLoading}>{overviewLoading ? "Refreshing…" : "Refresh"}</button>
      </header>

      {overviewError && <div className="app-error" role="alert"><strong>Backend unavailable.</strong><span>{overviewError}</span><button onClick={() => void loadOverview()}>Try again</button></div>}

      {dashboard && <Dashboard dashboard={dashboard} onSelectCase={setSelectedCaseId} />}

      <div className="workspace-grid">
        <CaseList
          cases={cases}
          filters={filters}
          selectedCaseId={selectedCaseId}
          isLoading={overviewLoading}
          onFiltersChange={setFilters}
          onSelectCase={setSelectedCaseId}
        />
        <CaseDetailPanel
          reviewCase={currentCase}
          isLoading={detailLoading}
          error={detailError}
          isPracticeMode={isPracticeActive && currentCase?.id === practiceCaseId}
          onCaseChanged={handleCaseChanged}
        />
      </div>
      <ProductTour isOpen={isTourOpen} onFinish={finishTour} onStartPractice={beginGuidedPractice} />
      {isPracticeActive && practiceCaseId && (
        <PracticeGuide
          practiceCaseId={practiceCaseId}
          reviewCase={currentCase}
          onReturnToCase={() => setSelectedCaseId(practiceCaseId)}
          onRestart={preparePracticeCase}
          onExit={() => setIsPracticeActive(false)}
        />
      )}
    </main>
  );
}
