import React, { useId } from "react";
import type { ResolvedTheme, ThemePreference } from "../../theme";

interface ThemeToggleProps {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  onChange: (next: ThemePreference) => void;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  preference,
  resolvedTheme,
  onChange,
}) => {
  const inputId = useId();
  const isDark = resolvedTheme === "dark";
  const isSystem = preference === "system";

  const handleToggleChange = () => {
    onChange(isDark ? "light" : "dark");
  };

  return (
    <div className="ui-theme-controls">
      <div className="ui-theme-row">
        <label
          htmlFor={inputId}
          className="ui-theme-switch"
          title={`Switch to ${isDark ? "Light" : "Dark"} mode`}
        >
          <input
            id={inputId}
            type="checkbox"
            role="switch"
            className="ui-theme-switch__input"
            checked={isDark}
            onChange={handleToggleChange}
            aria-label={isDark ? "Dark mode enabled; switch to Light mode" : "Light mode enabled; switch to Dark mode"}
          />
          <svg
            className="ui-theme-switch__svg"
            viewBox="0 0 78 36"
            aria-hidden="true"
          >
            <rect className="ui-theme-switch__bg" x="0.5" y="0.5" width="77" height="35" rx="17.5" />

            {/* Day cloud */}
            <path
              className="ui-theme-switch__cloud"
              d="M52 24h11a4 4 0 0 0 .3-8 5.2 5.2 0 0 0-9.9-1.4A3.5 3.5 0 0 0 52 24Z"
            />

            {/* Night stars */}
            <g className="ui-theme-switch__stars">
              <circle cx="15" cy="12" r="1.4" />
              <circle cx="24" cy="9.5" r="1" />
              <circle cx="20" cy="20" r="1.2" />
              <circle cx="31" cy="16" r="1.5" />
              <circle cx="14" cy="25" r="0.9" />
            </g>

            {/* Sliding knob with Sun / Moon */}
            <g className="ui-theme-switch__knob">
              <circle className="ui-theme-switch__sun" cx="15" cy="15" r="11" />
              <path
                className="ui-theme-switch__moon"
                d="M17.8 6.4a9.2 9.2 0 1 0 6.8 14.3 7.5 7.5 0 0 1-6.8-14.3Z"
              />
            </g>
          </svg>
        </label>

        <div className="ui-theme-mode-summary">
          <span className="ui-theme-mode-title">
            {isDark ? "Dark Mode" : "Light Mode"}
          </span>
          <span className="ui-theme-mode-sub">
            {isSystem
              ? `Following OS (${isDark ? "Dark" : "Light"})`
              : "Manual override"}
          </span>
        </div>
      </div>

      <button
        id="theme-option-system"
        type="button"
        className={`ui-theme-system-btn ${isSystem ? "is-active" : ""}`}
        onClick={() => onChange("system")}
        aria-pressed={isSystem}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect width="20" height="14" x="2" y="3" rx="2" />
          <line x1="8" x2="16" y1="21" y2="21" />
          <line x1="12" x2="12" y1="17" y2="21" />
        </svg>
        <span>
          {isSystem ? "System Theme Active" : "Follow System Theme"}
        </span>
      </button>
    </div>
  );
};

export default ThemeToggle;
