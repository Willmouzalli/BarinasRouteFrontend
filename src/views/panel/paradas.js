import { api } from '../../api.js';
import {
  confirmDialog,
  errorMessage,
  escapeHtml,
  openModal,
  toast,
} from '../../ui.js';
import { formValue, optionsHtml, setPanelStatus } from './common.js';

const TEMPLATE = `
  <div class="br-panel-header">
    <div>
      <h1>Paradas y Orden en Ruta</h1>
      <p class="br-muted">Administra las paradas físicas y la secuencia ordenada de paradas por variante.</p>
    </div>
  </div>

  <div id="panel-status" class="br-panel-status" hidden></div>

  <section class="br-panel-card">
    <div class="br-panel-card-header">
      <h2>Paradas</h2>
      <button type="button" class="br-btn-azul" id="btn-nueva-parada">＋ Nueva parada</button>
    </div>
    <form id="form-filtros-paradas" class="br-filters">
      <label class="br-label br-filter-search">
        <span>Buscar</span>
        <input type="search" name="search" class="br-input" placeholder="Nombre o referencia..." />
      </label>
      <div class="br-filter-actions">
        <button type="submit" class="br-btn-azul">Filtrar</button>
        <button type="button" class="br-btn-secondary" id="btn-limpiar-paradas">Limpiar</button>
      </div>
    </form>
    <div id="paradas-contenedor" class="br-table-wrap">
      <p class="br-muted">Cargando paradas...</p>
    </div>
  </section>

  <section class="br-panel-card">
    <div class="br-panel-card-header">
      <h2>Orden en Ruta</h2>
      <button type="button" class="br-btn-azul" id="btn-agregar-ruta-parada" disabled>
        ＋ Agregar parada a variante
      </button>
    </div>
    <div class="br-filters">
      <label class="br-label br-filter-search">
        <span>Variante</span>
        <select id="selector-variante-ruta" class="br-select">
          <option value="">Selecciona una variante</option>
        </select>
      </label>
      <div class="br-filter-actions">
        <button type="button" class="br-btn-secondary" id="btn-refresh-ruta">↻ Actualizar</button>
      </div>
    </div>
    <div id="ruta-contenedor" class="br-table-wrap">
      <p class="br-muted">Selecciona una variante para ver y editar sus paradas ordenadas.</p>
    </div>
  </section>
`;

