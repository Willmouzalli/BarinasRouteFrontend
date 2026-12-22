import { api } from '../../api.js';
import { confirmDialog, errorMessage, escapeHtml, formatFecha, toast } from '../../ui.js';
import {
  ESTADOS_MODERACION,
  TIPOS_INCIDENTE,
  estadoBadge,
  optionsHtml,
  setPanelStatus,
} from './common.js';

const ESTADO_LABELS = Object.fromEntries(ESTADOS_MODERACION.map((e) => [e.value, e.label]));

const TEMPLATE = `
  <div class="br-panel-header">
    <div>
      <h1>Incidentes</h1>
      <p class="br-muted">Moderación de reportes ciudadanos de incidentes viales.</p>
    </div>
    <button type="button" class="br-btn-secondary" id="btn-refresh">↻ Actualizar</button>
  </div>

  <form id="form-filtros" class="br-filters">
    <label class="br-label">
      <span>Estado</span>
      <select name="estado" class="br-select">${optionsHtml(ESTADOS_MODERACION, '', 'Todos')}</select>
    </label>
    <label class="br-label">
      <span>Tipo</span>
      <select name="tipo" class="br-select">${optionsHtml(TIPOS_INCIDENTE, '', 'Todos')}</select>
    </label>
    <label class="br-label">
      <span>Línea</span>
      <select name="linea" id="filtro-linea" class="br-select"><option value="">Todas</option></select>
    </label>
    <label class="br-label br-filter-search">
      <span>Buscar</span>
      <input type="search" name="search" class="br-input" placeholder="Título o descripción..." />
    </label>
    <div class="br-filter-actions">
      <button type="submit" class="br-btn-azul">Filtrar</button>
      <button type="button" class="br-btn-secondary" id="btn-limpiar">Limpiar</button>
    </div>
  </form>

  <div class="br-batch-bar">
    <span id="seleccion-count" class="br-muted">0 seleccionados</span>
    <button type="button" class="br-btn-success" data-lote="aprobado" disabled>Aprobar seleccionados</button>
    <button type="button" class="br-btn-danger" data-lote="rechazado" disabled>Rechazar seleccionados</button>
    <button type="button" class="br-btn-secondary" data-lote="pendiente" disabled>Marcar pendientes</button>
  </div>

  <div id="panel-status" class="br-panel-status" hidden></div>
  <div id="tabla-contenedor" class="br-table-wrap">
    <p class="br-muted">Cargando incidentes...</p>
  </div>
`;

