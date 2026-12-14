import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import { auth, authPersistenceReady, googleProvider } from '../lib/firebase';
import {
  createOrSyncStudentProfile,
  getUserProfile,
  updateOwnStudentProfile,
} from '../lib/firestoreService';
import {
  claimServerAdminPassword,
  getServerAuthToken,
  serverLoginAccount,
  serverLogoutSession,
  serverRegisterStudent,
  serverUpdateStudentProfile,
  setServerAuthToken,
  syncFirebaseStudentToServer,
  verifyServerSession,
} from '../lib/fileApi';
import type { UserProfile } from '../types';

export interface RegistrationPayload {
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  semester: number;
  password: string;
}

export type AuthSource = 'firebase' | 'server' | null;

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authSource: AuthSource;
  isAdmin: boolean;
  isVerified: boolean;
  authLoading: boolean;
  refreshProfile: () => Promise<void>;
  saveOwnProfile: (updates: {
    fullName: string;
    phone: string;
    departmentId: string;
    semester: number;
  }) => Promise<void>;
  signInWithGoogle: (extra?: {
    departmentId?: string;
    semester?: number;
    phone?: string;
    mode?: 'login' | 'register';
  }) => Promise<void>;
  registerWithEmail: (payload: RegistrationPayload) => Promise<{ needsVerification: boolean }>;
  loginWithEmail: (email: string, password: string) => Promise<{ needsVerification: boolean; isAdmin: boolean }>;
  claimAdminPassword: (email: string, password: string) => Promise<{ isAdmin: true }>;
  resendVerificationEmail: () => Promise<void>;
  checkEmailVerifiedAndSync: (pending?: { fullName?: string; departmentId?: string; semester?: number; phone?: string }) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  requestPhoneOtp: (phoneE164: string, containerId: string) => Promise<ConfirmationResult>;
  verifyPhoneOtp: (
    confirmation: ConfirmationResult,
    otpCode: string,
    extra: { fullName: string; departmentId: string; semester: number; email?: string }
  ) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code: string }).code)
    : '';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authSource, setAuthSource] = useState<AuthSource>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const isVerified = Boolean(
    (firebaseUser && (firebaseUser.emailVerified || Boolean(firebaseUser.phoneNumber))) ||
      (authSource === 'server' && profile)
  );

  const restorePersistedServerSession = useCallback(async (): Promise<boolean> => {
    const session = await verifyServerSession();
    if (session && session.profile) {
      if (session.token) {
        setServerAuthToken(session.token);
      }
      setProfile(session.profile);
      setAuthSource('server');
      setIsAdmin(Boolean(session.isAdmin));
      return true;
    }
    if (getServerAuthToken()) {
      // Clear stale/revoked token if server rejected it
      setServerAuthToken(null);
    }
    setProfile(null);
    setAuthSource(null);
    setIsAdmin(false);
    return false;
  }, []);

  const hydrateUser = useCallback(
    async (
      user: User | null,
      extra?: { fullName?: string; departmentId?: string; semester?: number; phone?: string }
    ): Promise<boolean> => {
      if (!user) {
        await restorePersistedServerSession();
        return false;
      }

      const verified = Boolean(user.emailVerified || user.phoneNumber);
      if (!verified) {
        setProfile(null);
        setAuthSource(null);
        setIsAdmin(false);
        return false;
      }

      setServerAuthToken(null);
      setAuthSource('firebase');

      const session = await verifyServerSession();
      // Only Admin Gmail + Password gets isAdmin = true from server verification
      const adminFlag = Boolean(session?.isAdmin);
      setIsAdmin(adminFlag);

      let resolvedProfile: UserProfile | null = null;
      const provider = user.providerData?.[0]?.providerId || 'firebase';
      try {
        const existing = await getUserProfile(user.uid);
        if (existing) {
          resolvedProfile = existing;
          setProfile(existing);
        } else {
          const created = await createOrSyncStudentProfile({
            uid: user.uid,
            fullName: extra?.fullName || user.displayName || user.email?.split('@')[0] || 'MCR Student',
            email: user.email || '',
            phone: extra?.phone || user.phoneNumber || '',
            departmentId: extra?.departmentId || 'bsc-aiml',
            semester: extra?.semester || 1,
            authProvider: provider,
            isAdminAccount: adminFlag,
          });
          resolvedProfile = created;
          setProfile(created);
        }
      } catch (err) {
        console.error('Could not sync student profile:', err);
      }

      // Always sync verified non-admin Firebase students (Google, Phone OTP, Email) into the Admin Database
      if (!adminFlag) {
        const synced = await syncFirebaseStudentToServer({
          fullName:
            resolvedProfile?.fullName ||
            extra?.fullName ||
            user.displayName ||
            user.email?.split('@')[0] ||
            'MCR Student',
          phone: resolvedProfile?.phone || extra?.phone || user.phoneNumber || '',
          departmentId: resolvedProfile?.departmentId || extra?.departmentId || 'bsc-aiml',
          semester: resolvedProfile?.semester || extra?.semester || 1,
          authProvider: resolvedProfile?.authProvider || provider,
          photoUrl: user.photoURL || undefined,
        });
        if (synced && !resolvedProfile) {
          setProfile(synced);
        } else if (synced && resolvedProfile && synced.status === 'suspended') {
          setProfile({ ...resolvedProfile, status: 'suspended' });
        }
      }

      return adminFlag;
    },
    [restorePersistedServerSession]
  );

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;

    void authPersistenceReady.then(() => {
      if (!active) return;
      unsub = onAuthStateChanged(auth, async (user) => {
        if (!active) return;
        setFirebaseUser(user);
        await hydrateUser(user);
        if (active) {
          setAuthLoading(false);
        }
      });
    });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [hydrateUser]);

  const refreshProfile = useCallback(async () => {
    if (authSource === 'server') {
      const session = await verifyServerSession();
      if (session?.profile) {
        setProfile(session.profile);
      }
      return;
    }
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setFirebaseUser(auth.currentUser);
    const updated = await getUserProfile(auth.currentUser.uid);
    if (updated) setProfile(updated);
  }, [authSource]);

  const saveOwnProfile = useCallback(
    async (updates: {
      fullName: string;
      phone: string;
      departmentId: string;
      semester: number;
    }) => {
      if (authSource === 'server') {
        const updated = await serverUpdateStudentProfile(updates);
        setProfile(updated);
        return;
      }
      if (!auth.currentUser) {
        throw new Error('Please sign in to update your profile.');
      }
      await updateOwnStudentProfile(auth.currentUser.uid, updates);
      await syncFirebaseStudentToServer({
        fullName: updates.fullName,
        phone: updates.phone,
        departmentId: updates.departmentId,
        semester: updates.semester,
        authProvider: auth.currentUser.providerData?.[0]?.providerId || 'firebase',
        photoUrl: auth.currentUser.photoURL || undefined,
      });
      await refreshProfile();
    },
    [authSource, refreshProfile]
  );

  const signInWithGoogle = useCallback(
    async (extra?: {
      departmentId?: string;
      semester?: number;
      phone?: string;
      mode?: 'login' | 'register';
    }) => {
      const cred = await signInWithPopup(auth, googleProvider);
      if (extra?.mode === 'login') {
        const existing = await getUserProfile(cred.user.uid).catch(() => null);
        if (!existing) {
          await signOut(auth).catch(() => undefined);
          setFirebaseUser(null);
          setProfile(null);
          setAuthSource(null);
          setIsAdmin(false);
          const err = new Error(
            'You are not registered yet. New students must register on MCR Notes Hub first before logging in.'
          ) as Error & { code?: string };
          err.code = 'ACCOUNT_NOT_REGISTERED';
          throw err;
        }
      }
      setFirebaseUser(cred.user);
      await hydrateUser(cred.user, extra);
    },
    [hydrateUser]
  );

  const registerWithEmail = useCallback(async (payload: RegistrationPayload) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, payload.email.trim(), payload.password);
      await updateProfile(cred.user, { displayName: payload.fullName.trim() });
      await sendEmailVerification(cred.user);
      setFirebaseUser(cred.user);
      return { needsVerification: !cred.user.emailVerified };
    } catch (err) {
      const code = getErrorCode(err);
      if (code === 'auth/operation-not-allowed') {
        const res = await serverRegisterStudent(payload);
        setServerAuthToken(res.token);
        setFirebaseUser(null);
        setProfile(res.profile);
        setAuthSource('server');
        setIsAdmin(false);
        return { needsVerification: false };
      }
      throw err;
    }
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      // First check server-backed login (handles Admin Gmail & Password and server-registered students)
      try {
        const serverRes = await serverLoginAccount(email.trim(), password);
        if (auth.currentUser) {
          await signOut(auth).catch(() => undefined);
        }
        setServerAuthToken(serverRes.token);
        setFirebaseUser(null);
        setProfile(serverRes.profile);
        setAuthSource('server');
        setIsAdmin(Boolean(serverRes.isAdmin));
        return { needsVerification: false, isAdmin: Boolean(serverRes.isAdmin) };
      } catch (serverErr) {
        const serverCode = getErrorCode(serverErr);
        // Surface explicit Admin setup prompt or provider-login hint directly
        if (serverCode === 'ADMIN_SETUP_REQUIRED' || serverCode === 'USE_PROVIDER_LOGIN') {
          throw serverErr;
        }
        // Otherwise try Firebase Email/Password auth in case the account was registered via Firebase Console provider
        try {
          const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
          setFirebaseUser(cred.user);
          if (!cred.user.emailVerified) {
            return { needsVerification: true, isAdmin: false };
          }
          const adminFlag = await hydrateUser(cred.user);
          return { needsVerification: false, isAdmin: adminFlag };
        } catch (fbErr) {
          const fbCode = getErrorCode(fbErr);
          if (
            fbCode === 'auth/operation-not-allowed' ||
            (serverCode === 'ACCOUNT_NOT_REGISTERED' &&
              (fbCode === 'auth/user-not-found' || fbCode === 'auth/invalid-credential'))
          ) {
            throw serverErr;
          }
          throw fbErr;
        }
      }
    },
    [hydrateUser]
  );

  const claimAdminPassword = useCallback(async (email: string, password: string) => {
    const res = await claimServerAdminPassword(email.trim(), password);
    if (auth.currentUser) {
      await signOut(auth).catch(() => undefined);
    }
    setServerAuthToken(res.token);
    setFirebaseUser(null);
    setProfile(res.profile);
    setAuthSource('server');
    setIsAdmin(true);
    return { isAdmin: true as const };
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error('No active session found.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const checkEmailVerifiedAndSync = useCallback(
    async (pending?: { fullName?: string; departmentId?: string; semester?: number; phone?: string }) => {
      if (!auth.currentUser) return false;
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      if (!auth.currentUser.emailVerified) {
        return false;
      }
      setFirebaseUser(auth.currentUser);
      await hydrateUser(auth.currentUser, pending);
      return true;
    },
    [hydrateUser]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const requestPhoneOtp = useCallback(async (phoneE164: string, containerId: string) => {
    const container = document.getElementById(containerId);
    if (container) {
      container.innerHTML = '';
    }
    const verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
    return await signInWithPhoneNumber(auth, phoneE164.trim(), verifier);
  }, []);

  const verifyPhoneOtp = useCallback(
    async (
      confirmation: ConfirmationResult,
      otpCode: string,
      extra: { fullName: string; departmentId: string; semester: number; email?: string }
    ) => {
      const cred = await confirmation.confirm(otpCode.trim());
      if (extra.fullName.trim()) {
        await updateProfile(cred.user, { displayName: extra.fullName.trim() });
      }
      setFirebaseUser(cred.user);
      await hydrateUser(cred.user, {
        fullName: extra.fullName,
        departmentId: extra.departmentId,
        semester: extra.semester,
        phone: cred.user.phoneNumber || '',
      });
    },
    [hydrateUser]
  );

  const logout = useCallback(async () => {
    await serverLogoutSession();
    setAuthSource(null);
    setProfile(null);
    setIsAdmin(false);
    if (auth.currentUser) {
      await signOut(auth);
    }
    setFirebaseUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authSource,
        isAdmin,
        isVerified,
        authLoading,
        refreshProfile,
        saveOwnProfile,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        claimAdminPassword,
        resendVerificationEmail,
        checkEmailVerifiedAndSync,
        sendPasswordReset,
        requestPhoneOtp,
        verifyPhoneOtp,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
