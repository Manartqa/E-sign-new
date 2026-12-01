import type {
  ApiCenterChangePassword,
  ApiCenterLogonLog,
  ApiCenterLogonSearch,
  ApiCenterPage,
  ApiCenterPermissions,
  ApiCenterProfile,
  ApiCenterProfileUpdate,
  ApiCenterResult,
} from "@/types/api/center";
import { mainClient } from "./client";

/*
 * DID SPF Web API Center — browser calls (Bearer from the session, via
 * mainClient). NEXT_PUBLIC_API_BASE_URL is API Center's base, e.g.
 * https://did.smartalliance.co.th/didapicenter. Sign-in, refresh and logout
 * run on the server: lib/api-center-auth.ts.
 */

export const getOfficerProfileApi = () =>
  mainClient.get<ApiCenterResult<ApiCenterProfile>>("/api/v1/officer/user/profile");

export const updateOfficerProfileApi = (body: ApiCenterProfileUpdate) =>
  mainClient.patch<ApiCenterResult<ApiCenterProfile>>("/api/v1/officer/user/profile", body);

export const getOfficerPermissionsApi = () =>
  mainClient.get<ApiCenterResult<ApiCenterPermissions>>("/api/v1/officer/auth/permission");

export const changeOfficerPasswordApi = (body: ApiCenterChangePassword) =>
  mainClient.post<ApiCenterResult<unknown>>("/api/v1/auth/change-password", body);

export const searchLogonLogsApi = (body: ApiCenterLogonSearch) =>
  mainClient.post<ApiCenterResult<ApiCenterPage<ApiCenterLogonLog>>>(
    "/api/v1/officer/log-logon/search",
    body,
  );
