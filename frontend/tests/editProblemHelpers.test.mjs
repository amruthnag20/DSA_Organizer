import test from "node:test";
import assert from "node:assert/strict";
import {
  addTokenUnique,
  formatTokenList,
  normalizeImportanceValue,
  parseTokenList,
  removeTokenAt,
  validateEditMetadata,
} from "../src/components/dashboard/editProblemHelpers.ts";

test("parseTokenList splits, trims, and deduplicates case-insensitively", () => {
  assert.deepEqual(
    parseTokenList("Interview, Revision, interview, , Must-Do "),
    ["Interview", "Revision", "Must-Do"]
  );
  assert.deepEqual(parseTokenList(""), []);
  assert.deepEqual(parseTokenList(null), []);
});

test("addTokenUnique and removeTokenAt manage chips without duplicates", () => {
  let tokens = ["Arrays", "Hashing"];
  tokens = addTokenUnique(tokens, "hashing");
  assert.deepEqual(tokens, ["Arrays", "Hashing"]);

  tokens = addTokenUnique(tokens, " Two Pointer ");
  assert.deepEqual(tokens, ["Arrays", "Hashing", "Two Pointer"]);

  tokens = removeTokenAt(tokens, "HASHING");
  assert.deepEqual(tokens, ["Arrays", "Two Pointer"]);

  assert.equal(formatTokenList(tokens), "Arrays, Two Pointer");
});

test("normalizeImportanceValue handles valid and missing importance", () => {
  assert.equal(normalizeImportanceValue(4), 4);
  assert.equal(normalizeImportanceValue("5"), 5);
  assert.equal(normalizeImportanceValue(""), 0);
  assert.equal(normalizeImportanceValue(undefined), 0);
  assert.equal(normalizeImportanceValue(99), 0);
});

test("validateEditMetadata validates platform, category safety, and importance", () => {
  assert.equal(
    validateEditMetadata({ platform: "LeetCode", customPlatform: "", category: "Arrays", importance: 3 }),
    null
  );
  assert.match(
    validateEditMetadata({ platform: "Other", customPlatform: "   ", category: "Arrays", importance: 3 }) || "",
    /custom platform/i
  );
  assert.match(
    validateEditMetadata({ platform: "LeetCode", customPlatform: "", category: "../Escape", importance: 3 }) || "",
    /traversal/i
  );
  assert.match(
    validateEditMetadata({ platform: "LeetCode", customPlatform: "", category: "Bad*Name", importance: 3 }) || "",
    /forbidden/i
  );
});
