import {
  obtenerLineas,
  obtenerVariantes,
  obtenerParadas,
  obtenerPuntosInteres,
  obtenerIncidentes,
  crearIncidente,
  crearPuntoInteres,
  buscarRuta,
  obtenerParadasCercanas,
  recomendarRutas,
} from '../api.js';
import {
  inicializarMapa,
  dibujarParadas,
  dibujarPuntosInteres,
  dibujarIncidentes,
  dibujarVariante,
  dibujarRutaCoordenadas,
  limpiarVariante,
  refrescarMapa,
  enfocarCoordenada,
  dibujarUbicacionUsuario,
  destruirMapa,
  alHacerClicMapa,
  abrirMenuMapa,
  marcarSeleccionMapa,
  limpiarSeleccionMapa,
} from '../mapa.js';
import { isStaff } from '../auth.js';
import { abrirFormularioParada } from '../forms.js';
import {
  escapeHtml,
  errorMessage,
  formatearCoordenada,
  leerCoordenadasFormulario,
  redondearCoordenada,
  setCoordenadasEnFormulario,
  toast,
} from '../ui.js';

const TEMPLATE = `
  <div class="br-container">
    <header class="br-header">
      <div>
        <span class="br-location-badge">📍 Barinas, Venezuela</span>
        <h1 class="br-brand-title">Asistente de Movilidad de las Rutas Urbanas</h1>
        <p class="br-header-subtitle">
          Activa tu GPS para ubicar paradas cercanas, busca un destino o haz clic en el mapa para
          consultar líneas, variantes y reportes viales.
        </p>
        <p id="estado-api" class="br-status">Cargando datos desde la API REST...</p>
      </div>

      <div class="br-header-actions">
        <div class="br-header-links">
          <button id="btn-gps" type="button" class="br-btn-gps">📍 Mi Ubicación (GPS)</button>
          <button type="button" class="br-btn-outline-primary" data-scroll-target="seccion-sugerir">
            ＋ Sugerir Lugar
          </button>
          <button type="button" class="br-btn-outline-danger" data-scroll-target="seccion-reportar">
            ⚠️ Reportar Incidente
          </button>
          <button id="btn-centrar-mapa" type="button" class="br-btn-secondary">
            🎯 Centrar Barinas
          </button>
        </div>

        <div class="br-controls-top">
          <label for="selector-variante" class="br-control-label"><strong>Variante:</strong></label>
          <select id="selector-variante" class="br-select">
            <option value="">Todas / Vista general</option>
          </select>
        </div>

        <div class="br-gps-box">
          <span id="estado-gps" class="br-gps-status"></span>
        </div>
      </div>
    </header>

    <div class="br-toolbar">
      <div id="chips-frecuentes" class="br-quick-chips">
        <span class="br-quick-label">Frecuentes:</span>
      </div>
    </div>

    <div class="br-workspace">
      <div class="br-map-column">
        <div class="br-map-card">
          <div id="mapa-barinas"></div>
        </div>

        <div class="br-legend-bar">
          <span class="br-legend-title">🗺️ Leyenda:</span>
          <span class="br-legend-item">
            <span class="br-legend-dot" style="background: #dc2626;"></span> Salud
          </span>
          <span class="br-legend-item">
            <span class="br-legend-dot" style="background: #2563eb;"></span> Educación
          </span>
          <span class="br-legend-item">
            <span class="br-legend-dot" style="background: #d97706;"></span> Comercial
          </span>
          <span class="br-legend-item">
            <span class="br-legend-dot" style="background: #0891b2;"></span> Transporte
          </span>
          <span class="br-legend-item">
            <span class="br-legend-dot" style="background: #475569;"></span> Sitios Públicos
          </span>
          <span class="br-legend-item">
            <span class="br-legend-dot" style="background: #eab308;"></span> Incidente Vial
          </span>
          <span class="br-legend-item">
            <span class="br-legend-dot" style="background: #0284c7;"></span> Paradas / Ruta
          </span>
          <span class="br-legend-item">
            <span class="br-legend-dot" style="background: #22c55e;"></span> Tu ubicación GPS
          </span>
        </div>
      </div>

      <aside class="br-side-panel">
        <div class="br-tabs" role="tablist">
          <button type="button" class="br-tab-btn active" data-tab="tab-buscar">Paradas</button>
          <button type="button" class="br-tab-btn" data-tab="tab-sitios">Sitios / Rutas</button>
          <button type="button" class="br-tab-btn" data-tab="tab-variante">Variante</button>
        </div>

        <div id="tab-buscar" class="br-tab-panel active">
          <h2 style="margin: 0 0 0.5rem; font-size: 1.05rem; color: var(--azul-oscuro);">Buscar Paradas</h2>
          <input
            id="buscar-parada"
            type="search"
            class="br-input"
            style="width: 100%;"
            placeholder="Ej: UNELLEZ, Razetti, Rubio..."
          />
          <ul
            id="resultados-paradas"
            style="margin: 0.75rem 0 0; padding-left: 1.15rem; display: grid; gap: 0.45rem; max-height: 340px; overflow-y: auto;"
          ></ul>
        </div>

        <div id="tab-sitios" class="br-tab-panel">
          <h2 style="margin: 0 0 0.5rem; font-size: 1.05rem; color: var(--azul-oscuro);">Alternativas a Sitios Emblemáticos</h2>
          <div class="br-ruta-coords">
            <div class="br-ruta-coords-grid">
              <div>
                <span class="br-ruta-coords-label">Origen</span>
                <strong id="ruta-origen-texto">Sin definir</strong>
              </div>
              <div>
                <span class="br-ruta-coords-label">Destino</span>
                <strong id="ruta-destino-texto">Sin definir</strong>
              </div>
            </div>
            <div class="br-ruta-coords-actions">
              <button type="button" id="btn-recomendar-coords" class="br-btn-azul br-btn-mini">
                🧭 Recomendar ruta
              </button>
              <button type="button" id="btn-limpiar-coords" class="br-btn-secondary br-btn-mini">
                Limpiar
              </button>
            </div>
          </div>
          <label for="selector-sitio" class="br-label" style="margin-bottom: 0.5rem;">
            <span>Selecciona un punto de interés</span>
          </label>
          <select id="selector-sitio" class="br-select" style="width: 100%;">
            <option value="">-- Selecciona un punto de interés --</option>
          </select>
          <div id="resultados-alternativas" style="margin-top: 0.85rem; max-height: 310px; overflow-y: auto;"></div>
          <div id="resultados-recomendacion" style="margin-top: 0.85rem;"></div>
        </div>

        <div id="tab-variante" class="br-tab-panel">
          <div id="detalle-variante">
            <p style="margin: 0; color: var(--text-muted); font-size: 0.9rem;">
              Selecciona una variante arriba para ver su recorrido y paradas ordenadas.
            </p>
          </div>
        </div>
      </aside>
    </div>

    <section id="resumen-cards" class="br-stats-grid"></section>

    <section id="catalogos-detalle" class="br-catalogos-grid"></section>

    <section id="lista-incidentes" class="br-card-section"></section>

    <section class="br-card-section" id="seccion-sugerir">
      <h2>Sugerir Punto de Interés</h2>
      <form id="form-punto" class="br-form-grid">
        <div class="br-form-row">
          <label class="br-label">
            <span>Nombre del sitio *</span>
            <input
              type="text"
              name="nombre"
              maxlength="120"
              required
              class="br-input"
              placeholder="Ej: Plaza Bolívar de Barinas"
            />
          </label>

          <label class="br-label">
            <span>Categoría *</span>
            <select name="categoria" required class="br-select">
              <option value="" disabled selected>Selecciona una categoría</option>
              <option value="salud">Salud / Hospitales</option>
              <option value="educacion">Educación / Universidades</option>
              <option value="comercial">Centros Comerciales y Mercados</option>
              <option value="transporte">Terminales y Transporte</option>
              <option value="interes_general">Plazas y Sitios Públicos</option>
            </select>
          </label>
        </div>

        <label class="br-label">
          <span>Descripción</span>
          <textarea
            name="descripcion"
            rows="2"
            class="br-textarea"
            placeholder="Referencia o detalle del lugar..."
          ></textarea>
        </label>

        <div class="br-form-row">
          <label class="br-label">
            <span>Latitud *</span>
            <input
              type="number"
              step="0.000001"
              name="latitud"
              required
              class="br-input"
              placeholder="8.622600"
            />
          </label>

          <label class="br-label">
            <span>Longitud *</span>
            <input
              type="number"
              step="0.000001"
              name="longitud"
              required
              class="br-input"
              placeholder="-70.207500"
            />
          </label>
        </div>

        <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
          <button type="submit" class="br-btn-verde-outline">Enviar sitio</button>
          <button type="button" class="br-btn-secondary" data-elegir-mapa="punto">
            📍 Elegir en el mapa
          </button>
          <span id="estado-form-punto" style="font-size: 0.9rem;"></span>
        </div>
      </form>
    </section>

    <section class="br-card-section" id="seccion-reportar">
      <h2>Reportar Incidente Vial</h2>
      <form id="form-incidente" class="br-form-grid">
        <div class="br-form-row">
          <label class="br-label">
            <span>Tipo de incidente *</span>
            <select name="tipo" required class="br-select">
              <option value="desvio">Desvío de Ruta</option>
              <option value="tranca">Cierre de Vía / Tranca</option>
              <option value="retraso">Retraso Fuerte / Sin Unidades</option>
              <option value="accidente">Accidente Vial</option>
            </select>
          </label>

          <label class="br-label">
            <span>Línea (opcional)</span>
            <select id="select-linea-incidente" name="linea" class="br-select">
              <option value="">-- Sin línea específica --</option>
            </select>
          </label>
        </div>

        <label class="br-label">
          <span>Título *</span>
          <input
            type="text"
            name="titulo"
            maxlength="120"
            required
            class="br-input"
            placeholder="Ej: Tranca en Av. Cuatricentenaria"
          />
        </label>

        <label class="br-label">
          <span>Descripción *</span>
          <textarea
            name="descripcion"
            rows="3"
            required
            class="br-textarea"
            placeholder="Describe lo que ocurre en la vía..."
          ></textarea>
        </label>

        <div class="br-form-row">
          <label class="br-label">
            <span>Latitud (opcional)</span>
            <input
              type="number"
              step="0.000001"
              name="latitud"
              class="br-input"
              placeholder="8.622600"
            />
          </label>

          <label class="br-label">
            <span>Longitud (opcional)</span>
            <input
              type="number"
              step="0.000001"
              name="longitud"
              class="br-input"
              placeholder="-70.207500"
            />
          </label>
        </div>

        <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
          <button type="submit" class="br-btn-azul">Enviar reporte</button>
          <button type="button" class="br-btn-secondary" data-elegir-mapa="incidente">
            📍 Elegir en el mapa
          </button>
          <span id="estado-form-incidente" style="font-size: 0.9rem;"></span>
        </div>
      </form>
    </section>
  </div>
`;

