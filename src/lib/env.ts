/** Flip NEXT_PUBLIC_USE_MOCK to false to call the real backend (API Center). */
export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== "false";

/**
 * The parts of the app API Center can serve today (docs/API-CENTER-MAPPING.md).
 * With NEXT_PUBLIC_USE_MOCK=false these call API Center; every other part keeps
 * its mock until API Center has the endpoints — add it here when it does.
 */
const ON_API_CENTER = ["auth", "profile", "logonLogs"] as const;

export type BackendFeature =
  | (typeof ON_API_CENTER)[number]
  | "applications"
  | "signing"
  | "notifications"
  | "reports"
  | "changeLogs"
  | "master"
  | "users"
  | "roles"
  | "signingWorkflows";

/** true when this feature runs on its mock */
export const isMocked = (feature: BackendFeature): boolean =>
  USE_MOCK || !(ON_API_CENTER as readonly string[]).includes(feature);
