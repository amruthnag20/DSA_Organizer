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
  // Total distinct categories count (underlying data preserved)
  const totalCategories = Object.keys(categoryCounts).length;

  return (
    <div className="dashboard-panel category-panel home-categories-panel">
      <div className="panel-header">
        <h3 className="panel-title">CATEGORIES</h3>
        <span className="panel-badge">{totalCategories} Categories</span>
      </div>

      {/* Highlights Only: Most Practiced & Less Practiced */}
      <div className="category-highlights home-category-highlights">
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
    </div>
  );
};
