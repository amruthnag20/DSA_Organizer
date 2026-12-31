import React, { useMemo } from "react";

interface SearchInputProps {
  id?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder?: string;
  ariaLabel?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  id = "search-query-input",
  inputRef,
  value,
  onChange,
  onClear,
  placeholder = "Search problem title, platform, concepts, tags and more...",
  ariaLabel = "Search problems",
}) => {
  const isMac = useMemo(() => {
    if (typeof navigator === "undefined") return false;
    return /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || "");
  }, []);

  return (
    <div className="search-trigger">
      <svg
        className="search-trigger__icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>

      <input
        ref={inputRef}
        id={id}
        className="search-trigger__input"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
      />

      <div className="search-trigger__controls">
        {value && (
          <button
            type="button"
            className="search-trigger__clear"
            onClick={onClear}
            aria-label="Clear search query"
            title="Clear search"
          >
            ×
          </button>
        )}
        <kbd
          className="search-trigger__kbd"
          aria-hidden="true"
          title={isMac ? "Press Command+K to focus search" : "Press Ctrl+K to focus search"}
        >
          {isMac ? "⌘K" : "Ctrl K"}
        </kbd>
      </div>
    </div>
  );
};

export default SearchInput;
