import React from "react";

interface FloatingLabelInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  type?: string;
  placeholder?: string;
  ariaLabel?: string;
}

export const FloatingLabelInput: React.FC<FloatingLabelInputProps> = ({
  id,
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  autoFocus = false,
  type = "text",
  placeholder,
  ariaLabel,
}) => {
  const isFilled = value.length > 0;

  return (
    <div className="floating-field" data-filled={isFilled ? "true" : "false"}>
      <input
        id={id}
        type={type}
        className="floating-field__input"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-label={ariaLabel || label}
        aria-required={required || undefined}
      />
      <label className="floating-field__label" htmlFor={id}>
        {label.split("").map((ch, idx) => (
          <span
            key={idx}
            className="floating-field__char"
            style={{ transitionDelay: `${Math.min(idx * 22, 220)}ms` }}
          >
            {ch === " " ? "\u00A0" : ch}
          </span>
        ))}
        {required && <span className="floating-field__required">*</span>}
      </label>
    </div>
  );
};

export default FloatingLabelInput;
