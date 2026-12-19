import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { AppState } from 'react-native';
import { configureClient } from '../api/client';
import * as authApi from '../api/auth';
import { getItem, setItem, removeItem, KEYS } from '../api/storage';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

/** Login/registration phases, mirroring the two documented OTP flows. */
export const AUTH_STEP = {
  PHONE: 'phone',       // asking for the mobile number
  OTP: 'otp',           // OTP sent, waiting for the 6 digits
  REGISTER: 'register', // OTP validated for a new student -> collect name/exam/medium
  DONE: 'done',
};

function compactStudent(s) {
  if (!s || typeof s !== 'object') return null;
  const plan = typeof s.plan === 'string'
    ? s.plan
    : (s.plan?.name || s.plan?.title || null);
  return {
    id: s.id ?? s._id ?? null,
    name: s.name || s.fullName || null,
    phone: s.phone || s.mobile || null,
    email: s.email || null,
    course_id: s.course_id ?? s.courseId ?? null,
    course_name: s.course_name || s.courseName || null,
    language: s.language || s.medium || null,
    ...(plan ? { plan } : {}),
  };
}

function isUserNotFoundError(err) {
  if (!err) return false;
  if (err.status === 404) return true;
  const code = String(err.errorCode || err.code || '').toUpperCase();
  return code.includes('NOT_FOUND') || code.includes('NOT_REGISTERED');
}

