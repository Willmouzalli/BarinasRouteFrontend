const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

async function getJSON(endpoint) {
  const response = await fetch(`${API_BASE}${endpoint}`);
  if (!response.ok) {
    throw new Error(`Error ${response.status} en ${endpoint}`);
  }
  return response.json();
}

export function obtenerLineas() {
  return getJSON('/lineas/');
}

export function obtenerVariantes() {
  return getJSON('/variantes/');
}

export function obtenerParadas() {
  return getJSON('/paradas/');
}

export function obtenerPuntosInteres() {
  return getJSON('/puntos-interes/');
}

export function obtenerIncidentes() {
  return getJSON('/incidentes/');
}

export async function crearIncidente(payload) {
  const response = await fetch(`${API_BASE}/incidentes/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detalle =
      data.detail ||
      (typeof data === 'object' ? JSON.stringify(data) : '') ||
      `Error ${response.status}`;
    throw new Error(detalle);
  }
  return data;
}

export async function crearPuntoInteres(payload) {
  const response = await fetch(`${API_BASE}/puntos-interes/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detalle =
      data.detail ||
      (typeof data === 'object' ? JSON.stringify(data) : '') ||
      `Error ${response.status}`;
    throw new Error(detalle);
  }
  return data;
}
