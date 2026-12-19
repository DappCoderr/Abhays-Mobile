import { api } from './client';
import { API_ENDPOINTS } from './config';

const DEFAULT_COUNTRY_CODE = '+91';

/**
 * Formats a phone input into E.164 (`+919876543210`) required by backend Zod validation
 * (`PHONE_E164_REGEX = /^\+[1-9]\d{1,14}$/`).
 */
export const formatPhone = (raw, { countryCode = DEFAULT_COUNTRY_CODE } = {}) => {
  const value = String(raw || '').trim();
  if (/^\+[1-9]\d{6,14}$/.test(value)) return value;
  const digits = value.replace(/[^0-9]/g, '').slice(-10);
  if (!digits) return '';
  return `${countryCode}${digits}`;
};

/* ---------------------- response pickers ---------------------- */
const unwrap = (res) => res?.data ?? res ?? {};

export const pickToken = (res) => {
  const d = unwrap(res);
  return (
    d.token || d.accessToken || d.access_token || d.jwt ||
    d.tokens?.access || d.tokens?.accessToken ||
    res?.token || res?.accessToken || null
  );
};

export const pickRefreshToken = (res) => {
  const d = unwrap(res);
  return d.refreshToken || d.refresh_token || d.tokens?.refresh || null;
};

export const pickStudent = (res) => {
  const d = unwrap(res);
  return d.student || d.user || d.profile || (d.id || d._id || d.name || d.phone ? d : null);
};

export const pickCourseId = (student) => {
  if (!student) return null;
  const raw =
    student.course_id ??
    student.courseId ??
    student.selected_course_id ??
    student.subscriptions?.[0]?.course_id ??
    student.subscriptions?.[0]?.courseId ??
    null;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
};

export const pickCourseName = (student) => {
  if (!student) return null;
  return (
    student.course_name ||
    student.courseName ||
    student.course?.name ||
    student.course?.title ||
    (typeof student.course === 'string' ? student.course : null) ||
    student.exam ||
    null
  );
};

export const pickLanguage = (student) => {
  const lang = student?.language || student?.medium || student?.preferred_language;
  return lang === 'en' || lang === 'hi' ? lang : null;
};

/** true when send-otp says this phone already has an account. */
export const pickIsExisting = (res) => {
  const d = unwrap(res);
  if (typeof d.isExistingUser === 'boolean') return d.isExistingUser;
  if (typeof d.existingUser === 'boolean') return d.existingUser;
  if (typeof d.isNewUser === 'boolean') return !d.isNewUser;
  if (typeof d.isNew === 'boolean') return !d.isNew;
  if (typeof d.registered === 'boolean') return d.registered;
  if (typeof d.userExists === 'boolean') return d.userExists;
  if (d.flow) return String(d.flow).toLowerCase() === 'login';
  return null;
};

/* ------------------------------ calls ------------------------------ */

/** POST /student/auth/send-otp — unified: works for a new or existing student. */
export function sendOtp(phone, { forceSms } = {}) {
  return api.post(
    API_ENDPOINTS.auth.sendOtp,
    {
      phone: formatPhone(phone),
      ...(forceSms !== undefined ? { forceSms: !!forceSms } : {}),
    },
    { auth: false }
  );
}

/** POST /student/auth/login/send-otp — OTP to an existing student's phone. */
export function loginSendOtp(phone, { forceSms } = {}) {
  return api.post(
    API_ENDPOINTS.auth.loginSendOtp,
    {
      phone: formatPhone(phone),
      ...(forceSms !== undefined ? { forceSms: !!forceSms } : {}),
    },
    { auth: false }
  );
}

/** POST /student/auth/login/verify-otp — verify OTP and log an existing student in. */
export function loginVerifyOtp(phone, otp) {
  return api.post(
    API_ENDPOINTS.auth.loginVerifyOtp,
    {
      phone: formatPhone(phone),
      otp: String(otp),
      device_type: 'mobile',
    },
    { auth: false }
  );
}

/** POST /student/auth/register/send-otp — OTP to a new student's phone. */
export function registerSendOtp(phone, { forceSms } = {}) {
  return api.post(
    API_ENDPOINTS.auth.registerSendOtp,
    {
      phone: formatPhone(phone),
      ...(forceSms !== undefined ? { forceSms: !!forceSms } : {}),
    },
    { auth: false }
  );
}

/** POST /student/auth/register/validate-otp — check the OTP without registering yet. */
export function registerValidateOtp(phone, otp) {
  return api.post(
    API_ENDPOINTS.auth.registerValidateOtp,
    {
      phone: formatPhone(phone),
      otp: String(otp),
    },
    { auth: false }
  );
}

/** POST /student/auth/register/verify-otp — finish registration using snake_case schema keys. */
export function registerVerifyOtp({
  phone,
  otp,
  name,
  email,
  courseId,
  course_id,
  plan,
  planId,
  plan_id,
  whatsappOptin,
  whatsapp_optin,
  isMegaTest,
  is_mega_test,
}) {
  const resolvedCourseId = course_id ?? courseId;
  const resolvedPlanId = plan_id ?? planId ?? (typeof plan === 'number' ? plan : undefined);
  const resolvedWhatsapp = whatsapp_optin ?? whatsappOptin;
  const resolvedMegaTest = is_mega_test ?? isMegaTest;

  const body = {
    phone: formatPhone(phone),
    name,
    device_type: 'mobile',
    ...(otp ? { otp: String(otp) } : {}),
    ...(email ? { email } : {}),
    ...(resolvedCourseId !== undefined && resolvedCourseId !== null
      ? { course_id: Number(resolvedCourseId) }
      : {}),
    ...(resolvedPlanId !== undefined && resolvedPlanId !== null
      ? { plan_id: Number(resolvedPlanId) || resolvedPlanId }
      : {}),
    ...(resolvedWhatsapp !== undefined ? { whatsapp_optin: !!resolvedWhatsapp } : {}),
    ...(resolvedMegaTest !== undefined ? { is_mega_test: !!resolvedMegaTest } : {}),
  };

  return api.post(API_ENDPOINTS.auth.registerVerifyOtp, body, { auth: false });
}

/** POST /student/auth/exchange-handoff */
export function exchangeHandoff(token) {
  return api.post(API_ENDPOINTS.auth.exchangeHandoff, { token }, { auth: false });
}

/** GET /student/auth/me — the signed-in student's profile. */
export function getMe() {
  return api.get(API_ENDPOINTS.auth.me);
}

/** POST /student/auth/logout */
export function logout() {
  return api.post(API_ENDPOINTS.auth.logout, {});
}