export function AuthProvider({ children }) {
  const [booting, setBooting] = useState(true);
  const [student, setStudent] = useState(null);
  const [token, setToken] = useState(null);

  const [step, setStep] = useState(AUTH_STEP.PHONE);
  const [phone, setPhone] = useState('');
  const [isExistingUser, setIsExistingUser] = useState(null);
  const [pendingOtp, setPendingOtp] = useState('');  // held between validate-otp and register
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const tokenRef = useRef(null);
  tokenRef.current = token;

  const hardSignOut = useCallback(async (reason = null) => {
    tokenRef.current = null;
    setToken(null);
    setStudent(null);
    setStep(AUTH_STEP.PHONE);
    setPhone('');
    setPendingOtp('');
    setIsExistingUser(null);
    setError(typeof reason === 'string' && reason.trim() ? reason : null);
    await Promise.all([
      removeItem(KEYS.token),
      removeItem(KEYS.refreshToken),
      removeItem(KEYS.student),
    ]);
  }, []);

  // Wire bearer token getter and 401 handler into the shared Axios client
  useEffect(() => {
    configureClient({
      getToken: async () => tokenRef.current,
      onUnauthorized: (err) => {
        hardSignOut(err?.message || 'Your session expired. Please sign in again.');
      },
    });
  }, [hardSignOut]);

  const persistSession = useCallback(async (nextToken, nextStudent, refresh) => {
    const cleanToken = nextToken ? String(nextToken).trim() : null;
    tokenRef.current = cleanToken;
    const compact = compactStudent(nextStudent);
    await Promise.all([
      setItem(KEYS.token, cleanToken),
      refresh ? setItem(KEYS.refreshToken, refresh) : Promise.resolve(),
      compact ? setItem(KEYS.student, JSON.stringify(compact)) : Promise.resolve(),
    ]);
    setToken(cleanToken);
    setStudent(nextStudent || null);
  }, []);

  // restore the session on cold start, then refresh the profile from /me
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await getItem(KEYS.token);
        if (!active) return;
        if (saved) {
          tokenRef.current = saved;
          setToken(saved);
          const cached = await getItem(KEYS.student);
          if (active && cached) { try { setStudent(JSON.parse(cached)); } catch {} }
          try {
            const res = await authApi.getMe();
            if (!active) return;
            const fresh = authApi.pickStudent(res);
            if (fresh) {
              setStudent(fresh);
              await setItem(KEYS.student, JSON.stringify(compactStudent(fresh)));
            }
          } catch (e) {
            if (active && e?.status === 401) await hardSignOut();
          }
        }
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => { active = false; };
  }, [hardSignOut]);

  /* ----------------------------- actions ----------------------------- */

  /** Step 1 — unified send-otp. Tells us whether this phone is already a student. */
  const requestOtp = useCallback(async (rawPhone, options) => {
    setBusy(true); setError(null);
    try {
      const res = await authApi.sendOtp(rawPhone, options);
      const existing = authApi.pickIsExisting(res);
      setPhone(authApi.formatPhone(rawPhone));
      setIsExistingUser(existing);
      setStep(AUTH_STEP.OTP);
      return { ok: true, isExistingUser: existing };
    } catch (e) {
      setError(e.message);
      return { ok: false, error: e.message };
    } finally { setBusy(false); }
  }, []);

  /** Resend on the flow-specific route when we know which flow we're in. */
  const resendOtp = useCallback(async (options) => {
    setBusy(true); setError(null);
    try {
      if (isExistingUser === false) await authApi.registerSendOtp(phone, options);
      else if (isExistingUser === true) await authApi.loginSendOtp(phone, options);
      else await authApi.sendOtp(phone, options);
      return { ok: true };
    } catch (e) {
      setError(e.message);
      return { ok: false, error: e.message };
    } finally { setBusy(false); }
  }, [phone, isExistingUser]);

  /**
   * Step 2 — verify the 6 digits.
   * Existing student -> login/verify-otp returns a token and we're in.
   * New student      -> register/validate-otp checks the code; SetupScreen
   *                     then calls completeRegistration().
   * Unknown          -> try login first, falling back to register only when
   *                     the backend indicates no account exists.
   */
  const verifyOtp = useCallback(async (otp) => {
    setBusy(true); setError(null);
    const code = String(otp || '').trim();
    try {
      if (isExistingUser === false) {
        await authApi.registerValidateOtp(phone, code);
        setPendingOtp(code);
        setStep(AUTH_STEP.REGISTER);
        return { ok: true, needsRegistration: true };
      }

      try {
        const res = await authApi.loginVerifyOtp(phone, code);
        const tok = authApi.pickToken(res);
        const who = authApi.pickStudent(res);
        if (tok) {
          await persistSession(tok, who, authApi.pickRefreshToken(res));
          setStep(AUTH_STEP.DONE);
          return { ok: true, needsRegistration: false };
        }
        await authApi.registerValidateOtp(phone, code);
        setPendingOtp(code);
        setStep(AUTH_STEP.REGISTER);
        return { ok: true, needsRegistration: true };
      } catch (loginErr) {
        if (isExistingUser === true || !isUserNotFoundError(loginErr)) throw loginErr;
        await authApi.registerValidateOtp(phone, code);
        setPendingOtp(code);
        setStep(AUTH_STEP.REGISTER);
        return { ok: true, needsRegistration: true };
      }
    } catch (e) {
      setError(e.message);
      return { ok: false, error: e.message };
    } finally { setBusy(false); }
  }, [phone, isExistingUser, persistSession]);

  /** Step 3 — register/verify-otp with snake_case payload. */
  const completeRegistration = useCallback(async (payload = {}) => {
    setBusy(true); setError(null);
    try {
      const res = await authApi.registerVerifyOtp({
        phone,
        otp: pendingOtp,
        ...payload,
      });
      const tok = authApi.pickToken(res);
      let who = authApi.pickStudent(res);
      if (tok) {
        await persistSession(tok, who, authApi.pickRefreshToken(res));
        if (!who) {
          try {
            who = authApi.pickStudent(await authApi.getMe());
            if (who) {
              setStudent(who);
              await setItem(KEYS.student, JSON.stringify(compactStudent(who)));
            }
          } catch {}
        }
        setStep(AUTH_STEP.DONE);
        return { ok: true };
      }
      const login = await authApi.loginVerifyOtp(phone, pendingOtp);
      const tok2 = authApi.pickToken(login);
      if (!tok2) throw new Error('Registration succeeded but no session token was returned.');
      await persistSession(tok2, authApi.pickStudent(login), authApi.pickRefreshToken(login));
      setStep(AUTH_STEP.DONE);
      return { ok: true };
    } catch (e) {
      setError(e.message);
      return { ok: false, error: e.message };
    } finally { setBusy(false); }
  }, [phone, pendingOtp, persistSession]);

  const refreshProfile = useCallback(async () => {
    try {
      const who = authApi.pickStudent(await authApi.getMe());
      if (who) {
        setStudent(who);
        await setItem(KEYS.student, JSON.stringify(compactStudent(who)));
      }
      return who;
    } catch { return null; }
  }, []);

  // Re-validate session when returning from background (60s cooldown)
  const lastMeCheckRef = useRef(0);
  useEffect(() => {
    if (!token) return undefined;
    lastMeCheckRef.current = Date.now();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      const now = Date.now();
      if (now - lastMeCheckRef.current < 60000) return;
      lastMeCheckRef.current = now;
      refreshProfile();
    });
    return () => sub.remove();
  }, [token, refreshProfile]);

  const signOut = useCallback(async () => {
    setBusy(true);
    try { await authApi.logout(); } catch {}
    await hardSignOut();
    setBusy(false);
  }, [hardSignOut]);

  const resetFlow = useCallback(() => {
    setStep(AUTH_STEP.PHONE);
    setPendingOtp('');
    setIsExistingUser(null);
    setError(null);
  }, []);

  const value = useMemo(() => ({
    booting, student, token, isAuthenticated: !!token,
    step, phone, isExistingUser, busy, error,
    setPhone, setError,
    requestOtp, resendOtp, verifyOtp, completeRegistration,
    refreshProfile, signOut, resetFlow,
  }), [booting, student, token, step, phone, isExistingUser, busy, error,
       requestOtp, resendOtp, verifyOtp, completeRegistration, refreshProfile, signOut, resetFlow]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
