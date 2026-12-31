import React from "react";

interface AddProblemButtonProps {
  id?: string;
  label?: string;
  onClick: () => void;
  disabled?: boolean;
}

export const AddProblemButton: React.FC<AddProblemButtonProps> = ({
  id,
  label = "Add New Problem",
  onClick,
  disabled = false,
}) => {
  return (
    <button
      id={id}
      type="button"
      className="add-problem-button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      <span className="add-problem-button__icon-wrap" aria-hidden="true">
        <svg
          className="add-problem-button__svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </svg>
      </span>
      <span className="add-problem-button__label">{label}</span>
    </button>
  );
};

export default AddProblemButton;
