import { api } from '../../api.js';
import {
  confirmDialog,
  errorMessage,
  escapeHtml,
  openModal,
  toast,
} from '../../ui.js';
import {
  SENTIDOS_VARIANTE,
  activoBadge,
  formValue,
  optionsHtml,
  setPanelStatus,
} from './common.js';

const TEMPLATE = `
  <div class="br-panel-header">
    <div>
      <h1>Líneas y Variantes</h1>
      <p class="br-muted">Gestiona líneas de transporte y sus ramales. Prefiere desactivar antes que eliminar.</p>
    </div>
  </div>

  <div id="panel-status" class="br-panel-status" hidden></div>

  <section class="br-panel-card">
    <div class="br-panel-card-header">
      <h2>Líneas</h2>
      <button type="button" class="br-btn-azul" id="btn-nueva-linea">＋ Nueva línea</button>
    </div>
    <form id="form-filtros-lineas" class="br-filters">
      <label class="br-label">
        <span>Estado</span>
        <select name="activo" class="br-select">
          <option value="">Todas</option>
          <option value="true">Solo activas</option>
          <option value="false">Solo inactivas</option>
        </select>
      </label>
      <label class="br-label br-filter-search">
        <span>Buscar</span>
        <input type="search" name="search" class="br-input" placeholder="Código o nombre..." />
      </label>
      <div class="br-filter-actions">
        <button type="submit" class="br-btn-azul">Filtrar</button>
        <button type="button" class="br-btn-secondary" id="btn-limpiar-lineas">Limpiar</button>
      </div>
    </form>
    <div id="lineas-contenedor" class="br-table-wrap">
      <p class="br-muted">Cargando líneas...</p>
    </div>
  </section>

  <section class="br-panel-card">
    <div class="br-panel-card-header">
      <h2>Variantes</h2>
      <button type="button" class="br-btn-azul" id="btn-nueva-variante">＋ Nueva variante</button>
    </div>
    <form id="form-filtros-variantes" class="br-filters">
      <label class="br-label">
        <span>Línea</span>
        <select name="linea" id="filtro-variante-linea" class="br-select">
          <option value="">Todas</option>
        </select>
      </label>
      <label class="br-label br-filter-search">
        <span>Buscar</span>
        <input type="search" name="search" class="br-input" placeholder="Nombre de la variante..." />
      </label>
      <div class="br-filter-actions">
        <button type="submit" class="br-btn-azul">Filtrar</button>
        <button type="button" class="br-btn-secondary" id="btn-limpiar-variantes">Limpiar</button>
      </div>
    </form>
    <div id="variantes-contenedor" class="br-table-wrap">
      <p class="br-muted">Cargando variantes...</p>
    </div>
  </section>
`;

function safeColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || '')) ? value : '#007bff';
}

