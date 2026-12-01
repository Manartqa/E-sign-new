import dayjs from "dayjs";
import { describe, expect, it } from "vitest";
import type { ApiCenterLogonLog } from "@/types/api/center";
import { toLogonLog, toLogonSearch, toPermissionKeys, unwrap } from "./api-center.mappers";

describe("unwrap", () => {
  it("returns data on 000", () => {
    expect(unwrap({ status_code: "000", message: null, data: { a: 1 } }, "x")).toEqual({ a: 1 });
  });

  it("throws the API's message otherwise, or the fallback", () => {
    expect(() => unwrap({ status_code: "401", message: "รหัสผ่านไม่ถูกต้อง", data: null }, "x")).toThrow(
      "รหัสผ่านไม่ถูกต้อง",
    );
    expect(() => unwrap({ status_code: null, message: null, data: null }, "fallback")).toThrow("fallback");
  });
});

describe("toPermissionKeys", () => {
  const menu = (program_code: string, ...codes: string[]) => ({
    program_code,
    program_name: program_code,
    actions: codes.map((action_code) => ({ action_code, action_name: action_code })),
  });

  it("maps legacy program/action codes to the app's keys", () => {
    expect(
      toPermissionKeys([menu("RQ01", "ACCE", "UPDA"), menu("SC05", "ACCE"), menu("MA14", "ACCE", "DELE")]).sort(),
    ).toEqual(
      [
        "APPLICATIONS:VIEW",
        "APPLICATIONS:APPROVE",
        "APPLICATIONS:SIGN",
        "LOGON_LOGS:VIEW",
        "SIGNING_WORKFLOWS:VIEW",
        "SIGNING_WORKFLOWS:DELETE",
      ].sort(),
    );
  });

  it("grants nothing for unknown programs or actions, and no duplicates", () => {
    expect(toPermissionKeys([menu("AX01", "ACCE"), menu("SC05", "DELE")])).toEqual([]);
    expect(toPermissionKeys([menu("RP01", "ACCE", "PRIN")])).toEqual(["REPORTS:VIEW"]);
  });
});

describe("toLogonSearch", () => {
  const now = dayjs("2026-12-01T10:00:00");

  it("sends both dates as local days", () => {
    expect(
      toLogonSearch(
        {
          dateFrom: dayjs("2026-11-10").startOf("day").toISOString(),
          dateTo: dayjs("2026-11-20").endOf("day").toISOString(),
        },
        now,
      ),
    ).toEqual({ date_from: "2026-11-10", date_to: "2026-11-20", status: "" });
  });

  it("fills the dates API Center requires: today, and a month before the end", () => {
    expect(toLogonSearch({}, now)).toMatchObject({ date_from: "2026-11-01", date_to: "2026-12-01" });
  });

  it("narrows the status by event", () => {
    expect(toLogonSearch({ kind: "LOGIN_FAILED" }, now).status).toBe("Fail");
    expect(toLogonSearch({ kind: "LOGOUT" }, now).status).toBe("Success");
    expect(toLogonSearch({ kind: "all" }, now).status).toBe("");
  });
});

describe("toLogonLog", () => {
  const row: ApiCenterLogonLog = {
    create_date: "2026-12-01T03:00:00Z",
    create_date_str: "01/12/2569 10:00",
    user_logon: "manart",
    action: "เข้าสู่ระบบ",
    status: "สำเร็จ",
    auth_method: "SSO",
    ip_address: "10.0.0.1",
    user_agent: "Chrome",
    system_type: "เจ้าหน้าที่",
    message: null,
  };

  it("maps a row", () => {
    expect(toLogonLog(row, 0)).toEqual({
      id: "2026-12-01T03:00:00Z-0",
      at: "2026-12-01T03:00:00Z",
      username: "manart",
      name: null,
      event: "LOGIN",
      method: "SSO",
      ip: "10.0.0.1",
    });
  });

  it("tells a failed sign-in and a sign-out apart", () => {
    expect(toLogonLog({ ...row, status: "ล้มเหลว" }, 1).event).toBe("LOGIN_FAILED");
    expect(toLogonLog({ ...row, action: "ออกจากระบบ" }, 2)).toMatchObject({ event: "LOGOUT" });
    expect(toLogonLog({ ...row, auth_method: "ปกติ" }, 3).method).toBe("PASSWORD");
  });
});
