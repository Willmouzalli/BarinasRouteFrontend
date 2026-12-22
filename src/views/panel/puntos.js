import { api } from '../../api.js';
import { isStaff } from '../../auth.js';
import { abrirFormularioParada, abrirFormularioPunto } from '../../forms.js';
import {
  abrirMenuMapa,
  alHacerClicMapa,
  destruirMapa,
  dibujarPuntosInteres,
  inicializarMapa,
  refrescarMapa,
} from '../../mapa.js';
import { confirmDialog, errorMessage, escapeHtml, toast } from '../../ui.js';
import {
  CATEGORIAS_PUNTO,
  ESTADOS_MODERACION,
  estadoBadge,
  optionsHtml,
  setPanelStatus,
} from './common.js';

const ESTADO_LABELS = Object.fromEntries(ESTADOS_MODERACION.map((e) => [e.value, e.label]));

const TEMPLATE = `
  <div class="br-panel-header">
    <div>
      <h1>Puntos de Interés</h1>
      <p class="br-muted">Moderación de sitios sugeridos por la ciudadanía.</p>
    </div>
    <button type="button" class="br-btn-secondary" id="btn-refresh">↻ Actualizar</button>
  </div>

  <section class="br-panel-card">
    <div class="br-panel-card-header">
      <h2>Mapa de puntos de interés</h2>
      <span class="br-muted">Haz clic en el mapa para consultar coordenadas o crear una parada.</span>
    </div>
    <div id="mapa-panel-puntos" class="br-panel-map"></div>
  </section>

  <form id="form-filtros" class="br-filters">
    <label class="br-label">
      <span>Estado</span>
      <select name="estado" class="br-select">${optionsHtml(ESTADOS_MODERACION, '', 'Todos')}</select>
    </label>
    <label class="br-label">
      <span>Categoría</span>
      <select name="categoria" class="br-select">${optionsHtml(CATEGORIAS_PUNTO, '', 'Todas')}</select>
    </label>
    <label class="br-label br-filter-search">
      <span>Buscar</span>
      <input type="search" name="search" class="br-input" placeholder="Nombre o descripción..." />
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
    <p class="br-muted">Cargando puntos de interés...</p>
  </div>
`;

