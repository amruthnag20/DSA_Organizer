import type { BridgeResponse, DashboardStats, ScanResult } from "./bridge";

export type RescanOutcome =
  | { status: "success"; dashboard: DashboardStats; scanResult: ScanResult }
  | { status: "scan-failed"; error: string }
  | { status: "refresh-failed"; error: string };

/** Run the repository scan, then refresh the dashboard from authoritative data. */
export async function rescanAndRefreshDashboard(
  repoPath: string | undefined,
  scan: (path?: string) => Promise<BridgeResponse<ScanResult>>,
  refresh: (path?: string) => Promise<BridgeResponse<DashboardStats>>,
): Promise<RescanOutcome> {
  const scanResponse = await scan(repoPath);
  if (!scanResponse.ok || !scanResponse.data?.success) {
    return {
      status: "scan-failed",
      error:
        scanResponse.error ||
        scanResponse.data?.error ||
        "Rescan failed. Check configured repository path.",
    };
  }

  const statsResponse = await refresh(repoPath);
  if (!statsResponse.ok || !statsResponse.data?.success) {
    return {
      status: "refresh-failed",
      error:
        statsResponse.error ||
        statsResponse.data?.error ||
        "Dashboard data could not be refreshed.",
    };
  }

  return {
    status: "success",
    dashboard: statsResponse.data,
    scanResult: scanResponse.data,
  };
}