export function renderParadasPanel(container) {
  container.innerHTML = TEMPLATE;

  const statusEl = container.querySelector('#panel-status');
  const paradasContenedor = container.querySelector('#paradas-contenedor');
  const rutaContenedor = container.querySelector('#ruta-contenedor');
  const formFiltrosParadas = container.querySelector('#form-filtros-paradas');
  const btnLimpiarParadas = container.querySelector('#btn-limpiar-paradas');
  const selectorVariante = container.querySelector('#selector-variante-ruta');
  const btnAgregarRutaParada = container.querySelector('#btn-agregar-ruta-parada');
  const btnRefreshRuta = container.querySelector('#btn-refresh-ruta');

  let paradasFiltradas = [];
  let paradasCatalogo = [];
  let variantes = [];
  let rutaParadas = [];
  let varianteSeleccionada = '';

  function paramsParadas() {
    const fd = new FormData(formFiltrosParadas);
    return { search: String(fd.get('search') || '').trim() };
  }

  function renderParadas() {
    if (!paradasFiltradas.length) {
      paradasContenedor.innerHTML =
        '<p class="br-muted">No hay paradas con el filtro seleccionado.</p>';
      return;
    }

    paradasContenedor.innerHTML = `
      <table class="br-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Nombre</th>
            <th>Referencia popular</th>
            <th>Latitud</th>
            <th>Longitud</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${paradasFiltradas
            .map(
              (parada) => `
            <tr>
              <td>${escapeHtml(parada.id)}</td>
              <td><strong>${escapeHtml(parada.nombre)}</strong></td>
              <td>${escapeHtml(parada.referencia_popular || '—')}</td>
              <td>${escapeHtml(parada.latitud)}</td>
              <td>${escapeHtml(parada.longitud)}</td>
              <td class="br-actions-cell">
                <button type="button" class="br-btn-mini br-btn-secondary" data-editar-parada="${escapeHtml(parada.id)}">Editar</button>
                <button type="button" class="br-btn-mini br-btn-outline-danger" data-eliminar-parada="${escapeHtml(parada.id)}">Eliminar</button>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;

    paradasContenedor.querySelectorAll('[data-editar-parada]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const parada = paradasFiltradas.find((p) => p.id === Number(btn.dataset.editarParada));
        if (parada) abrirFormParada(parada);
      });
    });

    paradasContenedor.querySelectorAll('[data-eliminar-parada]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const parada = paradasFiltradas.find((p) => p.id === Number(btn.dataset.eliminarParada));
        if (parada) eliminarParada(parada);
      });
    });
  }

  function renderRutaParadas() {
    btnAgregarRutaParada.disabled = !varianteSeleccionada;

    if (!varianteSeleccionada) {
      rutaContenedor.innerHTML =
        '<p class="br-muted">Selecciona una variante para ver y editar sus paradas ordenadas.</p>';
      return;
    }

    if (!rutaParadas.length) {
      rutaContenedor.innerHTML =
        '<p class="br-muted">Esta variante no tiene paradas asignadas todavía.</p>';
      return;
    }

    rutaContenedor.innerHTML = `
      <table class="br-table">
        <thead>
          <tr>
            <th>Orden</th>
            <th>Parada</th>
            <th>Referencia</th>
            <th>Tiempo desde inicio</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${[...rutaParadas]
            .sort((a, b) => a.orden - b.orden)
            .map(
              (item) => `
            <tr>
              <td><strong>${escapeHtml(item.orden)}</strong></td>
              <td>${escapeHtml(item.parada?.nombre || '—')}</td>
              <td>${escapeHtml(item.parada?.referencia_popular || '—')}</td>
              <td>${escapeHtml(item.tiempo_desde_inicio_min)} min</td>
              <td class="br-actions-cell">
                <button type="button" class="br-btn-mini br-btn-secondary" data-editar-ruta-parada="${escapeHtml(item.id)}">Editar</button>
                <button type="button" class="br-btn-mini br-btn-outline-danger" data-eliminar-ruta-parada="${escapeHtml(item.id)}">Quitar</button>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;

    rutaContenedor.querySelectorAll('[data-editar-ruta-parada]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = rutaParadas.find((r) => r.id === Number(btn.dataset.editarRutaParada));
        if (item) abrirFormRutaParada(item);
      });
    });

    rutaContenedor.querySelectorAll('[data-eliminar-ruta-parada]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = rutaParadas.find((r) => r.id === Number(btn.dataset.eliminarRutaParada));
        if (item) eliminarRutaParada(item);
      });
    });
  }

  async function cargarParadas() {
    try {
      const [filtradas, todas] = await Promise.all([
        api.paradas.listar(paramsParadas()),
        api.paradas.listar(),
      ]);
      if (!container.isConnected) return;
      paradasFiltradas = Array.isArray(filtradas) ? filtradas : [];
      paradasCatalogo = Array.isArray(todas) ? todas : [];
      renderParadas();
    } catch (error) {
      if (!container.isConnected) return;
      setPanelStatus(statusEl, errorMessage(error), 'error');
    }
  }

  async function cargarVariantes() {
    try {
      const data = await api.variantes.listar();
      if (!container.isConnected) return;
      variantes = Array.isArray(data) ? data : [];
      const actual = varianteSeleccionada;
      selectorVariante.innerHTML = optionsHtml(
        variantes.map((v) => ({
          value: v.id,
          label: `${v.linea_codigo} — ${v.nombre} (${v.sentido_display || v.sentido})`,
        })),
        actual,
        'Selecciona una variante'
      );
      if (actual) selectorVariante.value = actual;
      renderRutaParadas();
    } catch (error) {
      if (!container.isConnected) return;
      setPanelStatus(statusEl, errorMessage(error), 'error');
    }
  }

  async function cargarRutaParadas() {
    if (!varianteSeleccionada) {
      rutaParadas = [];
      renderRutaParadas();
      return;
    }
    try {
      const data = await api.rutaParadas.listar({ variante: varianteSeleccionada });
      if (!container.isConnected) return;
      rutaParadas = Array.isArray(data) ? data : [];
      renderRutaParadas();
    } catch (error) {
      if (!container.isConnected) return;
      setPanelStatus(statusEl, errorMessage(error), 'error');
    }
  }

  function abrirFormParada(parada = null) {
    const editing = Boolean(parada);
    openModal({
      title: editing ? `Editar parada #${parada.id}` : 'Nueva parada',
      bodyHtml: `
        <label class="br-label">
          <span>Nombre *</span>
          <input type="text" name="nombre" maxlength="120" required class="br-input" value="${escapeHtml(parada?.nombre || '')}" />
        </label>
        <label class="br-label">
          <span>Referencia popular *</span>
          <input type="text" name="referencia_popular" maxlength="200" required class="br-input" value="${escapeHtml(parada?.referencia_popular || '')}" />
        </label>
        <div class="br-form-row">
          <label class="br-label">
            <span>Latitud *</span>
            <input type="number" name="latitud" step="0.000001" required class="br-input" value="${escapeHtml(parada?.latitud ?? '')}" />
          </label>
          <label class="br-label">
            <span>Longitud *</span>
            <input type="number" name="longitud" step="0.000001" required class="br-input" value="${escapeHtml(parada?.longitud ?? '')}" />
          </label>
        </div>
      `,
      onSubmit: async (fd) => {
        const payload = {
          nombre: formValue(fd, 'nombre'),
          referencia_popular: formValue(fd, 'referencia_popular'),
          latitud: Number(formValue(fd, 'latitud')),
          longitud: Number(formValue(fd, 'longitud')),
        };
        if (editing) await api.paradas.parcial(parada.id, payload);
        else await api.paradas.crear(payload);
        toast(editing ? 'Parada actualizada.' : 'Parada creada.', 'success');
        await cargarParadas();
        await cargarRutaParadas();
      },
    });
  }

  async function eliminarParada(parada) {
    const ok = await confirmDialog(
      `¿Eliminar la parada "${parada.nombre}"? También se eliminará de todas las rutas donde esté asignada.`,
      { title: 'Eliminar parada', confirmLabel: 'Eliminar', danger: true }
    );
    if (!ok) return;
    try {
      await api.paradas.eliminar(parada.id);
      toast('Parada eliminada.', 'success');
      await cargarParadas();
      await cargarRutaParadas();
    } catch (error) {
      setPanelStatus(statusEl, errorMessage(error), 'error');
      toast(errorMessage(error), 'error');
    }
  }

  function abrirFormRutaParada(item = null) {
    if (!varianteSeleccionada) {
      toast('Selecciona una variante primero.', 'warning');
      return;
    }
    const editing = Boolean(item);
    const paradasOptions = optionsHtml(
      paradasCatalogo.map((p) => ({
        value: p.id,
        label: `${p.nombre}${p.referencia_popular ? ` — ${p.referencia_popular}` : ''}`,
      })),
      item?.parada?.id ?? '',
      'Selecciona una parada'
    );
    const siguienteOrden = editing
      ? item.orden
      : (rutaParadas.reduce((max, r) => Math.max(max, Number(r.orden) || 0), 0) + 1);
    const siguienteTiempo = editing ? item.tiempo_desde_inicio_min : 0;

    openModal({
      title: editing ? `Editar parada en ruta #${item.id}` : 'Agregar parada a la variante',
      bodyHtml: `
        <label class="br-label">
          <span>Parada *</span>
          <select name="parada_id" required class="br-select">${paradasOptions}</select>
        </label>
        <div class="br-form-row">
          <label class="br-label">
            <span>Orden *</span>
            <input type="number" name="orden" min="1" step="1" required class="br-input" value="${escapeHtml(siguienteOrden)}" />
          </label>
          <label class="br-label">
            <span>Tiempo desde inicio (min)</span>
            <input type="number" name="tiempo_desde_inicio_min" min="0" step="1" class="br-input" value="${escapeHtml(siguienteTiempo ?? 0)}" />
          </label>
        </div>
      `,
      onSubmit: async (fd) => {
        const paradaId = Number(formValue(fd, 'parada_id'));
        if (!paradaId) throw new Error('Selecciona una parada.');
        const orden = Number(formValue(fd, 'orden'));
        if (!orden || orden < 1) throw new Error('El orden debe ser un número mayor o igual a 1.');
        const tiempoRaw = formValue(fd, 'tiempo_desde_inicio_min');
        const tiempo = tiempoRaw === '' ? 0 : Number(tiempoRaw);
        const payload = {
          variante: Number(varianteSeleccionada),
          parada_id: paradaId,
          orden,
          tiempo_desde_inicio_min: Number.isNaN(tiempo) ? 0 : tiempo,
        };
        if (editing) await api.rutaParadas.parcial(item.id, payload);
        else await api.rutaParadas.crear(payload);
        toast(editing ? 'Parada en ruta actualizada.' : 'Parada agregada a la variante.', 'success');
        await cargarRutaParadas();
      },
    });
  }

  async function eliminarRutaParada(item) {
    const ok = await confirmDialog(
      `¿Quitar "${item.parada?.nombre || 'la parada'}" (orden ${item.orden}) de esta variante?`,
      { title: 'Quitar parada de ruta', confirmLabel: 'Quitar', danger: true }
    );
    if (!ok) return;
    try {
      await api.rutaParadas.eliminar(item.id);
      toast('Parada quitada de la ruta.', 'success');
      await cargarRutaParadas();
    } catch (error) {
      setPanelStatus(statusEl, errorMessage(error), 'error');
      toast(errorMessage(error), 'error');
    }
  }

  container.querySelector('#btn-nueva-parada').addEventListener('click', () => abrirFormParada());

  formFiltrosParadas.addEventListener('submit', (event) => {
    event.preventDefault();
    setPanelStatus(statusEl, null);
    cargarParadas();
  });

  btnLimpiarParadas.addEventListener('click', () => {
    formFiltrosParadas.reset();
    cargarParadas();
  });

  selectorVariante.addEventListener('change', (event) => {
    varianteSeleccionada = event.target.value;
    setPanelStatus(statusEl, null);
    cargarRutaParadas();
  });

  btnAgregarRutaParada.addEventListener('click', () => abrirFormRutaParada());
  btnRefreshRuta.addEventListener('click', () => cargarRutaParadas());

  (async () => {
    await Promise.all([cargarParadas(), cargarVariantes()]);
  })();
}
