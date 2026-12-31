import React from "react";

export type StatusAlertVariant = "info" | "warning" | "attention" | "error" | "ok";

interface StatusAlertProps {
  variant: StatusAlertVariant;
  children: React.ReactNode;
  className?: string;
}

export const StatusAlert: React.FC<StatusAlertProps> = ({
  variant,
  children,
  className = "",
}) => {
  const role = variant === "error" || variant === "warning" ? "alert" : "status";

  return (
    <div role={role} className={`status-alert status-alert--${variant} ${className}`.trim()}>
      <svg
        className="status-alert__icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {variant === "ok" ? (
          <>
            <circle cx="12" cy="12" r="10" />
            <path d="m9 12 2 2 4-4" />
          </>
        ) : variant === "warning" || variant === "attention" ? (
          <>
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
            <line x1="12" x2="12" y1="9" y2="13" />
            <line x1="12" x2="12.01" y1="17" y2="17" />
          </>
        ) : variant === "error" ? (
          <>
            <circle cx="12" cy="12" r="10" />
            <line x1="15" x2="9" y1="9" y2="15" />
            <line x1="9" x2="15" y1="9" y2="15" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="16" y2="12" />
            <line x1="12" x2="12.01" y1="8" y2="8" />
          </>
        )}
      </svg>
      <div className="status-alert__content">{children}</div>
    </div>
  );
};

export default StatusAlert;