export function renderPuntosPanel(container) {
  container.innerHTML = TEMPLATE;

  const form = container.querySelector('#form-filtros');
  const tablaContenedor = container.querySelector('#tabla-contenedor');
  const statusEl = container.querySelector('#panel-status');
  const countEl = container.querySelector('#seleccion-count');
  const loteButtons = container.querySelectorAll('[data-lote]');
  const btnRefresh = container.querySelector('#btn-refresh');
  const btnLimpiar = container.querySelector('#btn-limpiar');

  const seleccionados = new Set();

  inicializarMapa('mapa-panel-puntos');
  const detenerClicMapa = alHacerClicMapa(({ latlng }) => {
    const acciones = [];
    if (isStaff()) {
      acciones.push({
        label: '🛑 Crear parada aquí',
        onClick: ({ lat, lng }) => abrirFormularioParada({ lat, lng }),
      });
    }
    abrirMenuMapa(latlng, { acciones, titulo: 'Ubicación seleccionada' });
  });
  refrescarMapa();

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
      categoria: String(fd.get('categoria') || ''),
      search: String(fd.get('search') || '').trim(),
    };
  }

  function renderTabla(items) {
    if (!items.length) {
      tablaContenedor.innerHTML =
        '<p class="br-muted">No se encontraron puntos de interés con los filtros seleccionados.</p>';
      return;
    }

    tablaContenedor.innerHTML = `
      <table class="br-table">
        <thead>
          <tr>
            <th><input type="checkbox" id="check-all" aria-label="Seleccionar todos" /></th>
            <th>ID</th>
            <th>Nombre</th>
            <th>Categoría</th>
            <th>Descripción</th>
            <th>Coordenadas</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${
            items
              .map(
                (punto) => `
              <tr>
                <td>
                  <input
                    type="checkbox"
                    class="row-check"
                    data-id="${escapeHtml(punto.id)}"
                    ${seleccionados.has(Number(punto.id)) ? 'checked' : ''}
                    aria-label="Seleccionar punto ${escapeHtml(punto.id)}"
                  />
                </td>
                <td>${escapeHtml(punto.id)}</td>
                <td><strong>${escapeHtml(punto.nombre)}</strong></td>
                <td>${escapeHtml(punto.categoria_display || punto.categoria)}</td>
                <td>${escapeHtml(punto.descripcion || '—')}</td>
                <td>${escapeHtml(punto.latitud)}, ${escapeHtml(punto.longitud)}</td>
                <td>${estadoBadge(punto.estado, punto.estado_display)}</td>
                <td class="br-actions-cell">
                  <button type="button" class="br-btn-mini br-btn-secondary" data-editar-punto="${escapeHtml(punto.id)}">Editar</button>
                  ${punto.estado !== 'aprobado' ? `<button type="button" class="br-btn-mini br-btn-success" data-moderar="aprobado" data-id="${escapeHtml(punto.id)}">Aprobar</button>` : ''}
                  ${punto.estado !== 'rechazado' ? `<button type="button" class="br-btn-mini br-btn-danger" data-moderar="rechazado" data-id="${escapeHtml(punto.id)}">Rechazar</button>` : ''}
                  ${punto.estado !== 'pendiente' ? `<button type="button" class="br-btn-mini br-btn-secondary" data-moderar="pendiente" data-id="${escapeHtml(punto.id)}">Pendiente</button>` : ''}
                </td>
              </tr>
            `
              )
              .join('')
          }
        </tbody>
      </table>
    `;

    const checkAll = tablaContenedor.querySelector('#check-all');
    if (checkAll) {
      checkAll.checked = items.length > 0 && items.every((p) => seleccionados.has(Number(p.id)));
      checkAll.addEventListener('change', () => {
        if (checkAll.checked) items.forEach((p) => seleccionados.add(Number(p.id)));
        else seleccionados.clear();
        tablaContenedor.querySelectorAll('.row-check').forEach((cb) => {
          cb.checked = checkAll.checked;
        });
        actualizarBarraLote();
      });
    }

    tablaContenedor.querySelectorAll('.row-check').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        const id = Number(checkbox.dataset.id);
        if (checkbox.checked) seleccionados.add(id);
        else seleccionados.delete(id);
        if (checkAll) checkAll.checked = items.every((p) => seleccionados.has(Number(p.id)));
        actualizarBarraLote();
      });
    });

    tablaContenedor.querySelectorAll('[data-editar-punto]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const punto = items.find((p) => Number(p.id) === Number(btn.dataset.editarPunto));
        if (punto) abrirFormularioPunto({ punto, onSaved: cargar });
      });
    });

    tablaContenedor.querySelectorAll('[data-moderar]').forEach((btn) => {
      btn.addEventListener('click', () => moderarUno(Number(btn.dataset.id), btn.dataset.moderar));
    });
  }

  async function cargar() {
    setPanelStatus(statusEl, null);
    try {
      const items = await api.puntos.listar(paramsFiltros());
      if (!container.isConnected) return;
      const lista = Array.isArray(items) ? items : [];
      seleccionados.clear();
      actualizarBarraLote();
      renderTabla(lista);
      dibujarPuntosInteres(lista);
    } catch (error) {
      if (!container.isConnected) return;
      setPanelStatus(statusEl, errorMessage(error), 'error');
      tablaContenedor.innerHTML = '<p class="br-muted">No se pudieron cargar los puntos de interés.</p>';
    }
  }

  async function moderarUno(id, estado) {
    try {
      await api.puntos.moderar(id, estado);
      toast(`Punto #${id} marcado como ${ESTADO_LABELS[estado] || estado}.`, 'success');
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
      `¿Marcar ${ids.length} punto${ids.length === 1 ? '' : 's'} como "${label}"?`,
      { title: 'Moderación en lote', confirmLabel: 'Confirmar' }
    );
    if (!ok) return;
    try {
      const result = await api.puntos.moderarLote(ids, estado);
      toast(`Se actualizaron ${result.actualizados ?? ids.length} puntos.`, 'success');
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

  cargar();

  return () => {
    detenerClicMapa();
    destruirMapa();
  };
}
