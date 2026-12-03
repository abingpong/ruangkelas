export default function ClassSkeleton() {
  return (
    <div className="dashboard-skeleton compact-dashboard" role="status">
      <span className="sr-only">Memuat ruang kelas…</span>
      <div className="dashboard-welcome skeleton-welcome" aria-hidden="true">
        <span className="skeleton-line skeleton-title" />
        <div className="skeleton-meta">
          <span className="skeleton-line skeleton-date" />
          <span className="skeleton-line skeleton-picker" />
        </div>
      </div>
      <div className="dashboard-stats" aria-hidden="true">
        {[0, 1, 2].map(index => (
          <div key={index} className="panel skeleton-stat">
            <span className="skeleton-line skeleton-icon" />
            <span className="skeleton-line skeleton-value" />
            <span className="skeleton-line skeleton-caption" />
          </div>
        ))}
      </div>
      <div className="dashboard-cards" aria-hidden="true">
        {[0, 1].map(index => (
          <div key={index} className="panel skeleton-card">
            <span className="skeleton-line skeleton-card-title" />
            {[0, 1].map(row => (
              <div key={row} className="skeleton-row">
                <span className="skeleton-line skeleton-icon" />
                <div>
                  <span className="skeleton-line skeleton-caption" />
                  <span className="skeleton-line skeleton-date" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
