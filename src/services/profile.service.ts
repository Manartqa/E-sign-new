import axios from "axios";
import { getSession } from "next-auth/react";
import { isMocked } from "@/lib/env";
import {
  changeOfficerPasswordApi,
  getOfficerPermissionsApi,
  getOfficerProfileApi,
  updateOfficerProfileApi,
} from "@/lib/api/api-center";
import { toPermissionKeys, unwrap } from "@/lib/api/api-center.mappers";
import { MOCK_CREDENTIALS } from "@/mocks/auth.mock";
import { rolesOf } from "@/mocks/roles.mock";
import { MOCK_USERS } from "@/mocks/users.mock";
import {
  MOCK_CERTIFICATE_FILE_NAME,
  readMockSigningMethod,
} from "@/mocks/scenario.mock";
import { SIGNING_METHOD } from "@/types/app/signers";
import type { ChangePasswordRequest } from "@/types/api/main/user";
import type { UserProfile } from "@/types/app/profile";

/**
 * Mock profile lives on the dev server (app/api/mock/profile), not in this
 * browser, so an edit or avatar made on one device shows on every other one.
 */
const MOCK_PROFILE_ROUTE = "/api/mock/profile";

/**
 * Roles are assigned (ตั้งค่าระบบ › ผู้ใช้งาน) and edited (บทบาทและสิทธิ์) in
 * this browser's memory, which the dev server can't see — so the roles and
 * permissions the server sends are replaced with the ones held here.
 */
async function mockProfileRequest(init?: RequestInit): Promise<UserProfile> {
  const res = await fetch(MOCK_PROFILE_ROUTE, init);
  if (!res.ok) throw new Error(`mock profile ${res.status}`);
  const profile = (await res.json()) as UserProfile;
  // an SSO session's id is the SSO `sub`, so fall back to the e-mail
  const email = profile.email.toLowerCase();
  const user = MOCK_USERS.find(
    (item) => item.id === profile.id || (email && item.email.toLowerCase() === email),
  );
  // the signing method is edited there too, so it follows the user record
  const merged = user
    ? {
        ...profile,
        ...rolesOf(user.roleIds),
        signingMethod: user.signingMethod,
        certificateFileName: user.certificateFileName,
      }
    : profile;
  const method = readMockSigningMethod();
  return method
    ? {
        ...merged,
        signingMethod: method,
        certificateFileName:
          method === SIGNING_METHOD.CERTIFICATE_FILE ? MOCK_CERTIFICATE_FILE_NAME : null,
      }
    : merged;
}

const PROFILE_FAILED = "โหลดข้อมูลผู้ใช้งานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";

/**
 * API Center has no single "me": the name comes from the sign-in, contact
 * fields from officer/user/profile (no documented response — only the fields
 * its PATCH body names are read), permissions from auth/permission. Prefix,
 * position, dates, roles and the signing method are not served yet
 * (docs/API-CENTER-MAPPING.md §6).
 */
async function apiCenterProfile(): Promise<UserProfile> {
  const [session, profileRes, permissionRes] = await Promise.all([
    getSession(),
    getOfficerProfileApi(),
    getOfficerPermissionsApi(),
  ]);
  const profile = unwrap(profileRes.data, PROFILE_FAILED) ?? {};
  const menus = unwrap(permissionRes.data, PROFILE_FAILED)?.menus ?? [];
  const name = session?.user?.name ?? profile.username ?? "";
  return {
    id: session?.user?.id ?? "",
    prefix: "",
    // the display name is not split into its parts, so it all goes here
    firstName: name,
    lastName: "",
    name,
    position: "",
    department: "",
    email: profile.email_address ?? "",
    phone: profile.phone_no ?? "",
    username: profile.username ?? "",
    createdAt: "",
    lastLoginAt: "",
    roles: [],
    permissions: toPermissionKeys(menus),
    signingMethod: null,
    certificateFileName: null,
  };
}

export async function getProfile(): Promise<UserProfile> {
  if (isMocked("profile")) return mockProfileRequest();
  return apiCenterProfile();
}

export async function updateProfile(
  data: Partial<UserProfile>,
): Promise<UserProfile> {
  if (isMocked("profile")) {
    return mockProfileRequest({
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  }
  // API Center's PATCH takes only username, e-mail and phone; the first two
  // are locked on the form, so only the phone is saved for now
  const current = await apiCenterProfile();
  unwrap(
    (
      await updateOfficerProfileApi({
        username: current.username,
        email_address: current.email,
        phone_no: data.phone ?? current.phone,
      })
    ).data,
    PROFILE_FAILED,
  );
  return apiCenterProfile();
}

/**
 * The mock's current password. Browser-side only: sign-in is checked on the
 * server against MOCK_CREDENTIALS, so a changed password here does not change
 * what the login form accepts, and a reload resets it.
 */
let mockPassword: string = MOCK_CREDENTIALS.pwd;

const WRONG_CURRENT_PASSWORD = "รหัสผ่านปัจจุบันไม่ถูกต้อง";
const CHANGE_PASSWORD_FAILED = "เปลี่ยนรหัสผ่านไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
/** legacy SSPF locked the account after this many wrong current passwords */
const MAX_WRONG_CURRENT = 3;
const LOCKED_MESSAGE =
  "กรอกรหัสผ่านปัจจุบันผิดเกิน 3 ครั้ง บัญชีถูกระงับชั่วคราว กรุณาติดต่อผู้ดูแลระบบ";
let mockWrongCurrent = 0;

/** Rejects with an Error whose message is ready to show the user. */
export async function changePassword(
  body: ChangePasswordRequest,
): Promise<void> {
  if (isMocked("profile")) {
    // the real lock is the backend's; the mock only says what it would say
    if (mockWrongCurrent >= MAX_WRONG_CURRENT) throw new Error(LOCKED_MESSAGE);
    if (body.currentPwd !== mockPassword) {
      mockWrongCurrent += 1;
      throw new Error(
        mockWrongCurrent >= MAX_WRONG_CURRENT ? LOCKED_MESSAGE : WRONG_CURRENT_PASSWORD,
      );
    }
    mockWrongCurrent = 0;
    mockPassword = body.newPwd;
    return;
  }
  try {
    unwrap(
      (
        await changeOfficerPasswordApi({
          old_password: body.currentPwd,
          new_password: body.newPwd,
        })
      ).data,
      CHANGE_PASSWORD_FAILED,
    );
  } catch (error) {
    // prefer the backend's own reason (e.g. wrong current password, reused
    // password) over axios' English "Request failed with status code …"
    const message = axios.isAxiosError<{ message?: string }>(error)
      ? error.response?.data?.message
      : (error as Error).message;
    throw new Error(message ?? CHANGE_PASSWORD_FAILED);
  }
}
