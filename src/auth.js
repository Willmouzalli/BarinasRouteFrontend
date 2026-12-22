import { ApiError, authApi, setSessionExpiredHandler, tokenStore } from './api.js';

let currentUser = null;
let hydrated = false;
let hydrationPromise = null;
const listeners = new Set();

export function getCurrentUser() {
  return currentUser;
}

export function isAuthenticated() {
  return Boolean(currentUser);
}

export function isStaff() {
  return currentUser?.is_staff === true;
}

export function isSuperuser() {
  return currentUser?.is_superuser === true;
}

export function isHydrated() {
  return hydrated;
}

export function subscribeAuth(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  const snapshot = currentUser;
  listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch (error) {
      console.error('Error en listener de autenticación:', error);
    }
  });
}

setSessionExpiredHandler(() => {
  tokenStore.clear();
  currentUser = null;
  hydrated = true;
  emit();
});

export function hydrateSession() {
  if (hydrated) return Promise.resolve(Boolean(currentUser));
  if (hydrationPromise) return hydrationPromise;

  hydrationPromise = (async () => {
    if (!tokenStore.access && !tokenStore.refresh) {
      currentUser = null;
      hydrated = true;
      emit();
      return false;
    }

    try {
      currentUser = await authApi.me();
      hydrated = true;
      emit();
      return true;
    } catch {
      tokenStore.clear();
      currentUser = null;
      hydrated = true;
      emit();
      return false;
    }
  })().finally(() => {
    hydrationPromise = null;
  });

  return hydrationPromise;
}

export async function login(username, password) {
  let tokens;
  try {
    tokens = await authApi.login(username, password);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new ApiError(401, error.data, 'Usuario o contraseña incorrectos.');
    }
    throw error;
  }

  if (!tokens || !tokens.access) {
    throw new ApiError(0, null, 'La respuesta del servidor no incluyó un token de acceso.');
  }

  tokenStore.set({ access: tokens.access, refresh: tokens.refresh });

  try {
    currentUser = await authApi.me();
  } catch (error) {
    tokenStore.clear();
    currentUser = null;
    throw error;
  }

  hydrated = true;
  emit();
  return currentUser;
}

export async function register(payload, { autoLogin = true } = {}) {
  const created = await authApi.registro(payload);
  if (autoLogin) {
    await login(payload.username, payload.password);
  }
  return created;
}

export async function updateProfile(payload) {
  currentUser = await authApi.actualizarMe(payload);
  emit();
  return currentUser;
}

export function logout() {
  tokenStore.clear();
  currentUser = null;
  hydrated = true;
  emit();
}
