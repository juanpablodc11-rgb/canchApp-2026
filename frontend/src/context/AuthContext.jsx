import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';

/**
 * Estado global de la sesión:
 *  - user/token: sesión iniciada (guardada en localStorage).
 *  - guest: visitante que explora sin cuenta (HU-06).
 *  - biometricDevice: llave del dispositivo con biometría activada (HU-04, CA-04.2).
 */
const AuthContext = createContext(null);
const SESSION_KEY = 'canchapp.session';
const BIOMETRIC_KEY = 'canchapp.biometric';

const readJson = key => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};

export function AuthProvider({ children }) {
  const stored = readJson(SESSION_KEY);
  const [session, setSession] = useState(stored);
  const [guest, setGuest] = useState(false);
  const [biometricDevice, setBiometricDevice] = useState(readJson(BIOMETRIC_KEY));

  api.setToken(session?.token ?? null);

  const startSession = useCallback(({ user, token }) => {
    api.setToken(token);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user, token }));
    setSession({ user, token });
    setGuest(false);
  }, []);

  const logout = useCallback(() => {
    api.setToken(null);
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    setGuest(false);
  }, []);

  const updateUser = useCallback(user => {
    setSession(current => {
      const next = { ...current, user };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const saveBiometricDevice = useCallback(device => {
    if (device) localStorage.setItem(BIOMETRIC_KEY, JSON.stringify(device));
    else localStorage.removeItem(BIOMETRIC_KEY);
    setBiometricDevice(device);
  }, []);

  // Si el token venció, se cierra la sesión al validar con /auth/me.
  useEffect(() => {
    if (!session?.token) return;
    api.me().then(res => updateUser(res.data)).catch(error => { if (error.status === 401) logout(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(() => ({
    user: session?.user ?? null,
    isAuthenticated: Boolean(session?.token),
    isAdmin: session?.user?.role === 'admin_club',
    guest,
    enterAsGuest: () => setGuest(true),
    leaveGuest: () => setGuest(false),
    startSession,
    logout,
    updateUser,
    biometricDevice,
    saveBiometricDevice
  }), [session, guest, biometricDevice, startSession, logout, updateUser, saveBiometricDevice]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
