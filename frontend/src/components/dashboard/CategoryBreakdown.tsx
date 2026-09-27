import React from "react";

interface CategoryBreakdownProps {
  categoryCounts: Record<string, number>;
  mostPracticed: [string, number][];
  leastPracticed: [string, number][];
  onSelectCategory?: (category: string) => void;
}

export const CategoryBreakdown: React.FC<CategoryBreakdownProps> = ({
  categoryCounts,
  mostPracticed,
  leastPracticed,
  onSelectCategory,
}) => {
  // Sort all categories: count descending, then alphabetical
  const allCategories = Object.entries(categoryCounts).sort((a, b) => {
    if (b[1] !== a[1]) {
      return b[1] - a[1];
    }
    return a[0].localeCompare(b[0]);
  });

  return (
    <div className="dashboard-panel category-panel">
      <div className="panel-header">
        <h3 className="panel-title">CATEGORIES</h3>
        <span className="panel-badge">{allCategories.length} Categories</span>
      </div>

      {/* Highlights Box */}
      <div className="category-highlights">
        <div className="highlight-section">
          <div className="highlight-label">Most Practiced</div>
          <div className="highlight-tags">
            {mostPracticed.length > 0 ? (
              mostPracticed.map(([cat, count]) => (
                <button
                  key={cat}
                  type="button"
                  className="category-tag most-tag clickable-tag"
                  onClick={() => onSelectCategory?.(cat)}
                  title={`View problems in ${cat}`}
                >
                  <span className="cat-name">{cat}</span>
                  <span className="cat-count">{count}</span>
                </button>
              ))
            ) : (
              <span className="empty-subtext">No categories recorded</span>
            )}
          </div>
        </div>

        <div className="highlight-section">
          <div className="highlight-label">Less Practiced</div>
          <div className="highlight-tags">
            {leastPracticed.length > 0 ? (
              leastPracticed.map(([cat, count]) => (
                <button
                  key={cat}
                  type="button"
                  className="category-tag least-tag clickable-tag"
                  onClick={() => onSelectCategory?.(cat)}
                  title={`View problems in ${cat}`}
                >
                  <span className="cat-name">{cat}</span>
                  <span className="cat-count">{count}</span>
                </button>
              ))
            ) : (
              <span className="empty-subtext">No categories recorded</span>
            )}
          </div>
        </div>
      </div>

      {/* All Categories Table */}
      <div className="panel-subheader">All Categories Breakdown</div>
      <div className="category-table-wrapper">
        <table className="compact-table category-table">
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Primary Category</th>
              <th style={{ textAlign: "right", width: "70px" }}>Count</th>
            </tr>
          </thead>
          <tbody>
            {allCategories.length > 0 ? (
              allCategories.map(([cat, count]) => (
                <tr
                  key={cat}
                  className="clickable-category-row"
                  onClick={() => onSelectCategory?.(cat)}
                  title={`Click to view problems in ${cat}`}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectCategory?.(cat);
                    }
                  }}
                >
                  <td className="category-cell">
                    <span className="category-name-link">{cat}</span>
                  </td>
                  <td className="count-cell" style={{ textAlign: "right" }}>
                    <span className="count-pill">{count}</span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={2} className="empty-cell">
                  No category data available
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
