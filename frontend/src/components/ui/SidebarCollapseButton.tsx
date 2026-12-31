import React from "react";

interface SidebarCollapseButtonProps {
  id?: string;
  isCollapsed: boolean;
  onClick: () => void;
}

export const SidebarCollapseButton: React.FC<SidebarCollapseButtonProps> = ({
  id = "sidebar-toggle-btn",
  isCollapsed,
  onClick,
}) => {
  const label = isCollapsed ? "Expand sidebar" : "Collapse sidebar";

  const arrowIcon = (
    <svg
      className="sidebar-collapse-button__svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );

  return (
    <button
      id={id}
      type="button"
      className={`sidebar-collapse-button ${isCollapsed ? "sidebar-collapse-button--collapsed" : ""}`}
      onClick={onClick}
      title={`${label} (Ctrl+B)`}
      aria-label={label}
      aria-expanded={!isCollapsed}
    >
      <span className="sidebar-collapse-button__track" aria-hidden="true">
        <span className="sidebar-collapse-button__icon">{arrowIcon}</span>
        <span className="sidebar-collapse-button__icon">{arrowIcon}</span>
      </span>
    </button>
  );
};

export default SidebarCollapseButton;
