/**
 * DID SPF Web API Center v1 — shapes copied from its swagger
 * (`/didapicenter/swagger/v1/swagger.json`, read 2026-12-01). Only the
 * endpoints this app calls today; see docs/API-CENTER-MAPPING.md.
 */

/** `status_code` of a successful call */
export const API_CENTER_OK = "000";

/** Every API Center response is wrapped in this. */
export interface ApiCenterResult<T> {
  /** "000" = success */
  status_code: string | null;
  /** on error, the text to show the user as is */
  message: string | null;
  data: T | null;
}

export interface ApiCenterPage<T> {
  list: T[];
  total: number;
}

/** `UserLogin` */
export interface ApiCenterUser {
  user_id: string;
  username: string;
  user_logon: string;
  display_name: string;
  role_no: number;
  role_name: string;
  id_card_no: string;
  first_logon: boolean;
  register_type: number;
  trader_id: number;
  trader_name: string;
}

/** `LoginResponse` — POST /api/v1/officer/auth/login (and, presumably, /auth/refresh) */
export interface ApiCenterLogin {
  access_token: string;
  refresh_token: string;
  token_type: string;
  /** seconds */
  expire_in: number;
  expire_at: string;
  user: ApiCenterUser;
}

/** `PermissionResult` — one menu of GET /api/v1/officer/auth/permission */
export interface ApiCenterMenu {
  /** legacy program code, e.g. "RQ01" */
  program_code: string;
  program_name: string;
  actions: { action_code: string; action_name: string }[];
}

/** `PermissionResponse` */
export interface ApiCenterPermissions {
  menus: ApiCenterMenu[];
}

/**
 * GET /api/v1/officer/user/profile — the swagger gives no response schema.
 * These are the fields its own PATCH body (`UserProfileOfficerUpdateRequest`)
 * names; anything else is unknown until API Center documents it.
 */
export interface ApiCenterProfile {
  username?: string | null;
  email_address?: string | null;
  phone_no?: string | null;
  id_card_no?: string | null;
}

/** `UserProfileOfficerUpdateRequest` — PATCH /api/v1/officer/user/profile */
export type ApiCenterProfileUpdate = Pick<
  ApiCenterProfile,
  "username" | "email_address" | "phone_no"
>;

/** `ChangePasswordRequest` — POST /api/v1/auth/change-password */
export interface ApiCenterChangePassword {
  old_password: string;
  new_password: string;
}

/** `LogLogonSearchRequest` — POST /api/v1/officer/log-logon/search */
export interface ApiCenterLogonSearch {
  /** required, "YYYY-MM-DD" */
  date_from: string;
  /** required, "YYYY-MM-DD" */
  date_to: string;
  /** "" = all · "Success" · "Fail" */
  status: "" | "Success" | "Fail";
}

/** `LogLogonSearchResponse` */
export interface ApiCenterLogonLog {
  /** ISO */
  create_date: string;
  create_date_str: string;
  user_logon: string;
  /** เข้าสู่ระบบ / ออกจากระบบ */
  action: string;
  /** สำเร็จ / ล้มเหลว */
  status: string;
  /** ปกติ / SSO */
  auth_method: string;
  ip_address: string;
  user_agent: string;
  /** เจ้าหน้าที่ / ผู้ประกอบการ */
  system_type: string;
  /** why it failed */
  message: string | null;
}
