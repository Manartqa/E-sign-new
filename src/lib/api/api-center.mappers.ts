import dayjs from "dayjs";
import {
  API_CENTER_OK,
  type ApiCenterLogonLog,
  type ApiCenterLogonSearch,
  type ApiCenterMenu,
  type ApiCenterResult,
} from "@/types/api/center";
import { LOGON_EVENT, type LogListParams, type LogonLog } from "@/types/app/logs";
import {
  PERMISSION_ACTION as A,
  PERMISSION_MODULE as M,
  permissionKey,
  type PermissionKey,
} from "@/types/app/roles";

/**
 * The `data` of an API Center reply, or an Error carrying its `message` when
 * `status_code` is not "000" (API Center may report a failure with HTTP 200).
 */
export function unwrap<T>(result: ApiCenterResult<T>, fallback: string): T | null {
  if (result.status_code !== API_CENTER_OK) throw new Error(result.message || fallback);
  return result.data;
}

/**
 * Legacy SSPF program/action codes (docs/legacy-sspf/03-admin-settings.md,
 * 04-auth-shell-navigation.md) → this app's permission keys. API Center sits on
 * the same database, so `auth/permission` is expected to return these codes;
 * unknown codes grant nothing. Confirm with API Center (mapping doc §4, P2).
 */
const CRUD = { ACCE: A.VIEW, INST: A.CREATE, UPDA: A.UPDATE, DELE: A.DELETE } as const;
const PROGRAM_PERMISSIONS: Record<string, Record<string, PermissionKey[]>> = {
  // REQUEST_APPROVAL shares RQ01 with REQUEST
  RQ01: {
    ACCE: [permissionKey(M.APPLICATIONS, A.VIEW)],
    UPDA: [permissionKey(M.APPLICATIONS, A.APPROVE), permissionKey(M.APPLICATIONS, A.SIGN)],
  },
  RP01: {
    ACCE: [permissionKey(M.REPORTS, A.VIEW)],
    PRIN: [permissionKey(M.REPORTS, A.VIEW)],
  },
  // MA14 = AuthorizePerson and ApprovalProcess
  MA14: crud(M.SIGNING_WORKFLOWS),
  SC01: crud(M.USERS),
  SC02: crud(M.ROLES),
  SC04: { ACCE: [permissionKey(M.CHANGE_LOGS, A.VIEW)] },
  SC05: { ACCE: [permissionKey(M.LOGON_LOGS, A.VIEW)] },
};

function crud(module: (typeof M)[keyof typeof M]) {
  return Object.fromEntries(
    Object.entries(CRUD).map(([code, action]) => [code, [permissionKey(module, action)]]),
  );
}

export function toPermissionKeys(menus: ApiCenterMenu[]): PermissionKey[] {
  const keys = new Set<PermissionKey>();
  for (const menu of menus) {
    const actions = PROGRAM_PERMISSIONS[menu.program_code];
    if (!actions) continue;
    for (const { action_code } of menu.actions) {
      actions[action_code]?.forEach((key) => keys.add(key));
    }
  }
  return [...keys];
}

/**
 * The logon-log search body. API Center requires both dates while the screen
 * allows neither, so a missing end is today and a missing start is one month
 * before the end. Only "Success"/"Fail" can be filtered on the server; the
 * rest of `kind`, the keyword and paging are applied to the reply.
 */
export function toLogonSearch(params: LogListParams, now = dayjs()): ApiCenterLogonSearch {
  const to = params.dateTo ? dayjs(params.dateTo) : now;
  const from = params.dateFrom ? dayjs(params.dateFrom) : to.subtract(1, "month");
  const status =
    params.kind === LOGON_EVENT.LOGIN_FAILED || params.kind === LOGON_EVENT.OTP_FAILED
      ? "Fail"
      : params.kind === LOGON_EVENT.LOGIN || params.kind === LOGON_EVENT.LOGOUT
        ? "Success"
        : "";
  return { date_from: from.format("YYYY-MM-DD"), date_to: to.format("YYYY-MM-DD"), status };
}

/** API Center gives no row id, so one is made from the time and the position. */
export function toLogonLog(row: ApiCenterLogonLog, index: number): LogonLog {
  const failed = row.status !== "สำเร็จ";
  return {
    id: `${row.create_date}-${index}`,
    at: row.create_date,
    username: row.user_logon,
    name: null,
    event: row.action.includes("ออก")
      ? LOGON_EVENT.LOGOUT
      : failed
        ? LOGON_EVENT.LOGIN_FAILED
        : LOGON_EVENT.LOGIN,
    method: row.auth_method === "SSO" ? "SSO" : "PASSWORD",
    ip: row.ip_address,
  };
}
