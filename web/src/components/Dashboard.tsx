import type { Dashboard as DashboardData } from "../api/types";
import { StatusPill } from "./StatusPill";

interface DashboardProps {
  dashboard: DashboardData;
  onSelectCase: (caseId: string) => void;
}

export function Dashboard({ dashboard, onSelectCase }: DashboardProps) {
  const metrics = [
    { label: "Needs review", value: dashboard.needsReviewCount, tone: "amber", hint: "Document checks waiting" },
    { label: "In progress", value: dashboard.inProgressCount, tone: "blue", hint: "Active reviewer work" },
    { label: "Follow-up", value: dashboard.followUpRequiredCount, tone: "violet", hint: "Open next steps" },
    { label: "Resolved this week", value: dashboard.resolvedThisWeekCount, tone: "green", hint: "Closed with a trail" }
  ];

  return (
    <section className="dashboard-section" aria-label="Queue health">
      <div className="section-heading compact-heading">
        <div>
          <p className="eyebrow">Review operations</p>
          <h2>Today’s queue</h2>
        </div>
        <span className="live-indicator">Synthetic demo workspace</span>
      </div>

      <div className="metric-grid" data-tour="dashboard">
        {metrics.map((metric) => (
          <article className={`metric-card ${metric.tone}`} key={metric.label}>
            <p>{metric.label}</p>
            <strong>{metric.value}</strong>
            <span>{metric.hint}</span>
          </article>
        ))}
      </div>

      <div className="recent-strip">
        <div>
          <p className="eyebrow">Recent activity</p>
          <h3>Cases that need attention</h3>
        </div>
        <div className="recent-case-list">
          {dashboard.recentCases.slice(0, 3).map((reviewCase) => (
            <button className="recent-case" key={reviewCase.id} onClick={() => onSelectCase(reviewCase.id)}>
              <span>
                <b>{reviewCase.reference}</b>
                <small>{reviewCase.accountName}</small>
              </span>
              <StatusPill status={reviewCase.status} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
