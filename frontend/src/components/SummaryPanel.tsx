export interface InningsSummary {
  matchId: string;
  cycle: number;
  innings: number;
  endSeq: number;
  highlights: string[];
  createdAt?: string;
}

interface Props {
  summaries: InningsSummary[];
  loading?: boolean;
  error?: string;
}

export default function SummaryPanel({
  summaries,
  loading = false,
  error = ""
}: Props) {

  return (
    <section
      className="panel summary-panel"
      aria-labelledby="summary-heading"
    >
      <div className="section-heading">
        <h2 id="summary-heading">
          ✦ AI Innings Summary
        </h2>
      </div>

      {loading && (
        <p className="empty-state">
          Loading innings summaries...
        </p>
      )}

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && summaries.length === 0 && (
        <p className="empty-state">
          Highlights will appear when an innings ends.
        </p>
      )}

      <div aria-live="polite">
        {summaries.map((summary) => (
          <article
            className="innings-summary"
            key={`${summary.cycle}-${summary.innings}`}
          >
            <div className="summary-meta">
              <strong>Innings {summary.innings}</strong>

              <span>
                Match cycle {summary.cycle}
              </span>
            </div>

            <ul className="summary-highlights">
              {summary.highlights.map((highlight, index) => (
                <li key={index}>
                  {highlight}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}