import type { JWT } from "next-auth/jwt";
import {
  API_CENTER_OK,
  type ApiCenterLogin,
  type ApiCenterResult,
} from "@/types/api/center";

/**
 * Server-side sign-in, refresh and logout against DID SPF Web API Center
 * (docs/API-CENTER-MAPPING.md §2.1). Officer accounts only. Never logs a
 * token or a response body.
 */

const url = (path: string) =>
  `${(process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "")}${path}`;

async function post<T>(
  path: string,
  body: unknown,
  accessToken?: string,
): Promise<ApiCenterResult<T> | null> {
  const res = await fetch(url(path), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json().catch(() => null)) as ApiCenterResult<T> | null;
}

/** The token set, or null for a wrong username/password or any other refusal. */
export async function loginOfficer(
  username: string,
  password: string,
): Promise<ApiCenterLogin | null> {
  const result = await post<ApiCenterLogin>("/api/v1/officer/auth/login", {
    username,
    password,
  });
  return result?.status_code === API_CENTER_OK && result.data?.access_token
    ? result.data
    : null;
}

/** epoch seconds the access token stops working */
export const expiresAtOf = (login: Pick<ApiCenterLogin, "expire_in">) =>
  Math.floor(Date.now() / 1000) + (login.expire_in || 300);

/**
 * New tokens for a password session. The swagger documents no response for
 * /auth/refresh; it is read as a `LoginResponse`, like the login.
 */
export async function refreshOfficerToken(token: JWT): Promise<JWT> {
  try {
    if (!token.refreshToken) throw new Error("no refresh token");
    const result = await post<ApiCenterLogin>("/api/v1/auth/refresh", {
      refresh_token: token.refreshToken,
    });
    const data = result?.status_code === API_CENTER_OK ? result.data : null;
    if (!data?.access_token) throw new Error("refresh refused");
    return {
      ...token,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || token.refreshToken,
      expiresAt: expiresAtOf(data),
      error: undefined,
    };
  } catch (error) {
    console.warn("[api-center] token refresh failed:", (error as Error).message);
    return { ...token, error: "RefreshAccessTokenError" };
  }
}

/** Ends the API Center session; a failure only means it expires on its own. */
export async function logoutOfficer(token: JWT): Promise<void> {
  if (!token.refreshToken) return;
  await post("/api/v1/auth/logout", { refresh_token: token.refreshToken }, token.accessToken).catch(
    () => null,
  );
}
