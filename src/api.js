/* Cliente HTTP centralizado para la API REST de BarinasRoute (JWT). */

const RAW_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
export const API_BASE = String(RAW_BASE).replace(/\/+$/, '');

const ACCESS_KEY = 'br_access_token';
const REFRESH_KEY = 'br_refresh_token';

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const tokenStore = {
  get access() {
    const storage = safeStorage();
    return storage ? storage.getItem(ACCESS_KEY) : null;
  },
  get refresh() {
    const storage = safeStorage();
    return storage ? storage.getItem(REFRESH_KEY) : null;
  },
  set({ access, refresh }) {
    const storage = safeStorage();
    if (!storage) return;
    if (access !== undefined && access !== null) storage.setItem(ACCESS_KEY, access);
    if (refresh !== undefined && refresh !== null) storage.setItem(REFRESH_KEY, refresh);
  },
  setAccess(access) {
    const storage = safeStorage();
    if (storage && access) storage.setItem(ACCESS_KEY, access);
  },
  clear() {
    const storage = safeStorage();
    if (!storage) return;
    storage.removeItem(ACCESS_KEY);
    storage.removeItem(REFRESH_KEY);
  },
};

let sessionExpiredHandler = null;

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = typeof handler === 'function' ? handler : null;
}

function notifySessionExpired() {
  if (sessionExpiredHandler) sessionExpiredHandler();
}

function stringifyValue(value) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(stringifyValue).join(' ');
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([, nested]) => stringifyValue(nested))
      .filter(Boolean)
      .join(' ');
  }
  return String(value);
}

function parseErrorData(data) {
  const fields = {};
  const general = [];
  if (data === null || data === undefined || data === '') {
    return { fields, general: '' };
  }
  if (typeof data === 'string') {
    return { fields, general: data };
  }
  if (Array.isArray(data)) {
    return { fields, general: stringifyValue(data) };
  }
  if (typeof data !== 'object') {
    return { fields, general: String(data) };
  }
  Object.entries(data).forEach(([key, value]) => {
    if (key === 'detail' || key === 'error' || key === 'non_field_errors') {
      const message = stringifyValue(value);
      if (message) general.push(message);
    } else {
      const message = stringifyValue(value);
      if (message) fields[key] = message;
    }
  });
  return { fields, general: general.join(' ') };
}

function defaultMessage(status) {
  switch (status) {
    case 400:
      return 'Datos inválidos. Revisa el formulario e intenta de nuevo.';
    case 401:
      return 'Sesión expirada. Inicia sesión nuevamente.';
    case 403:
      return 'No tienes permisos para realizar esta acción.';
    case 404:
      return 'Recurso no encontrado.';
    case 429:
      return 'Demasiados envíos. Espera un minuto antes de intentar de nuevo.';
    default:
      return status >= 500
        ? 'Error del servidor. Intenta más tarde.'
        : `Error ${status} en la solicitud.`;
  }
}

function buildMessage(status, parsed) {
  if (status === 401 || status === 429) return defaultMessage(status);
  if (parsed.general) return parsed.general;
  const fieldMessages = Object.entries(parsed.fields).map(
    ([field, message]) => `${field}: ${message}`
  );
  if (fieldMessages.length) {
    return status === 400 ? fieldMessages.join(' · ') : defaultMessage(status);
  }
  return defaultMessage(status);
}

export class ApiError extends Error {
  constructor(status, data, customMessage, fallbackStatus) {
    const parsed = parseErrorData(data);
    const effectiveStatus = status || fallbackStatus || 0;
    const message =
      customMessage || (data !== null && data !== undefined && data !== ''
        ? buildMessage(effectiveStatus, parsed)
        : defaultMessage(effectiveStatus));
    super(message);
    this.name = 'ApiError';
    this.status = effectiveStatus;
    this.data = data;
    this.fields = parsed.fields;
    this.detail = parsed.general;
  }
}

async function parseResponseBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function doFetch(path, { method = 'GET', body, headers = {}, token } = {}) {
  const finalHeaders = { Accept: 'application/json', ...headers };
  let payload;

  if (body !== undefined && body !== null) {
    if (body instanceof FormData) {
      payload = body;
    } else {
      finalHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }

  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: finalHeaders,
      body: payload,
    });
  } catch {
    throw new ApiError(0, null, 'No se pudo conectar con el servidor. Revisa tu conexión.');
  }

  const data = await parseResponseBody(response);
  if (!response.ok) {
    throw new ApiError(response.status, data);
  }
  return data;
}

