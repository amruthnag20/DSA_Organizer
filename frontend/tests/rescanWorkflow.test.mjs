import test from "node:test";
import assert from "node:assert/strict";
import { rescanAndRefreshDashboard } from "../src/rescanWorkflow.ts";

const ok = (data) => ({ id: "test", ok: true, data, error: null });

test("rescan refreshes the dashboard and returns its actual current data", async () => {
  const dashboard = { success: true, total_problems: 7 };
  const scanResult = { success: true, total_problems: 6, problems: [] };
  const calls = [];
  const result = await rescanAndRefreshDashboard(
    "repo",
    async (path) => {
      calls.push(["scan", path]);
      return ok(scanResult);
    },
    async (path) => {
      calls.push(["refresh", path]);
      return ok(dashboard);
    },
  );

  assert.deepEqual(calls, [["scan", "repo"], ["refresh", "repo"]]);
  assert.deepEqual(result, { status: "success", dashboard, scanResult });
});

test("scan failure is returned honestly and does not report refreshed data", async () => {
  let refreshed = false;
  const result = await rescanAndRefreshDashboard(
    "repo",
    async () => ({ ...ok({ success: false, error: "Repository is unavailable" }), ok: true }),
    async () => {
      refreshed = true;
      return ok({ success: true, total_problems: 0 });
    },
  );

  assert.deepEqual(result, { status: "scan-failed", error: "Repository is unavailable" });
  assert.equal(refreshed, false);
});

test("dashboard refresh failure is distinct from scan failure", async () => {
  const result = await rescanAndRefreshDashboard(
    "repo",
    async () => ok({ success: true, total_problems: 6 }),
    async () => ({ ...ok({ success: false, error: "Refresh unavailable" }), ok: true }),
  );

  assert.deepEqual(result, { status: "refresh-failed", error: "Refresh unavailable" });
});
