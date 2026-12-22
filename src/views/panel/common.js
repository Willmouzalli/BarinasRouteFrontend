import { escapeHtml } from '../../ui.js';

export const ESTADOS_MODERACION = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'aprobado', label: 'Aprobado' },
  { value: 'rechazado', label: 'Rechazado' },
];

export const TIPOS_INCIDENTE = [
  { value: 'desvio', label: 'Desvío de Ruta' },
  { value: 'tranca', label: 'Cierre de Vía / Tranca' },
  { value: 'retraso', label: 'Retraso Fuerte / Sin Unidades' },
  { value: 'accidente', label: 'Accidente Vial' },
];

export const CATEGORIAS_PUNTO = [
  { value: 'salud', label: 'Salud / Hospitales' },
  { value: 'educacion', label: 'Educación / Universidades' },
  { value: 'comercial', label: 'Centros Comerciales y Mercados' },
  { value: 'transporte', label: 'Terminales y Transporte' },
  { value: 'interes_general', label: 'Plazas y Sitios Públicos' },
];

export const SENTIDOS_VARIANTE = [
  { value: 'ida', label: 'Ida' },
  { value: 'vuelta', label: 'Vuelta' },
  { value: 'circular', label: 'Circular' },
];

export const ROLES_PERFIL = [
  { value: 'usuario', label: 'Usuario / Ciudadano' },
  { value: 'gestor', label: 'Gestor de Transporte' },
  { value: 'administrador', label: 'Administrador' },
];

export function estadoBadge(estado, label) {
  return `<span class="br-badge br-badge-${escapeHtml(estado || 'neutral')}">${escapeHtml(
    label || estado || '—'
  )}</span>`;
}

export function activoBadge(activo) {
  return activo
    ? '<span class="br-badge br-badge-aprobado">Activa</span>'
    : '<span class="br-badge br-badge-rechazado">Inactiva</span>';
}

export function optionsHtml(items, selectedValue, placeholder = null) {
  const selected = selectedValue === null || selectedValue === undefined ? '' : String(selectedValue);
  const base = placeholder !== null ? `<option value="">${escapeHtml(placeholder)}</option>` : '';
  return (
    base +
    items
      .map((item) => {
        const value = String(item.value);
        return `<option value="${escapeHtml(value)}"${
          value === selected ? ' selected' : ''
        }>${escapeHtml(item.label)}</option>`;
      })
      .join('')
  );
}

export function setPanelStatus(element, message, type = 'info') {
  if (!element) return;
  if (!message) {
    element.hidden = true;
    element.textContent = '';
    return;
  }
  element.hidden = false;
  element.className = `br-panel-status br-panel-status-${type}`;
  element.textContent = message;
}

export function formValue(formData, name) {
  const value = formData.get(name);
  return value === null || value === undefined ? '' : String(value).trim();
}

export function optionalNumber(formData, name) {
  const raw = formValue(formData, name);
  if (raw === '') return null;
  const value = Number(raw);
  return Number.isNaN(value) ? null : value;
}

export function tableEmptyRow(colspan, message = 'No hay registros para mostrar.') {
  return `<tr><td colspan="${colspan}" class="br-table-empty">${escapeHtml(message)}</td></tr>`;
}