let refreshPromise = null;

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  const refresh = tokenStore.refresh;
  if (!refresh) {
    throw new ApiError(401, null, 'Sesión expirada. Inicia sesión nuevamente.');
  }

  refreshPromise = (async () => {
    let response;
    try {
      response = await fetch(`${API_BASE}/auth/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refresh }),
      });
    } catch {
      throw new ApiError(0, null, 'No se pudo conectar con el servidor. Revisa tu conexión.');
    }

    const data = await parseResponseBody(response);
    if (!response.ok || !data || !data.access) {
      throw new ApiError(401, data, 'Sesión expirada. Inicia sesión nuevamente.');
    }
    tokenStore.setAccess(data.access);
    return data.access;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

/**
 * Realiza una solicitud a la API.
 * `auth`:
 *  - true (default): endpoint protegido. Adjunta token, refresca en 401 y reintenta.
 *  - 'optional': endpoint público o ciudadano. Adjunta token si existe; si el token
 *    vence y no se puede refrescar, reintenta sin autenticación.
 *  - false: nunca adjunta token ni intenta refrescar (login, registro, refresh).
 */
export async function apiRequest(path, opts = {}) {
  const { method = 'GET', body, headers = {}, auth = true } = opts;

  if (auth === false) {
    return doFetch(path, { method, body, headers, token: null });
  }

  const initialToken = tokenStore.access;
  try {
    return await doFetch(path, { method, body, headers, token: initialToken });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    const optional = auth === 'optional';

    if (!initialToken && (optional || !tokenStore.refresh)) {
      // No había token que renovar; si era opcional, el 401 es la respuesta real.
      throw error;
    }

    let refreshedToken = null;
    if (tokenStore.refresh) {
      try {
        refreshedToken = await refreshAccessToken();
      } catch {
        tokenStore.clear();
        notifySessionExpired();
        if (!optional) {
          throw new ApiError(401, null, 'Sesión expirada. Inicia sesión nuevamente.');
        }
      }
    } else {
      tokenStore.clear();
      notifySessionExpired();
      if (!optional) {
        throw new ApiError(401, null, 'Sesión expirada. Inicia sesión nuevamente.');
      }
    }

    if (refreshedToken) {
      return doFetch(path, { method, body, headers, token: refreshedToken });
    }

    // Endpoint público: si la autenticación falló, reintenta como anónimo.
    return doFetch(path, { method, body, headers, token: null });
  }
}

export function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    searchParams.set(key, String(value));
  });
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

const withQuery = (path, params) => `${path}${buildQuery(params)}`;

/* ------------------------------------------------------------------ */
/* Autenticación                                                       */
/* ------------------------------------------------------------------ */

export const authApi = {
  login: (username, password) =>
    apiRequest('/auth/login/', {
      method: 'POST',
      body: { username, password },
      auth: false,
    }),
  registro: (payload) =>
    apiRequest('/auth/registro/', {
      method: 'POST',
      body: payload,
      auth: false,
    }),
  me: () => apiRequest('/auth/me/'),
  actualizarMe: (payload) =>
    apiRequest('/auth/me/', { method: 'PATCH', body: payload }),
};

/* ------------------------------------------------------------------ */
/* Catálogos y recursos                                                */
/* ------------------------------------------------------------------ */

export const api = {
  auth: authApi,

  lineas: {
    listar: (params) => apiRequest(withQuery('/lineas/', params), { auth: 'optional' }),
    obtener: (id) => apiRequest(`/lineas/${id}/`, { auth: 'optional' }),
    crear: (payload) => apiRequest('/lineas/', { method: 'POST', body: payload }),
    actualizar: (id, payload) =>
      apiRequest(`/lineas/${id}/`, { method: 'PUT', body: payload }),
    parcial: (id, payload) =>
      apiRequest(`/lineas/${id}/`, { method: 'PATCH', body: payload }),
    eliminar: (id) => apiRequest(`/lineas/${id}/`, { method: 'DELETE' }),
  },

  variantes: {
    listar: (params) => apiRequest(withQuery('/variantes/', params), { auth: 'optional' }),
    obtener: (id) => apiRequest(`/variantes/${id}/`, { auth: 'optional' }),
    crear: (payload) => apiRequest('/variantes/', { method: 'POST', body: payload }),
    actualizar: (id, payload) =>
      apiRequest(`/variantes/${id}/`, { method: 'PUT', body: payload }),
    parcial: (id, payload) =>
      apiRequest(`/variantes/${id}/`, { method: 'PATCH', body: payload }),
    eliminar: (id) => apiRequest(`/variantes/${id}/`, { method: 'DELETE' }),
  },

  paradas: {
    listar: (params) => apiRequest(withQuery('/paradas/', params), { auth: 'optional' }),
    obtener: (id) => apiRequest(`/paradas/${id}/`, { auth: 'optional' }),
    crear: (payload) => apiRequest('/paradas/', { method: 'POST', body: payload }),
    actualizar: (id, payload) =>
      apiRequest(`/paradas/${id}/`, { method: 'PUT', body: payload }),
    parcial: (id, payload) =>
      apiRequest(`/paradas/${id}/`, { method: 'PATCH', body: payload }),
    eliminar: (id) => apiRequest(`/paradas/${id}/`, { method: 'DELETE' }),
  },

  rutaParadas: {
    listar: (params) => apiRequest(withQuery('/ruta-paradas/', params)),
    obtener: (id) => apiRequest(`/ruta-paradas/${id}/`),
    crear: (payload) => apiRequest('/ruta-paradas/', { method: 'POST', body: payload }),
    actualizar: (id, payload) =>
      apiRequest(`/ruta-paradas/${id}/`, { method: 'PUT', body: payload }),
    parcial: (id, payload) =>
      apiRequest(`/ruta-paradas/${id}/`, { method: 'PATCH', body: payload }),
    eliminar: (id) => apiRequest(`/ruta-paradas/${id}/`, { method: 'DELETE' }),
  },

  puntos: {
    listar: (params) =>
      apiRequest(withQuery('/puntos-interes/', params), { auth: 'optional' }),
    obtener: (id) => apiRequest(`/puntos-interes/${id}/`, { auth: 'optional' }),
    crear: (payload) =>
      apiRequest('/puntos-interes/', { method: 'POST', body: payload, auth: 'optional' }),
    actualizar: (id, payload) =>
      apiRequest(`/puntos-interes/${id}/`, { method: 'PUT', body: payload }),
    parcial: (id, payload) =>
      apiRequest(`/puntos-interes/${id}/`, { method: 'PATCH', body: payload }),
    eliminar: (id) => apiRequest(`/puntos-interes/${id}/`, { method: 'DELETE' }),
    moderar: (id, estado) =>
      apiRequest(`/puntos-interes/${id}/moderar/`, {
        method: 'PATCH',
        body: { estado },
      }),
    moderarLote: (ids, estado) =>
      apiRequest('/puntos-interes/moderar-lote/', {
        method: 'POST',
        body: { ids, estado },
      }),
  },

  incidentes: {
    listar: (params) =>
      apiRequest(withQuery('/incidentes/', params), { auth: 'optional' }),
    obtener: (id) => apiRequest(`/incidentes/${id}/`, { auth: 'optional' }),
    crear: (payload) =>
      apiRequest('/incidentes/', { method: 'POST', body: payload, auth: 'optional' }),
    actualizar: (id, payload) =>
      apiRequest(`/incidentes/${id}/`, { method: 'PUT', body: payload }),
    parcial: (id, payload) =>
      apiRequest(`/incidentes/${id}/`, { method: 'PATCH', body: payload }),
    eliminar: (id) => apiRequest(`/incidentes/${id}/`, { method: 'DELETE' }),
    moderar: (id, estado) =>
      apiRequest(`/incidentes/${id}/moderar/`, {
        method: 'PATCH',
        body: { estado },
      }),
    moderarLote: (ids, estado) =>
      apiRequest('/incidentes/moderar-lote/', {
        method: 'POST',
        body: { ids, estado },
      }),
  },

  usuarios: {
    listar: (params) => apiRequest(withQuery('/usuarios/', params)),
    obtener: (id) => apiRequest(`/usuarios/${id}/`),
    crear: (payload) => apiRequest('/usuarios/', { method: 'POST', body: payload }),
    actualizar: (id, payload) =>
      apiRequest(`/usuarios/${id}/`, { method: 'PUT', body: payload }),
    parcial: (id, payload) =>
      apiRequest(`/usuarios/${id}/`, { method: 'PATCH', body: payload }),
    eliminar: (id) => apiRequest(`/usuarios/${id}/`, { method: 'DELETE' }),
  },

  grupos: {
    listar: () => apiRequest('/grupos/'),
  },

  publico: {
    buscar: ({ q, punto_id }) =>
      apiRequest(withQuery('/buscar/', { q, punto_id }), { auth: 'optional' }),
    paradasCercanas: (lat, lon) =>
      apiRequest(withQuery('/paradas-cercanas/', { lat, lon }), { auth: 'optional' }),
    recomendarRutas: ({ lat_origen, lon_origen, lat_destino, lon_destino }) =>
      apiRequest(
        withQuery('/recomendar-rutas/', {
          lat_origen,
          lon_origen,
          lat_destino,
          lon_destino,
        }),
        { auth: 'optional' }
      ),
  },
};

/* ------------------------------------------------------------------ */
/* Exports planos usados por las vistas públicas                       */
/* ------------------------------------------------------------------ */

export const obtenerLineas = (params) => api.lineas.listar(params);
export const obtenerVariantes = (params) => api.variantes.listar(params);
export const obtenerParadas = (params) => api.paradas.listar(params);
export const obtenerPuntosInteres = (params) => api.puntos.listar(params);
export const obtenerIncidentes = (params) => api.incidentes.listar(params);
export const crearIncidente = (payload) => api.incidentes.crear(payload);
export const crearPuntoInteres = (payload) => api.puntos.crear(payload);
export const buscarRuta = (params) => api.publico.buscar(params);
export const obtenerParadasCercanas = (lat, lon) => api.publico.paradasCercanas(lat, lon);
export const recomendarRutas = (params) => api.publico.recomendarRutas(params);
