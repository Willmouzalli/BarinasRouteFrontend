import { getCurrentUser } from '../../auth.js';
import { escapeHtml } from '../../ui.js';
import { renderIncidentesPanel } from './incidentes.js';
import { renderPuntosPanel } from './puntos.js';
import { renderLineasPanel } from './lineas.js';
import { renderParadasPanel } from './paradas.js';
import { renderUsuariosPanel } from './usuarios.js';

const SECTIONS = [
  { id: 'incidentes', label: 'Incidentes', icon: '⚠️', render: renderIncidentesPanel },
  { id: 'puntos', label: 'Puntos de interés', icon: '📍', render: renderPuntosPanel },
  { id: 'lineas', label: 'Líneas y Variantes', icon: '🚌', render: renderLineasPanel },
  { id: 'paradas', label: 'Paradas y Orden en Ruta', icon: '🛑', render: renderParadasPanel },
  { id: 'usuarios', label: 'Usuarios y Grupos', icon: '👥', render: renderUsuariosPanel },
];

export const PANEL_SECTION_IDS = SECTIONS.map((section) => section.id);

export function renderPanel(container, { section = 'incidentes' } = {}) {
  const active = SECTIONS.find((item) => item.id === section) || SECTIONS[0];
  const user = getCurrentUser();
  const profile = user?.profile || {};

  container.innerHTML = `
    <div class="br-panel">
      <aside class="br-panel-sidebar">
        <div class="br-panel-brand">
          <h2>Panel de Gestión</h2>
          <p class="br-muted">
            <strong>${escapeHtml(user?.username || '')}</strong>
            <span class="br-badge br-badge-staff">Staff</span>
          </p>
          <p class="br-muted br-panel-role">${escapeHtml(
            profile.role_display || profile.role || ''
          )}</p>
        </div>
        <nav class="br-panel-nav" aria-label="Secciones del panel">
          ${SECTIONS.map(
            (item) => `
            <a href="/panel/${item.id}" data-link class="br-panel-link${
              item.id === active.id ? ' active' : ''
            }">
              <span aria-hidden="true">${item.icon}</span>
              <span>${escapeHtml(item.label)}</span>
            </a>
          `
          ).join('')}
        </nav>
        <div class="br-panel-sidebar-footer">
          <a href="/" data-link class="br-panel-link">← Volver al mapa</a>
          <a href="/perfil" data-link class="br-panel-link">Mi perfil</a>
        </div>
      </aside>
      <section class="br-panel-content" id="panel-content">
        <p class="br-muted">Cargando sección...</p>
      </section>
    </div>
  `;

  const content = container.querySelector('#panel-content');
  if (typeof active.render === 'function') {
    const cleanup = active.render(content);
    return typeof cleanup === 'function' ? cleanup : null;
  }
  return null;
}
