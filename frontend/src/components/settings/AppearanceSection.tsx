import React from "react";
import { useTheme } from "../../ThemeContext";
import type { ThemePreference } from "../../theme";

interface ThemeOption {
  value: ThemePreference;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const SunIcon: React.FC = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.93 4.93 1.41 1.41" />
    <path d="m17.66 17.66 1.41 1.41" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m6.34 17.66-1.41 1.41" />
    <path d="m19.07 4.93-1.41 1.41" />
  </svg>
);

const MoonIcon: React.FC = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
  </svg>
);

const MonitorIcon: React.FC = () => (
  <svg
    width="16"
    height="16"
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
);

const THEME_OPTIONS: ThemeOption[] = [
  {
    value: "light",
    label: "Light",
    description: "Warm Floral White canvas",
    icon: <SunIcon />,
  },
  {
    value: "dark",
    label: "Dark",
    description: "Deep warm charcoal",
    icon: <MoonIcon />,
  },
  {
    value: "system",
    label: "System",
    description: "Follow OS preference",
    icon: <MonitorIcon />,
  },
];

export const AppearanceSection: React.FC = () => {
  const { preference, resolvedTheme, setPreference } = useTheme();

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = THEME_OPTIONS[(index + 1) % THEME_OPTIONS.length];
      setPreference(next.value);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      const prev = THEME_OPTIONS[(index - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length];
      setPreference(prev.value);
    }
  };

  return (
    <div className="repo-card repo-card--appearance" id="appearance-settings-card">
      <div className="repo-card-header">
        <span className="repo-card-title">Appearance</span>
        <span className="appearance-active-badge">
          Active: {resolvedTheme === "dark" ? "Dark" : "Light"}
        </span>
      </div>

      <div className="appearance-body">
        <div className="appearance-copy">
          <div className="appearance-label" id="appearance-theme-label">
            Theme Preference
          </div>
          <p className="appearance-desc">
            Choose how DSA Organizer looks. Changes apply immediately and are saved locally on this device.
            {preference === "system" && (
              <>
                {" "}Currently matching your operating system ({resolvedTheme === "dark" ? "Dark" : "Light"}).
              </>
            )}
          </p>
        </div>

        <div
          className="theme-segmented-control"
          role="radiogroup"
          aria-labelledby="appearance-theme-label"
        >
          {THEME_OPTIONS.map((option, index) => {
            const isSelected = preference === option.value;
            return (
              <button
                key={option.value}
                id={`theme-option-${option.value}`}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={isSelected ? 0 : -1}
                className={`theme-option-btn ${isSelected ? "is-selected" : ""}`}
                onClick={() => setPreference(option.value)}
                onKeyDown={(e) => handleKeyDown(e, index)}
              >
                <span className="theme-option-icon">{option.icon}</span>
                <span className="theme-option-text">
                  <span className="theme-option-label">
                    {option.label}
                    {isSelected && (
                      <span className="theme-option-check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </span>
                  <span className="theme-option-sub">{option.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AppearanceSection;
