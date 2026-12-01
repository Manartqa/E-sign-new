import { SIGNING_METHOD, type SigningMethod } from "@/types/app/signers";

/**
 * Situations the mock backend never produces on its own, switched on from
 * localStorage so an e2e test or a developer can walk them — the same idea as
 * MOCK_AGENT_STORAGE_KEY. Unset (or no storage) = the mock's usual behaviour.
 * Only read while USE_MOCK.
 */

/** overrides the signed-in officer's วิธีลงลายเซ็นต์, e.g. "CERTIFICATE_FILE" */
export const MOCK_SIGNING_METHOD_KEY = "mock-signing-method";

/** JSON `{ [requestId]: message }` — a decision on those requests fails with that message */
export const MOCK_FAILING_REQUESTS_KEY = "mock-failing-requests";

export const MOCK_CERTIFICATE_FILE_NAME = "mock-officer.p12";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Both mock officers sign with the USB token, so the server-certificate dialog
 * is reachable only through this.
 */
export function readMockSigningMethod(): SigningMethod | null {
  const value = read(MOCK_SIGNING_METHOD_KEY);
  return Object.values(SIGNING_METHOD).find((method) => method === value) ?? null;
}

/**
 * The backend's refusal for this request, if one is set. The mock otherwise
 * accepts every decision, so a batch with failed rows needs this.
 */
export function readMockFailure(id: string): string | null {
  try {
    const failures = JSON.parse(read(MOCK_FAILING_REQUESTS_KEY) ?? "{}");
    return typeof failures?.[id] === "string" ? failures[id] : null;
  } catch {
    return null;
  }
}
