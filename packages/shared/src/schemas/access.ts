export const AccessReasonCode = {
  USER_SUSPENDED: "USER_SUSPENDED",
  NO_ACCESS: "NO_ACCESS",
  TENANT_PAUSED: "TENANT_PAUSED",
  ROLE_FORBIDDEN: "ROLE_FORBIDDEN",
  DEVICE_LIMIT: "DEVICE_LIMIT",
  SESSION_ON_OTHER_DEVICE: "SESSION_ON_OTHER_DEVICE",
  // Per-request device check (step 5.4): the device cookie does not match the session's device.
  DEVICE_NOT_REGISTERED: "DEVICE_NOT_REGISTERED",
  // Sign-in routing (ADR-011): staff use /sign-in/email, students /sign-in/student.
  USE_STAFF_SIGN_IN: "USE_STAFF_SIGN_IN",
  USE_STUDENT_SIGN_IN: "USE_STUDENT_SIGN_IN",
  // 10S.8 (FR-T07): the central dashboard is for teachers and assistants only.
  DASHBOARD_STAFF_ONLY: "DASHBOARD_STAFF_ONLY",
  // 10S.9 (FR-T08): teachers and assistants work on the central dashboard, not on academy sites.
  USE_DASHBOARD: "USE_DASHBOARD",
  // 10S.15 (ADR-015 §10): the academy has a primary domain; students use it, not <slug>.<root>.
  USE_PRIMARY_DOMAIN: "USE_PRIMARY_DOMAIN",
  // 10S.16 (ADR-015 §4): the Admin (super admin) works only from the Admin Dashboard.
  ADMIN_DASHBOARD_ONLY: "ADMIN_DASHBOARD_ONLY",
  // Account status `pending` (10R.3): self-registered, the verification link not used yet.
  EMAIL_NOT_VERIFIED: "EMAIL_NOT_VERIFIED",
  // `must_change_password` (10R.3, FR-A08): only GET /me answers until the password is changed.
  PASSWORD_CHANGE_REQUIRED: "PASSWORD_CHANGE_REQUIRED",
} as const;

export type AccessReasonCode = (typeof AccessReasonCode)[keyof typeof AccessReasonCode];