export function renderLineasPanel(container) {
  container.innerHTML = TEMPLATE;

  const statusEl = container.querySelector('#panel-status');
  const lineasContenedor = container.querySelector('#lineas-contenedor');
  const variantesContenedor = container.querySelector('#variantes-contenedor');
  const formLineas = container.querySelector('#form-filtros-lineas');
  const formVariantes = container.querySelector('#form-filtros-variantes');
  const filtroVarianteLinea = container.querySelector('#filtro-variante-linea');

  let lineasTodas = [];
  let lineasFiltradas = [];
  let variantesFiltradas = [];

  function paramsLineas() {
    const fd = new FormData(formLineas);
    return {
      activo: String(fd.get('activo') || ''),
      search: String(fd.get('search') || '').trim(),
    };
  }

  function paramsVariantes() {
    const fd = new FormData(formVariantes);
    return {
      linea: String(fd.get('linea') || ''),
      search: String(fd.get('search') || '').trim(),
    };
  }

  function actualizarSelectLineas() {
    const actual = filtroVarianteLinea.value;
    filtroVarianteLinea.innerHTML = optionsHtml(
      lineasTodas.map((l) => ({
        value: l.id,
        label: `${l.codigo} — ${l.nombre}${l.activo ? '' : ' (inactiva)'}`,
      })),
      actual,
      'Todas'
    );
  }

  function renderLineas() {
    if (!lineasFiltradas.length) {
      lineasContenedor.innerHTML =
        '<p class="br-muted">No hay líneas con los filtros seleccionados.</p>';
      return;
    }

    lineasContenedor.innerHTML = `
      <table class="br-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Código</th>
            <th>Nombre</th>
            <th>Color</th>
            <th>Tarifa</th>
            <th>Estado</th>
            <th>Variantes</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${lineasFiltradas
            .map((linea) => {
              const color = safeColor(linea.color_hex);
              return `
              <tr>
                <td>${escapeHtml(linea.id)}</td>
                <td><strong>${escapeHtml(linea.codigo)}</strong></td>
                <td>${escapeHtml(linea.nombre)}</td>
                <td>
                  <span class="br-color-swatch" style="background:${color}"></span>
                  <span class="br-muted">${escapeHtml(linea.color_hex)}</span>
                </td>
                <td>${escapeHtml(linea.tarifa)}</td>
                <td>${activoBadge(linea.activo)}</td>
                <td>${Array.isArray(linea.variantes) ? linea.variantes.length : 0}</td>
                <td class="br-actions-cell">
                  <button type="button" class="br-btn-mini br-btn-secondary" data-editar-linea="${escapeHtml(linea.id)}">Editar</button>
                  ${
                    linea.activo
                      ? `<button type="button" class="br-btn-mini br-btn-danger" data-toggle-linea="${escapeHtml(linea.id)}">Desactivar</button>`
                      : `<button type="button" class="br-btn-mini br-btn-success" data-toggle-linea="${escapeHtml(linea.id)}">Activar</button>`
                  }
                  <button type="button" class="br-btn-mini br-btn-outline-danger" data-eliminar-linea="${escapeHtml(linea.id)}">Eliminar</button>
                </td>
              </tr>
            `;
            })
            .join('')}
        </tbody>
      </table>
    `;

    lineasContenedor.querySelectorAll('[data-editar-linea]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const linea = lineasFiltradas.find((l) => l.id === Number(btn.dataset.editarLinea));
        if (linea) abrirFormLinea(linea);
      });
    });

    lineasContenedor.querySelectorAll('[data-toggle-linea]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const linea = lineasFiltradas.find((l) => l.id === Number(btn.dataset.toggleLinea));
        if (linea) alternarActivoLinea(linea);
      });
    });

    lineasContenedor.querySelectorAll('[data-eliminar-linea]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const linea = lineasFiltradas.find((l) => l.id === Number(btn.dataset.eliminarLinea));
        if (linea) eliminarLinea(linea);
      });
    });
  }

  function renderVariantes() {
    if (!variantesFiltradas.length) {
      variantesContenedor.innerHTML =
        '<p class="br-muted">No hay variantes con los filtros seleccionados.</p>';
      return;
    }

    variantesContenedor.innerHTML = `
      <table class="br-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Línea</th>
            <th>Nombre</th>
            <th>Sentido</th>
            <th>Tiempo est.</th>
            <th>Paradas</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${variantesFiltradas
            .map(
              (variante) => `
            <tr>
              <td>${escapeHtml(variante.id)}</td>
              <td><strong>${escapeHtml(variante.linea_codigo)}</strong> — ${escapeHtml(variante.linea_nombre)}</td>
              <td>${escapeHtml(variante.nombre)}</td>
              <td>${escapeHtml(variante.sentido_display || variante.sentido)}</td>
              <td>${escapeHtml(variante.tiempo_estimado_min)} min</td>
              <td>${Array.isArray(variante.paradas_detalle) ? variante.paradas_detalle.length : 0}</td>
              <td class="br-actions-cell">
                <button type="button" class="br-btn-mini br-btn-secondary" data-editar-variante="${escapeHtml(variante.id)}">Editar</button>
                <button type="button" class="br-btn-mini br-btn-outline-danger" data-eliminar-variante="${escapeHtml(variante.id)}">Eliminar</button>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;

    variantesContenedor.querySelectorAll('[data-editar-variante]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const variante = variantesFiltradas.find((v) => v.id === Number(btn.dataset.editarVariante));
        if (variante) abrirFormVariante(variante);
      });
    });

    variantesContenedor.querySelectorAll('[data-eliminar-variante]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const variante = variantesFiltradas.find(
          (v) => v.id === Number(btn.dataset.eliminarVariante)
        );
        if (variante) eliminarVariante(variante);
      });
    });
  }

  async function cargarLineas() {
    try {
      const [filtradas, todas] = await Promise.all([
        api.lineas.listar(paramsLineas()),
        api.lineas.listar(),
      ]);
      if (!container.isConnected) return;
      lineasFiltradas = Array.isArray(filtradas) ? filtradas : [];
      lineasTodas = Array.isArray(todas) ? todas : [];
      actualizarSelectLineas();
      renderLineas();
    } catch (error) {
      if (!container.isConnected) return;
      setPanelStatus(statusEl, errorMessage(error), 'error');
    }
  }

  async function cargarVariantes() {
    try {
      const data = await api.variantes.listar(paramsVariantes());
      if (!container.isConnected) return;
      variantesFiltradas = Array.isArray(data) ? data : [];
      actualizarSelectLineas();
      renderVariantes();
    } catch (error) {
      if (!container.isConnected) return;
      setPanelStatus(statusEl, errorMessage(error), 'error');
    }
  }

  function abrirFormLinea(linea = null) {
    const editing = Boolean(linea);
    openModal({
      title: editing ? `Editar línea ${linea.codigo}` : 'Nueva línea',
      bodyHtml: `
        <div class="br-form-row">
          <label class="br-label">
            <span>Código *</span>
            <input type="text" name="codigo" maxlength="15" required class="br-input" value="${escapeHtml(linea?.codigo || '')}" />
          </label>
          <label class="br-label">
            <span>Nombre *</span>
            <input type="text" name="nombre" maxlength="80" required class="br-input" value="${escapeHtml(linea?.nombre || '')}" />
          </label>
        </div>
        <div class="br-form-row">
          <label class="br-label">
            <span>Color de la línea</span>
            <input type="color" name="color_hex" class="br-color-input" value="${safeColor(linea?.color_hex)}" />
          </label>
          <label class="br-label">
            <span>Tarifa *</span>
            <input type="number" name="tarifa" step="0.01" min="0" required class="br-input" value="${escapeHtml(linea?.tarifa ?? '0.00')}" />
          </label>
        </div>
        <label class="br-checkbox">
          <input type="checkbox" name="activo" ${linea ? (linea.activo ? 'checked' : '') : 'checked'} />
          <span>Línea activa (visible en el mapa público)</span>
        </label>
      `,
      onSubmit: async (fd) => {
        const payload = {
          codigo: formValue(fd, 'codigo'),
          nombre: formValue(fd, 'nombre'),
          color_hex: safeColor(formValue(fd, 'color_hex')),
          tarifa: formValue(fd, 'tarifa') || '0',
          activo: fd.get('activo') === 'on',
        };
        if (editing) await api.lineas.parcial(linea.id, payload);
        else await api.lineas.crear(payload);
        toast(editing ? 'Línea actualizada.' : 'Línea creada.', 'success');
        await cargarLineas();
        await cargarVariantes();
      },
    });
  }

  async function alternarActivoLinea(linea) {
    const nuevoEstado = !linea.activo;
    if (!nuevoEstado) {
      const ok = await confirmDialog(
        `¿Desactivar la línea ${linea.codigo}? Dejará de mostrarse en el mapa público, pero se conservarán sus datos.`,
        { title: 'Desactivar línea', confirmLabel: 'Desactivar' }
      );
      if (!ok) return;
    }
    try {
      await api.lineas.parcial(linea.id, { activo: nuevoEstado });
      toast(`Línea ${nuevoEstado ? 'activada' : 'desactivada'}.`, 'success');
      await cargarLineas();
      await cargarVariantes();
    } catch (error) {
      setPanelStatus(statusEl, errorMessage(error), 'error');
      toast(errorMessage(error), 'error');
    }
  }

  async function eliminarLinea(linea) {
    const ok = await confirmDialog(
      `¿Eliminar permanentemente la línea ${linea.codigo}? Esto eliminará también sus variantes e incidentes asociados. Si solo quieres ocultarla del mapa, usa "Desactivar".`,
      { title: 'Eliminar línea', confirmLabel: 'Eliminar', danger: true }
    );
    if (!ok) return;
    try {
      await api.lineas.eliminar(linea.id);
      toast('Línea eliminada.', 'success');
      await cargarLineas();
      await cargarVariantes();
    } catch (error) {
      setPanelStatus(statusEl, errorMessage(error), 'error');
      toast(errorMessage(error), 'error');
    }
  }

  function abrirFormVariante(variante = null) {
    const editing = Boolean(variante);
    const lineasOptions = optionsHtml(
      lineasTodas.map((l) => ({
        value: l.id,
        label: `${l.codigo} — ${l.nombre}${l.activo ? '' : ' (inactiva)'}`,
      })),
      variante?.linea ?? '',
      'Selecciona una línea'
    );

    openModal({
      title: editing
        ? `Editar variante ${variante.linea_codigo} — ${variante.nombre}`
        : 'Nueva variante',
      bodyHtml: `
        <label class="br-label">
          <span>Línea *</span>
          <select name="linea" required class="br-select">${lineasOptions}</select>
        </label>
        <label class="br-label">
          <span>Nombre de la variante *</span>
          <input type="text" name="nombre" maxlength="80" required class="br-input" value="${escapeHtml(variante?.nombre || '')}" />
        </label>
        <div class="br-form-row">
          <label class="br-label">
            <span>Sentido *</span>
            <select name="sentido" required class="br-select">${optionsHtml(SENTIDOS_VARIANTE, variante?.sentido || 'ida')}</select>
          </label>
          <label class="br-label">
            <span>Tiempo estimado (min) *</span>
            <input type="number" name="tiempo_estimado_min" min="0" step="1" required class="br-input" value="${escapeHtml(variante?.tiempo_estimado_min ?? 45)}" />
          </label>
        </div>
      `,
      onSubmit: async (fd) => {
        const lineaId = Number(formValue(fd, 'linea'));
        if (!lineaId) throw new Error('Selecciona una línea.');
        const tiempo = Number(formValue(fd, 'tiempo_estimado_min'));
        const payload = {
          linea: lineaId,
          nombre: formValue(fd, 'nombre'),
          sentido: formValue(fd, 'sentido'),
          tiempo_estimado_min: Number.isNaN(tiempo) ? 0 : tiempo,
        };
        if (editing) await api.variantes.parcial(variante.id, payload);
        else await api.variantes.crear(payload);
        toast(editing ? 'Variante actualizada.' : 'Variante creada.', 'success');
        await cargarLineas();
        await cargarVariantes();
      },
    });
  }

  async function eliminarVariante(variante) {
    const ok = await confirmDialog(
      `¿Eliminar la variante "${variante.nombre}" de la línea ${variante.linea_codigo}? También se eliminarán sus paradas en ruta asignadas.`,
      { title: 'Eliminar variante', confirmLabel: 'Eliminar', danger: true }
    );
    if (!ok) return;
    try {
      await api.variantes.eliminar(variante.id);
      toast('Variante eliminada.', 'success');
      await cargarLineas();
      await cargarVariantes();
    } catch (error) {
      setPanelStatus(statusEl, errorMessage(error), 'error');
      toast(errorMessage(error), 'error');
    }
  }

  container.querySelector('#btn-nueva-linea').addEventListener('click', () => abrirFormLinea());
  container.querySelector('#btn-nueva-variante').addEventListener('click', () => abrirFormVariante());

  formLineas.addEventListener('submit', (event) => {
    event.preventDefault();
    setPanelStatus(statusEl, null);
    cargarLineas();
  });
  container.querySelector('#btn-limpiar-lineas').addEventListener('click', () => {
    formLineas.reset();
    cargarLineas();
  });

  formVariantes.addEventListener('submit', (event) => {
    event.preventDefault();
    setPanelStatus(statusEl, null);
    cargarVariantes();
  });
  container.querySelector('#btn-limpiar-variantes').addEventListener('click', () => {
    formVariantes.reset();
    cargarVariantes();
  });

  (async () => {
    await cargarLineas();
    if (container.isConnected) await cargarVariantes();
  })();
}