const ESTADOS_VACIO = 'Sin registros';

export function renderPublicView(container) {
  container.innerHTML = TEMPLATE;

  const estadoEl = container.querySelector('#estado-api');
  const selectorVariante = container.querySelector('#selector-variante');
  const resumenCards = container.querySelector('#resumen-cards');
  const detalleVarianteEl = container.querySelector('#detalle-variante');
  const catalogosDetalleEl = container.querySelector('#catalogos-detalle');
  const listaIncidentesEl = container.querySelector('#lista-incidentes');
  const formIncidente = container.querySelector('#form-incidente');
  const selectLineaIncidente = container.querySelector('#select-linea-incidente');
  const estadoFormIncidente = container.querySelector('#estado-form-incidente');
  const formPunto = container.querySelector('#form-punto');
  const estadoFormPunto = container.querySelector('#estado-form-punto');
  const inputBuscarParada = container.querySelector('#buscar-parada');
  const resultadosParadasEl = container.querySelector('#resultados-paradas');
  const selectorSitio = container.querySelector('#selector-sitio');
  const resultadosAlternativasEl = container.querySelector('#resultados-alternativas');
  const resultadosRecomendacionEl = container.querySelector('#resultados-recomendacion');
  const btnGps = container.querySelector('#btn-gps');
  const btnCentrarMapa = container.querySelector('#btn-centrar-mapa');
  const estadoGps = container.querySelector('#estado-gps');
  const chipsFrecuentesEl = container.querySelector('#chips-frecuentes');
  const tabButtons = container.querySelectorAll('.br-tab-btn');
  const tabPanels = container.querySelectorAll('.br-tab-panel');
  const rutaOrigenTexto = container.querySelector('#ruta-origen-texto');
  const rutaDestinoTexto = container.querySelector('#ruta-destino-texto');
  const btnRecomendarCoords = container.querySelector('#btn-recomendar-coords');
  const btnLimpiarCoords = container.querySelector('#btn-limpiar-coords');

  let variantesCache = [];
  let lineasPorId = new Map();
  let lineasPorCodigo = new Map();
  let paradasCache = [];
  let puntosCache = [];
  let ultimaUbicacion = null;
  let origenRuta = null;
  let destinoRuta = null;
  let modoSeleccionMapa = null;

  inicializarMapa('mapa-barinas');

  function coordsRedondeadas(lat, lng) {
    const latNum = redondearCoordenada(lat);
    const lngNum = redondearCoordenada(lng);
    if (latNum === null || lngNum === null) return null;
    return { lat: latNum, lng: lngNum };
  }

  function textoCoordenadas(coords) {
    if (!coords) return 'Sin definir';
    return `${formatearCoordenada(coords.lat)}, ${formatearCoordenada(coords.lng)}`;
  }

  function actualizarCoordsRutaUI() {
    if (rutaOrigenTexto) rutaOrigenTexto.textContent = textoCoordenadas(origenRuta);
    if (rutaDestinoTexto) rutaDestinoTexto.textContent = textoCoordenadas(destinoRuta);
  }

  function enfocarSeccion(selector, focusSelector) {
    const seccion = container.querySelector(selector);
    seccion?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focusSelector) {
      container.querySelector(focusSelector)?.focus({ preventScroll: true });
    }
  }

  function limpiarModoSeleccionMapa() {
    modoSeleccionMapa = null;
    container.querySelector('#mapa-barinas')?.classList.remove('br-map-picking');
  }

  function activarModoSeleccionMapa(tipo) {
    modoSeleccionMapa = tipo;
    const mapaEl = container.querySelector('#mapa-barinas');
    mapaEl?.classList.add('br-map-picking');
    mapaEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast(
      tipo === 'punto'
        ? 'Haz clic en el mapa para ubicar el punto de interés.'
        : 'Haz clic en el mapa para ubicar el incidente.',
      'info'
    );
  }

  function prellenarIncidente(coords) {
    if (!coords) return;
    setCoordenadasEnFormulario(formIncidente, coords.lat, coords.lng);
    marcarSeleccionMapa(coords.lat, coords.lng, 'Incidente');
    estadoFormIncidente.textContent = '';
    estadoFormIncidente.style.color = 'var(--text-muted)';
    enfocarSeccion('#seccion-reportar', '#form-incidente [name="titulo"]');
  }

  function prellenarPunto(coords) {
    if (!coords) return;
    setCoordenadasEnFormulario(formPunto, coords.lat, coords.lng);
    marcarSeleccionMapa(coords.lat, coords.lng, 'Nuevo punto');
    estadoFormPunto.textContent = '';
    estadoFormPunto.style.color = 'var(--text-muted)';
    enfocarSeccion('#seccion-sugerir', '#form-punto [name="nombre"]');
  }

  function asignarOrigenRuta(coords) {
    if (!coords) return;
    origenRuta = coords;
    actualizarCoordsRutaUI();
    activarPestana('tab-sitios');
    toast(`Origen: ${textoCoordenadas(coords)}`, 'success');
  }

  function asignarDestinoRuta(coords) {
    if (!coords) return;
    destinoRuta = coords;
    actualizarCoordsRutaUI();
    activarPestana('tab-sitios');
    toast(`Destino: ${textoCoordenadas(coords)}`, 'success');
  }

  const detenerClicMapa = alHacerClicMapa(({ latlng }) => {
    const lat = Number(latlng?.lat);
    const lng = Number(latlng?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const coords = coordsRedondeadas(lat, lng);
    if (!coords) return;

    if (modoSeleccionMapa === 'punto') {
      prellenarPunto(coords);
      limpiarModoSeleccionMapa();
      return;
    }
    if (modoSeleccionMapa === 'incidente') {
      prellenarIncidente(coords);
      limpiarModoSeleccionMapa();
      return;
    }

    const acciones = [
      { label: '⚠️ Reportar incidente aquí', onClick: () => prellenarIncidente(coords) },
      { label: '📍 Sugerir lugar aquí', onClick: () => prellenarPunto(coords) },
      { label: '🟢 Usar como origen', onClick: () => asignarOrigenRuta({ lat, lng }) },
      { label: '🎯 Usar como destino', onClick: () => asignarDestinoRuta({ lat, lng }) },
    ];

    if (isStaff()) {
      acciones.push({
        label: '🛑 Crear parada aquí',
        onClick: () =>
          abrirFormularioParada({
            lat: coords.lat,
            lng: coords.lng,
            onSaved: () => iniciarApp(),
          }),
      });
    }

    marcarSeleccionMapa(coords.lat, coords.lng, 'Ubicación seleccionada');
    abrirMenuMapa(latlng, { acciones, titulo: 'Ubicación seleccionada' });
  });

  container.querySelectorAll('[data-elegir-mapa]').forEach((btn) => {
    btn.addEventListener('click', () => activarModoSeleccionMapa(btn.dataset.elegirMapa));
  });

  btnRecomendarCoords?.addEventListener('click', () => recomendarConCoordenadas());
  btnLimpiarCoords?.addEventListener('click', () => {
    origenRuta = null;
    destinoRuta = null;
    actualizarCoordsRutaUI();
    resultadosRecomendacionEl.innerHTML = '';
    limpiarSeleccionMapa();
  });

  actualizarCoordsRutaUI();

  function activarPestana(tabId) {
    tabButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    tabPanels.forEach((panel) => {
      panel.classList.toggle('active', panel.id === tabId);
    });
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => activarPestana(btn.dataset.tab));
  });

  container.querySelectorAll('[data-scroll-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      container
        .querySelector(`#${btn.dataset.scrollTarget}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  btnCentrarMapa.addEventListener('click', () => {
    limpiarVariante();
    selectorVariante.value = '';
    renderizarDetalleVariante(null);
  });

  function distanciaKm(lat1, lon1, lat2, lon2) {
    const toRad = (v) => (v * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function renderizarResultadosParadas(texto = '') {
    const filtro = texto.trim().toLowerCase();
    const filtradas = !filtro
      ? paradasCache
      : paradasCache.filter(
          (p) =>
            (p.nombre || '').toLowerCase().includes(filtro) ||
            (p.referencia_popular || '').toLowerCase().includes(filtro)
        );

    if (!filtradas.length) {
      resultadosParadasEl.innerHTML =
        '<li style="color: var(--text-muted);">No se encontraron paradas con ese texto.</li>';
      return;
    }

    resultadosParadasEl.innerHTML = filtradas
      .map(
        (p) => `
      <li>
        <button
          type="button"
          data-lat="${escapeHtml(p.latitud)}"
          data-lng="${escapeHtml(p.longitud)}"
          data-nombre="${escapeHtml(p.nombre)}"
          data-ref="${escapeHtml(p.referencia_popular || '')}"
          class="btn-ir-parada"
          style="background: none; border: none; color: var(--azul-fuerte); text-decoration: underline; cursor: pointer; padding: 0; font: inherit; text-align: left;"
        >
          <strong>${escapeHtml(p.nombre)}</strong>
        </button>
        ${p.referencia_popular ? ` — <em>${escapeHtml(p.referencia_popular)}</em>` : ''}
      </li>
    `
      )
      .join('');

    resultadosParadasEl.querySelectorAll('.btn-ir-parada').forEach((btn) => {
      btn.addEventListener('click', () => {
        enfocarCoordenada(
          btn.dataset.lat,
          btn.dataset.lng,
          `<strong>${escapeHtml(btn.dataset.nombre)}</strong><br><span>${escapeHtml(btn.dataset.ref)}</span>`
        );
        container
          .querySelector('#mapa-barinas')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  inputBuscarParada.addEventListener('input', (event) => {
    renderizarResultadosParadas(event.target.value);
  });

  function trazarVarianteDesdeAlternativa(codigo, nombreVariante, sentido) {
    const normalizar = (v) => String(v || '').trim().toLowerCase();
    const variante = variantesCache.find(
      (v) =>
        normalizar(v.linea_codigo) === normalizar(codigo) &&
        normalizar(v.nombre) === normalizar(nombreVariante) &&
        normalizar(v.sentido_display) === normalizar(sentido)
    );
    if (!variante) {
      toast('No se encontró la variante en el catálogo actual.', 'warning');
      return;
    }
    const linea = lineasPorId.get(variante.linea);
    selectorVariante.value = String(variante.id);
    dibujarVariante(variante, linea?.color_hex || '#0284c7');
    renderizarDetalleVariante(variante);
    activarPestana('tab-variante');
    container
      .querySelector('#mapa-barinas')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function renderizarRecomendacion(data, color) {
    const opciones = data?.opciones || [];
    if (!opciones.length) {
      resultadosRecomendacionEl.innerHTML = `<p class="br-muted">${escapeHtml(
        data?.mensaje || 'No se encontraron rutas recomendadas para este trayecto.'
      )}</p>`;
      return;
    }

    resultadosRecomendacionEl.innerHTML = `
      <p style="margin: 0 0 0.45rem; font-size: 0.9rem;">
        <strong>Rutas recomendadas (${opciones.length}):</strong>
      </p>
      <div style="display: grid; gap: 0.5rem;">
        ${opciones
          .map(
            (opcion, index) => `
          <div class="br-recomendacion-item">
            <strong>${escapeHtml(opcion.linea_codigo)} — ${escapeHtml(opcion.linea_nombre)}</strong>
            <div class="br-muted" style="font-size: 0.85rem;">
              ${escapeHtml(opcion.variante_nombre)} (${escapeHtml(opcion.sentido)}) · ${escapeHtml(
                opcion.minutos_estimados
              )} min · caminata ${escapeHtml(opcion.caminata_total_m)} m
            </div>
            <div style="font-size: 0.85rem; margin-top: 0.25rem;">
              Sube en <strong>${escapeHtml(opcion.parada_subida?.nombre)}</strong> y baja en
              <strong>${escapeHtml(opcion.parada_bajada?.nombre)}</strong>
              ${opcion.paradas_recorrido ? ` · ${escapeHtml(opcion.paradas_recorrido)} paradas` : ''}
            </div>
            <button type="button" class="br-btn-verde-outline btn-ver-recorrido" data-index="${index}" style="margin-top: 0.4rem;">
              Ver recorrido en el mapa
            </button>
          </div>
        `
          )
          .join('')}
      </div>
    `;

    resultadosRecomendacionEl.querySelectorAll('.btn-ver-recorrido').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opcion = opciones[Number(btn.dataset.index)];
        if (!opcion) return;
        const linea = lineasPorCodigo.get(opcion.linea_codigo);
        dibujarRutaCoordenadas(opcion.coordenadas_ruta, linea?.color_hex || color || '#0284c7');
        container
          .querySelector('#mapa-barinas')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  async function ejecutarRecomendacion(punto) {
    const pLat = Number(punto.latitud);
    const pLng = Number(punto.longitud);
    if (Number.isNaN(pLat) || Number.isNaN(pLng)) return;
    const origen =
      origenRuta ||
      (ultimaUbicacion ? { lat: ultimaUbicacion.lat, lng: ultimaUbicacion.lng } : null);
    if (!origen) {
      toast(
        'Activa "Usar mi ubicación (GPS)" o marca un origen en el mapa para calcular la ruta.',
        'warning'
      );
      return;
    }
    const destino = { lat: pLat, lng: pLng };
    origenRuta = origen;
    destinoRuta = destino;
    actualizarCoordsRutaUI();

    resultadosRecomendacionEl.innerHTML = '<p class="br-muted">Calculando rutas recomendadas...</p>';
    try {
      const data = await recomendarRutas({
        lat_origen: origen.lat,
        lon_origen: origen.lng,
        lat_destino: destino.lat,
        lon_destino: destino.lng,
      });
      renderizarRecomendacion(data, '#0284c7');
    } catch (error) {
      resultadosRecomendacionEl.innerHTML = `<p class="br-form-error-inline">${escapeHtml(
        errorMessage(error)
      )}</p>`;
    }
  }

  async function recomendarConCoordenadas() {
    if (!origenRuta || !destinoRuta) {
      toast(
        'Marca un origen y un destino con las acciones del menú del mapa para calcular la ruta.',
        'warning'
      );
      return;
    }
    activarPestana('tab-sitios');
    resultadosRecomendacionEl.innerHTML = '<p class="br-muted">Calculando rutas recomendadas...</p>';
    try {
      const data = await recomendarRutas({
        lat_origen: origenRuta.lat,
        lon_origen: origenRuta.lng,
        lat_destino: destinoRuta.lat,
        lon_destino: destinoRuta.lng,
      });
      renderizarRecomendacion(data, '#0284c7');
    } catch (error) {
      resultadosRecomendacionEl.innerHTML = `<p class="br-form-error-inline">${escapeHtml(
        errorMessage(error)
      )}</p>`;
    }
  }

  async function renderizarAlternativasSitio(puntoId) {
    if (!puntoId) {
      resultadosAlternativasEl.innerHTML = '';
      resultadosRecomendacionEl.innerHTML = '';
      return;
    }

    const punto = puntosCache.find((pt) => Number(pt.id) === Number(puntoId));
    if (punto) {
      const pLat = Number(punto.latitud);
      const pLng = Number(punto.longitud);
      if (!Number.isNaN(pLat) && !Number.isNaN(pLng)) {
        enfocarCoordenada(
          pLat,
          pLng,
          `<strong>${escapeHtml(punto.nombre)}</strong><br><span>${escapeHtml(
            punto.categoria_display || punto.categoria
          )}</span>`
        );
      }
    }

    resultadosAlternativasEl.innerHTML = '<p class="br-muted">Buscando alternativas...</p>';
    resultadosRecomendacionEl.innerHTML = '';

    try {
      const data = await buscarRuta({ punto_id: puntoId });
      const alternativas = data?.alternativas || [];
      const destino = data?.destino || {};

      resultadosAlternativasEl.innerHTML = `
        <div style="margin: 0 0 0.6rem; font-size: 0.9rem;">
          <strong>${escapeHtml(destino.nombre || punto?.nombre || 'Destino')}</strong>
          ${destino.descripcion ? `<div class="br-muted">${escapeHtml(destino.descripcion)}</div>` : ''}
        </div>
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.75rem;">
          <button type="button" id="btn-recomendar-ruta" class="br-btn-azul">
            🧭 Recomendar ruta desde mi ubicación
          </button>
        </div>
        ${
          alternativas.length
            ? `<p style="margin: 0 0 0.45rem; font-size: 0.9rem;"><strong>Alternativas cercanas al destino:</strong></p>
               <div style="display: grid; gap: 0.5rem;">
                 ${alternativas
                   .map(
                     (alt, index) => `
                   <div class="br-alternativa-item">
                     <strong>${escapeHtml(alt.linea_codigo)} — ${escapeHtml(alt.linea_nombre)}</strong>
                     <div style="font-size: 0.85rem;">
                       ${escapeHtml(alt.variante)} (${escapeHtml(alt.sentido)})
                     </div>
                     <div class="br-muted" style="font-size: 0.85rem;">
                       Parada: ${escapeHtml(alt.parada_nombre)}${
                         alt.referencia ? ` — ${escapeHtml(alt.referencia)}` : ''
                       }
                     </div>
                     <div class="br-muted" style="font-size: 0.85rem;">
                       Caminata: ${escapeHtml(alt.distancia_caminata)} · ${escapeHtml(alt.tiempo_estimado)}
                     </div>
                     <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.35rem;">
                       <button
                         type="button"
                         class="br-btn-verde-outline btn-trazar-alternativa"
                         data-index="${index}"
                       >Trazar variante</button>
                       <button
                         type="button"
                         class="br-btn-secondary btn-ubicar-parada"
                         data-index="${index}"
                       >Ubicar parada</button>
                     </div>
                   </div>
                 `
                   )
                   .join('')}
               </div>`
            : '<p class="br-muted" style="font-size: 0.88rem;">No hay paradas ni líneas cercanas registradas para este destino.</p>'
        }
      `;

      const btnRecomendar = resultadosAlternativasEl.querySelector('#btn-recomendar-ruta');
      if (btnRecomendar) {
        btnRecomendar.addEventListener('click', () => {
          if (punto) ejecutarRecomendacion(punto);
        });
      }

      resultadosAlternativasEl.querySelectorAll('.btn-trazar-alternativa').forEach((btn) => {
        btn.addEventListener('click', () => {
          const alt = alternativas[Number(btn.dataset.index)];
          if (!alt) return;
          trazarVarianteDesdeAlternativa(alt.linea_codigo, alt.variante, alt.sentido);
        });
      });

      resultadosAlternativasEl.querySelectorAll('.btn-ubicar-parada').forEach((btn) => {
        btn.addEventListener('click', () => {
          const alt = alternativas[Number(btn.dataset.index)];
          if (!alt) return;
          enfocarCoordenada(
            alt.lat,
            alt.lng,
            `<strong>${escapeHtml(alt.parada_nombre)}</strong><br><span>${escapeHtml(
              alt.referencia || ''
            )}</span>`
          );
          container
            .querySelector('#mapa-barinas')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
    } catch (error) {
      resultadosAlternativasEl.innerHTML = `<p class="br-form-error-inline">${escapeHtml(
        errorMessage(error)
      )}</p>`;
    }
  }

  selectorSitio.addEventListener('change', (event) => {
    renderizarAlternativasSitio(event.target.value);
  });

  function renderizarChipsFrecuentes() {
    const chips = puntosCache.slice(0, 5);
    chipsFrecuentesEl.innerHTML =
      '<span class="br-quick-label">Frecuentes:</span>' +
      (chips.length
        ? chips
            .map(
              (pt) =>
                `<button type="button" class="br-quick-chip" data-punto-id="${escapeHtml(
                  pt.id
                )}">${escapeHtml(pt.nombre)}</button>`
            )
            .join('')
        : '<span class="br-muted">Sin sitios emblemáticos cargados</span>');

    chipsFrecuentesEl.querySelectorAll('.br-quick-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const puntoId = btn.dataset.puntoId;
        selectorSitio.value = puntoId;
        renderizarAlternativasSitio(puntoId);
        activarPestana('tab-sitios');
        container
          .querySelector('#mapa-barinas')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  btnGps.addEventListener('click', () => {
    if (!navigator.geolocation) {
      estadoGps.textContent = 'Tu navegador no soporta geolocalización.';
      estadoGps.style.color = 'var(--alerta-texto)';
      return;
    }

    estadoGps.textContent = 'Obteniendo ubicación GPS...';
    estadoGps.style.color = 'var(--text-muted)';

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        ultimaUbicacion = { lat: latitude, lng: longitude };
        origenRuta = { lat: latitude, lng: longitude };
        actualizarCoordsRutaUI();
        dibujarUbicacionUsuario(latitude, longitude, 'Tu ubicación GPS');

        try {
          const data = await obtenerParadasCercanas(latitude, longitude);
          const paradasCercanas = data?.paradas || [];
          if (paradasCercanas.length) {
            const cercana = paradasCercanas[0];
            estadoGps.textContent = `Ubicación marcada (${latitude.toFixed(5)}, ${longitude.toFixed(
              5
            )}). Parada más cercana: ${cercana.nombre} a ${Math.round(
              cercana.distancia_metros
            )} m.`;
          } else {
            estadoGps.textContent = `Ubicación marcada (${latitude.toFixed(
              5
            )}, ${longitude.toFixed(5)}). No hay paradas registradas a menos de 600 m.`;
          }
          estadoGps.style.color = 'var(--verde-oscuro)';
        } catch (error) {
          let masCercana = null;
          let menorDist = Infinity;
          paradasCache.forEach((p) => {
            const sLat = Number(p.latitud);
            const sLng = Number(p.longitud);
            if (Number.isNaN(sLat) || Number.isNaN(sLng)) return;
            const d = distanciaKm(latitude, longitude, sLat, sLng);
            if (d < menorDist) {
              menorDist = d;
              masCercana = { ...p, distanciaKm: d };
            }
          });
          if (masCercana) {
            estadoGps.textContent = `Ubicación marcada (${latitude.toFixed(5)}, ${longitude.toFixed(
              5
            )}). Parada más cercana: ${masCercana.nombre} a ${masCercana.distanciaKm.toFixed(2)} km.`;
            estadoGps.style.color = 'var(--verde-oscuro)';
          } else {
            estadoGps.textContent = `Ubicación marcada (${latitude.toFixed(
              5
            )}, ${longitude.toFixed(5)}).`;
            estadoGps.style.color = 'var(--verde-oscuro)';
          }
          if (error?.message) {
            console.warn('No se pudo consultar /paradas-cercanas/:', error.message);
          }
        }
      },
      (err) => {
        estadoGps.textContent = `No se pudo obtener el GPS: ${err.message}`;
        estadoGps.style.color = 'var(--alerta-texto)';
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  function renderizarDetalleVariante(variante) {
    if (!variante) {
      detalleVarianteEl.innerHTML = `
        <p style="margin: 0; color: var(--text-muted); font-size: 0.9rem;">
          Selecciona una variante arriba para ver su recorrido y paradas ordenadas.
        </p>
      `;
      return;
    }

    const paradasOrdenadas = [...(variante.paradas_detalle || [])].sort(
      (a, b) => a.orden - b.orden
    );

    detalleVarianteEl.innerHTML = `
      <h2 style="margin: 0 0 0.35rem; font-size: 1.05rem; color: var(--azul-oscuro);">
        ${escapeHtml(variante.linea_codigo)} — ${escapeHtml(variante.nombre)} (${escapeHtml(
          variante.sentido_display
        )})
      </h2>
      <p style="margin: 0 0 0.75rem; font-size: 0.9rem;">
        Línea: <strong>${escapeHtml(variante.linea_nombre)}</strong> · Tiempo estimado: <span class="br-tarifa-pill">${escapeHtml(
          variante.tiempo_estimado_min
        )} min</span>
      </p>
      ${
        paradasOrdenadas.length
          ? `<ol style="margin: 0; padding-left: 1.2rem; display: grid; gap: 0.4rem; font-size: 0.9rem;">
              ${paradasOrdenadas
                .map(
                  (item) =>
                    `<li><strong>${escapeHtml(
                      item.parada?.nombre || 'Parada'
                    )}</strong> (${escapeHtml(item.tiempo_desde_inicio_min)} min) — <em>${escapeHtml(
                      item.parada?.referencia_popular || ''
                    )}</em></li>`
                )
                .join('')}
            </ol>`
          : '<p style="margin: 0; color: var(--text-muted);">Esta variante aún no tiene paradas asignadas en RutaParada.</p>'
      }
    `;
  }

  function renderizarCatalogos(lineas, paradas, puntos) {
    catalogosDetalleEl.innerHTML = `
      <div class="br-card-section" style="margin-top: 0;">
        <h2>Líneas activas (${lineas.length})</h2>
        <ul style="margin: 0; padding-left: 1.2rem; display: grid; gap: 0.65rem;">
          ${
            lineas
              .map(
                (l) =>
                  `<li><strong>${escapeHtml(l.codigo)}</strong> — ${escapeHtml(
                    l.nombre
                  )} <span class="br-tarifa-pill">Tarifa: ${escapeHtml(l.tarifa)}</span></li>`
              )
              .join('') || '<li>Sin líneas registradas</li>'
          }
        </ul>
      </div>

      <div class="br-card-section" style="margin-top: 0;">
        <h2>Paradas (${paradas.length})</h2>
        <ul style="margin: 0; padding-left: 1.2rem; display: grid; gap: 0.65rem;">
          ${
            paradas
              .map(
                (p) =>
                  `<li><strong>${escapeHtml(p.nombre)}</strong>${
                    p.referencia_popular
                      ? ` — <em>${escapeHtml(p.referencia_popular)}</em>`
                      : ''
                  }</li>`
              )
              .join('') || '<li>Sin paradas registradas</li>'
          }
        </ul>
      </div>

      <div class="br-card-section" style="margin-top: 0;">
        <h2>Puntos de Interés aprobados (${puntos.length})</h2>
        <ul style="margin: 0; padding-left: 1.2rem; display: grid; gap: 0.65rem;">
          ${
            puntos
              .map(
                (pt) =>
                  `<li><strong>${escapeHtml(pt.nombre)}</strong> <span class="br-chip">${escapeHtml(
                    pt.categoria_display || pt.categoria
                  )}</span></li>`
              )
              .join('') || '<li>Sin puntos aprobados</li>'
          }
        </ul>
      </div>
    `;
  }

  function renderizarIncidentes(incidentes) {
    if (!incidentes.length) {
      listaIncidentesEl.innerHTML = `
        <h2>Alertas e Incidentes Viales</h2>
        <p style="margin: 0; color: var(--text-muted);">No hay incidentes aprobados reportados en este momento.</p>
      `;
      return;
    }

    listaIncidentesEl.innerHTML = `
      <h2>Alertas e Incidentes Viales (${incidentes.length})</h2>
      <div style="display: grid; gap: 0.75rem;">
        ${incidentes
          .map(
            (inc) => `
            <article class="br-incidente-item">
              <strong>[${escapeHtml(inc.tipo_display || inc.tipo)}] ${escapeHtml(inc.titulo)}</strong>
              ${inc.linea_nombre ? ` · <small>Línea: ${escapeHtml(inc.linea_nombre)}</small>` : ''}
              <p style="margin: 0.35rem 0 0;">${escapeHtml(inc.descripcion || '')}</p>
            </article>
          `
          )
          .join('')}
      </div>
    `;
  }

  formPunto.addEventListener('submit', async (event) => {
    event.preventDefault();
    estadoFormPunto.textContent = 'Enviando sitio...';
    estadoFormPunto.style.color = 'var(--text-muted)';

    const fd = new FormData(formPunto);
    const coords = leerCoordenadasFormulario(formPunto);
    const payload = {
      nombre: String(fd.get('nombre') || '').trim(),
      categoria: fd.get('categoria'),
      descripcion: String(fd.get('descripcion') || '').trim(),
      latitud: coords.lat,
      longitud: coords.lng,
    };

    try {
      const creado = await crearPuntoInteres(payload);
      formPunto.reset();
      estadoFormPunto.textContent = `Sitio enviado (estado: ${
        creado.estado_display || creado.estado
      }).`;
      estadoFormPunto.style.color = 'var(--verde-oscuro)';
      await iniciarApp();
    } catch (error) {
      estadoFormPunto.textContent = `No se pudo enviar: ${errorMessage(error)}`;
      estadoFormPunto.style.color = 'var(--alerta-texto)';
    }
  });

  formIncidente.addEventListener('submit', async (event) => {
    event.preventDefault();
    estadoFormIncidente.textContent = 'Enviando reporte...';
    estadoFormIncidente.style.color = 'var(--text-muted)';

    const fd = new FormData(formIncidente);
    const coords = leerCoordenadasFormulario(formIncidente);
    const payload = {
      tipo: fd.get('tipo'),
      linea: fd.get('linea') ? Number(fd.get('linea')) : null,
      titulo: String(fd.get('titulo') || '').trim(),
      descripcion: String(fd.get('descripcion') || '').trim(),
      latitud: coords.lat,
      longitud: coords.lng,
    };

    try {
      const creado = await crearIncidente(payload);
      formIncidente.reset();
      estadoFormIncidente.textContent = `Reporte enviado (estado: ${
        creado.estado_display || creado.estado
      }).`;
      estadoFormIncidente.style.color = 'var(--verde-oscuro)';
      await iniciarApp();
    } catch (error) {
      estadoFormIncidente.textContent = `No se pudo enviar: ${errorMessage(error)}`;
      estadoFormIncidente.style.color = 'var(--alerta-texto)';
    }
  });

  selectorVariante.addEventListener('change', (event) => {
    const varianteId = Number(event.target.value);
    if (!varianteId) {
      limpiarVariante();
      renderizarDetalleVariante(null);
      return;
    }

    const variante = variantesCache.find((v) => v.id === varianteId);
    if (!variante) return;

    const linea = lineasPorId.get(variante.linea);
    dibujarVariante(variante, linea?.color_hex || '#0284c7');
    renderizarDetalleVariante(variante);
    activarPestana('tab-variante');
  });

  async function iniciarApp() {
    try {
      const [lineasRaw, variantesRaw, paradasRaw, puntosRaw, incidentesRaw] = await Promise.all([
        obtenerLineas({ activo: 'true' }),
        obtenerVariantes(),
        obtenerParadas(),
        obtenerPuntosInteres(),
        obtenerIncidentes(),
      ]);

      // La vista pública siempre muestra solo contenido aprobado/activo,
      // incluso si quien navega tiene sesión staff abierta.
      const lineas = (Array.isArray(lineasRaw) ? lineasRaw : []).filter((l) => l.activo !== false);
      lineasPorId = new Map(lineas.map((l) => [l.id, l]));
      lineasPorCodigo = new Map(lineas.map((l) => [l.codigo, l]));
      const variantes = (Array.isArray(variantesRaw) ? variantesRaw : []).filter((v) =>
        lineasPorId.has(v.linea)
      );
      const paradas = Array.isArray(paradasRaw) ? paradasRaw : [];
      const puntos = (Array.isArray(puntosRaw) ? puntosRaw : []).filter(
        (p) => p.estado === 'aprobado'
      );
      const incidentes = (Array.isArray(incidentesRaw) ? incidentesRaw : []).filter(
        (inc) => inc.estado === 'aprobado' && inc.latitud !== null && inc.longitud !== null
      );

      variantesCache = variantes;
      paradasCache = paradas;
      puntosCache = puntos;

      renderizarChipsFrecuentes();
      dibujarParadas(paradas);
      dibujarPuntosInteres(puntos);
      dibujarIncidentes(incidentes);
      renderizarResultadosParadas(inputBuscarParada.value || '');
      renderizarCatalogos(lineas, paradas, puntos);
      renderizarIncidentes(incidentes);

      const lineaActual = selectLineaIncidente.value;
      selectLineaIncidente.innerHTML =
        '<option value="">-- Sin línea específica --</option>' +
        lineas
          .map(
            (l) =>
              `<option value="${escapeHtml(l.id)}">${escapeHtml(l.codigo)} - ${escapeHtml(
                l.nombre
              )}</option>`
          )
          .join('');
      if (lineaActual) selectLineaIncidente.value = lineaActual;

      const sitioActual = selectorSitio.value;
      selectorSitio.innerHTML =
        '<option value="">-- Selecciona un punto de interés --</option>' +
        puntos
          .map(
            (pt) => `<option value="${escapeHtml(pt.id)}">${escapeHtml(pt.nombre)}</option>`
          )
          .join('');
      if (sitioActual) selectorSitio.value = sitioActual;

      const varianteActual = selectorVariante.value;
      selectorVariante.innerHTML =
        '<option value="">Todas / Vista general</option>' +
        variantesCache
          .map(
            (v) =>
              `<option value="${escapeHtml(v.id)}">${escapeHtml(v.linea_codigo)} - ${escapeHtml(
                v.nombre
              )} (${escapeHtml(v.sentido_display)})</option>`
          )
          .join('');
      if (varianteActual) selectorVariante.value = varianteActual;

      resumenCards.innerHTML = `
        <div class="br-stat-card">
          <strong>Líneas activas</strong>
          <div class="br-stat-num">${lineas.length}</div>
        </div>
        <div class="br-stat-card verde">
          <strong>Variantes</strong>
          <div class="br-stat-num">${variantesCache.length}</div>
        </div>
        <div class="br-stat-card">
          <strong>Paradas</strong>
          <div class="br-stat-num">${paradas.length}</div>
        </div>
        <div class="br-stat-card verde">
          <strong>Puntos aprobados</strong>
          <div class="br-stat-num">${puntos.length}</div>
        </div>
        <div class="br-stat-card">
          <strong>Incidentes aprobados</strong>
          <div class="br-stat-num">${incidentes.length}</div>
        </div>
      `;

      refrescarMapa();

      estadoEl.textContent = 'Mapa y API REST conectados';
      estadoEl.style.color = 'var(--verde-oscuro)';
    } catch (error) {
      estadoEl.textContent = `Error al cargar datos: ${errorMessage(error)}`;
      estadoEl.style.color = 'var(--alerta-texto)';
      if (!paradasCache.length) {
        resultadosParadasEl.innerHTML = `<li style="color: var(--text-muted);">${escapeHtml(
          ESTADOS_VACIO
        )}</li>`;
      }
    }
  }

  iniciarApp();

  return () => {
    detenerClicMapa();
    destruirMapa();
  };
}