export function renderIncidentesPanel(container) {
  container.innerHTML = TEMPLATE;

  const form = container.querySelector('#form-filtros');
  const tablaContenedor = container.querySelector('#tabla-contenedor');
  const statusEl = container.querySelector('#panel-status');
  const countEl = container.querySelector('#seleccion-count');
  const loteButtons = container.querySelectorAll('[data-lote]');
  const filtroLinea = container.querySelector('#filtro-linea');
  const btnRefresh = container.querySelector('#btn-refresh');
  const btnLimpiar = container.querySelector('#btn-limpiar');

  let lineas = [];
  const seleccionados = new Set();

  function actualizarBarraLote() {
    countEl.textContent = `${seleccionados.size} seleccionado${seleccionados.size === 1 ? '' : 's'}`;
    loteButtons.forEach((btn) => {
      btn.disabled = seleccionados.size === 0;
    });
  }

  function paramsFiltros() {
    const fd = new FormData(form);
    return {
      estado: String(fd.get('estado') || ''),
      tipo: String(fd.get('tipo') || ''),
      linea: String(fd.get('linea') || ''),
      search: String(fd.get('search') || '').trim(),
    };
  }

  function renderTabla(items) {
    if (!items.length) {
      tablaContenedor.innerHTML = `<p class="br-muted">${escapeHtml(
        'No se encontraron incidentes con los filtros seleccionados.'
      )}</p>`;
      return;
    }

    tablaContenedor.innerHTML = `
      <table class="br-table">
        <thead>
          <tr>
            <th><input type="checkbox" id="check-all" aria-label="Seleccionar todos" /></th>
            <th>ID</th>
            <th>Título / Tipo</th>
            <th>Línea</th>
            <th>Ubicación</th>
            <th>Usuario</th>
            <th>Estado</th>
            <th>Fecha</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${
            items
              .map((inc) => {
                const tieneCoords = inc.latitud !== null && inc.longitud !== null;
                return `
                <tr data-id="${escapeHtml(inc.id)}">
                  <td>
                    <input
                      type="checkbox"
                      class="row-check"
                      data-id="${escapeHtml(inc.id)}"
                      ${seleccionados.has(Number(inc.id)) ? 'checked' : ''}
                      aria-label="Seleccionar incidente ${escapeHtml(inc.id)}"
                    />
                  </td>
                  <td>${escapeHtml(inc.id)}</td>
                  <td>
                    <strong>${escapeHtml(inc.titulo)}</strong>
                    <div class="br-muted br-cell-sub">${escapeHtml(inc.tipo_display || inc.tipo)}</div>
                  </td>
                  <td>${escapeHtml(inc.linea_nombre || '—')}</td>
                  <td>${
                    tieneCoords
                      ? `${escapeHtml(inc.latitud)}, ${escapeHtml(inc.longitud)}`
                      : '<span class="br-muted">Sin coordenadas</span>'
                  }</td>
                  <td>${inc.usuario !== null && inc.usuario !== undefined ? `#${escapeHtml(inc.usuario)}` : '<span class="br-muted">Anónimo</span>'}</td>
                  <td>${estadoBadge(inc.estado, inc.estado_display)}</td>
                  <td>${escapeHtml(formatFecha(inc.fecha_creacion))}</td>
                  <td class="br-actions-cell">
                    ${inc.estado !== 'aprobado' ? `<button type="button" class="br-btn-mini br-btn-success" data-moderar="aprobado" data-id="${escapeHtml(inc.id)}">Aprobar</button>` : ''}
                    ${inc.estado !== 'rechazado' ? `<button type="button" class="br-btn-mini br-btn-danger" data-moderar="rechazado" data-id="${escapeHtml(inc.id)}">Rechazar</button>` : ''}
                    ${inc.estado !== 'pendiente' ? `<button type="button" class="br-btn-mini br-btn-secondary" data-moderar="pendiente" data-id="${escapeHtml(inc.id)}">Pendiente</button>` : ''}
                  </td>
                </tr>
              `;
              })
              .join('')
          }
        </tbody>
      </table>
    `;

    const checkAll = tablaContenedor.querySelector('#check-all');
    if (checkAll) {
      checkAll.checked = items.length > 0 && items.every((inc) => seleccionados.has(Number(inc.id)));
      checkAll.addEventListener('change', () => {
        if (checkAll.checked) {
          items.forEach((inc) => seleccionados.add(Number(inc.id)));
        } else {
          seleccionados.clear();
        }
        tablaContenedor.querySelectorAll('.row-check').forEach((checkbox) => {
          checkbox.checked = checkAll.checked;
        });
        actualizarBarraLote();
      });
    }

    tablaContenedor.querySelectorAll('.row-check').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        const id = Number(checkbox.dataset.id);
        if (checkbox.checked) seleccionados.add(id);
        else seleccionados.delete(id);
        if (checkAll) {
          checkAll.checked = items.every((inc) => seleccionados.has(Number(inc.id)));
        }
        actualizarBarraLote();
      });
    });

    tablaContenedor.querySelectorAll('[data-moderar]').forEach((btn) => {
      btn.addEventListener('click', () => moderarUno(Number(btn.dataset.id), btn.dataset.moderar));
    });
  }

  async function cargar() {
    setPanelStatus(statusEl, null);
    try {
      const params = paramsFiltros();
      const items = await api.incidentes.listar(params);
      if (!container.isConnected) return;
      seleccionados.clear();
      actualizarBarraLote();
      renderTabla(Array.isArray(items) ? items : []);
    } catch (error) {
      if (!container.isConnected) return;
      setPanelStatus(statusEl, errorMessage(error), 'error');
      tablaContenedor.innerHTML = '<p class="br-muted">No se pudieron cargar los incidentes.</p>';
    }
  }

  async function moderarUno(id, estado) {
    try {
      await api.incidentes.moderar(id, estado);
      toast(`Incidente #${id} marcado como ${ESTADO_LABELS[estado] || estado}.`, 'success');
      await cargar();
    } catch (error) {
      setPanelStatus(statusEl, errorMessage(error), 'error');
      toast(errorMessage(error), 'error');
    }
  }

  async function moderarLote(estado) {
    const ids = [...seleccionados];
    if (!ids.length) return;
    const label = ESTADO_LABELS[estado] || estado;
    const ok = await confirmDialog(
      `¿Marcar ${ids.length} incidente${ids.length === 1 ? '' : 's'} como "${label}"?`,
      { title: 'Moderación en lote', confirmLabel: 'Confirmar' }
    );
    if (!ok) return;
    try {
      const result = await api.incidentes.moderarLote(ids, estado);
      toast(`Se actualizaron ${result.actualizados ?? ids.length} incidentes.`, 'success');
      await cargar();
    } catch (error) {
      setPanelStatus(statusEl, errorMessage(error), 'error');
      toast(errorMessage(error), 'error');
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    cargar();
  });

  btnLimpiar.addEventListener('click', () => {
    form.reset();
    cargar();
  });

  btnRefresh.addEventListener('click', () => cargar());

  loteButtons.forEach((btn) => {
    btn.addEventListener('click', () => moderarLote(btn.dataset.lote));
  });

  (async () => {
    try {
      lineas = await api.lineas.listar();
      if (filtroLinea) {
        filtroLinea.innerHTML = optionsHtml(
          lineas.map((l) => ({ value: l.id, label: `${l.codigo} — ${l.nombre}` })),
          '',
          'Todas'
        );
      }
    } catch (error) {
      console.warn('No se pudieron cargar líneas para el filtro:', error);
    }
    if (container.isConnected) await cargar();
  })();
}
