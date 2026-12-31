export function parseTokenList(raw?: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const part of raw.split(",")) {
    const clean = part.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tokens.push(clean);
  }
  return tokens;
}

export function addTokenUnique(tokens: string[], value: string): string[] {
  const clean = value.trim();
  if (!clean) return tokens;
  const key = clean.toLowerCase();
  if (tokens.some((t) => t.toLowerCase() === key)) {
    return tokens;
  }
  return [...tokens, clean];
}

export function removeTokenAt(tokens: string[], target: string): string[] {
  const key = target.toLowerCase();
  return tokens.filter((t) => t.toLowerCase() !== key);
}

export function formatTokenList(tokens: string[]): string {
  return parseTokenList(tokens.join(", ")).join(", ");
}

export function normalizeImportanceValue(raw?: string | number | null): number {
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 1 && n <= 5) {
    return Math.round(n);
  }
  return 0; // 0 means unset / missing
}

export function validateEditMetadata(input: {
  platform: string;
  customPlatform: string;
  category: string;
  importance: number;
}): string | null {
  const effectivePlatform =
    input.platform === "Other" ? input.customPlatform.trim() : input.platform.trim();
  if (!effectivePlatform) {
    return input.platform === "Other"
      ? "Please specify the custom platform name."
      : "Platform is required.";
  }

  const cleanCat = input.category.trim();
  if (!cleanCat) {
    return "Primary category is required.";
  }
  if (cleanCat.includes("..") || cleanCat.includes("/") || cleanCat.includes("\\")) {
    return "Invalid category: path traversal or path separators are not permitted.";
  }
  if (/[<>:"|?*]/.test(cleanCat)) {
    return "Invalid category: contains forbidden characters.";
  }

  if (input.importance !== 0 && (input.importance < 1 || input.importance > 5)) {
    return "Importance must be between 1 and 5.";
  }

  return null;
}
