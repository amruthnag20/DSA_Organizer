import React from "react";
import { useTheme } from "../../ThemeContext";
import { ThemeToggle } from "../ui/ThemeToggle";

export const AppearanceSection: React.FC = () => {
  const { preference, resolvedTheme, setPreference } = useTheme();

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

        <ThemeToggle preference={preference} resolvedTheme={resolvedTheme} onChange={setPreference} />
      </div>
    </div>
  );
};

export default AppearanceSection;
