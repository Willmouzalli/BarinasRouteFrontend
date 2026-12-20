import './style.css';
import {
  obtenerLineas,
  obtenerVariantes,
  obtenerParadas,
  obtenerPuntosInteres,
  obtenerIncidentes,
  crearIncidente,
  crearPuntoInteres,
} from './api.js';
import {
  inicializarMapa,
  dibujarParadas,
  dibujarPuntosInteres,
  dibujarIncidentes,
  dibujarVariante,
  limpiarVariante,
  refrescarMapa,
  enfocarCoordenada,
  dibujarUbicacionUsuario,
} from './mapa.js';

const app = document.querySelector('#app');

app.innerHTML = `
  <div class="br-container">
    <header class="br-header">
      <div>
        <h1 class="br-brand-title">
          <span>BarinasRoute</span>
          <span class="br-badge-vivo">Movilidad Urbana</span>
        </h1>
        <p id="estado-api" class="br-status">Cargando datos desde Django...</p>
      </div>

      <div class="br-controls-top">
        <label for="selector-variante"><strong>Variante:</strong></label>
        <select id="selector-variante" class="br-select">
          <option value="">Todas / Vista general</option>
        </select>
      </div>
    </header>

    <div class="br-toolbar">
      <div class="br-leyenda">
        <span class="br-chip">🔵 Paradas</span>
        <span class="br-chip">🟠 Puntos de interés</span>
        <span class="br-chip">🔴 Incidentes viales</span>
        <span class="br-chip br-chip-verde">🟢 Tu ubicación GPS</span>
      </div>

      <div class="br-gps-box">
        <button id="btn-gps" type="button" class="br-btn-gps">
          📍 Usar mi ubicación (GPS)
        </button>
        <span id="estado-gps" style="font-size: 0.88rem; color: var(--text-muted);"></span>
      </div>
    </div>

    <div class="br-workspace">
      <div class="br-map-card">
        <div id="mapa-barinas"></div>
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
          <label for="selector-sitio" class="br-label" style="margin-bottom: 0.5rem;">
            <span>Selecciona un punto de interés</span>
          </label>
          <select id="selector-sitio" class="br-select" style="width: 100%;">
            <option value="">-- Selecciona un punto de interés --</option>
          </select>
          <div id="resultados-alternativas" style="margin-top: 0.85rem; max-height: 310px; overflow-y: auto;"></div>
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

    <section class="br-card-section">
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
              <option value="universidad">Universidad / Educación</option>
              <option value="salud">Centro de Salud</option>
              <option value="comercio">Centro Comercial / Mercado</option>
              <option value="transporte">Terminal / Transporte</option>
              <option value="recreacion">Plaza / Parque / Recreación</option>
              <option value="gobierno">Institución Pública</option>
              <option value="otro">Otro</option>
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
          <span id="estado-form-punto" style="font-size: 0.9rem;"></span>
        </div>
      </form>
    </section>

    <section class="br-card-section">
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
          <span id="estado-form-incidente" style="font-size: 0.9rem;"></span>
        </div>
      </form>
    </section>
  </div>
`;

const estadoEl = document.querySelector('#estado-api');
const selectorVariante = document.querySelector('#selector-variante');
const resumenCards = document.querySelector('#resumen-cards');
const detalleVarianteEl = document.querySelector('#detalle-variante');
const catalogosDetalleEl = document.querySelector('#catalogos-detalle');
const listaIncidentesEl = document.querySelector('#lista-incidentes');
const formIncidente = document.querySelector('#form-incidente');
const selectLineaIncidente = document.querySelector('#select-linea-incidente');
const estadoFormIncidente = document.querySelector('#estado-form-incidente');
const formPunto = document.querySelector('#form-punto');
const estadoFormPunto = document.querySelector('#estado-form-punto');
const inputBuscarParada = document.querySelector('#buscar-parada');
const resultadosParadasEl = document.querySelector('#resultados-paradas');
const selectorSitio = document.querySelector('#selector-sitio');
const resultadosAlternativasEl = document.querySelector('#resultados-alternativas');
const btnGps = document.querySelector('#btn-gps');
const estadoGps = document.querySelector('#estado-gps');
const tabButtons = document.querySelectorAll('.br-tab-btn');
const tabPanels = document.querySelectorAll('.br-tab-panel');

let variantesCache = [];
let lineasPorId = new Map();
let paradasCache = [];
let puntosCache = [];

function activarPestana(tabId) {
  tabButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  tabPanels.forEach((panel) => {
    panel.classList.toggle('active', panel.id === tabId);
  });
}

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    activarPestana(btn.dataset.tab);
  });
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
    resultadosParadasEl.innerHTML = '<li style="color: var(--text-muted);">No se encontraron paradas con ese texto.</li>';
    return;
  }

  resultadosParadasEl.innerHTML = filtradas
    .map(
      (p) => `
      <li>
        <button
          type="button"
          data-lat="${p.latitud}"
          data-lng="${p.longitud}"
          data-nombre="${p.nombre}"
          data-ref="${p.referencia_popular || ''}"
          class="btn-ir-parada"
          style="background: none; border: none; color: var(--azul-fuerte); text-decoration: underline; cursor: pointer; padding: 0; font: inherit; text-align: left;"
        >
          <strong>${p.nombre}</strong>
        </button>
        ${p.referencia_popular ? ` — <em>${p.referencia_popular}</em>` : ''}
      </li>
    `
    )
    .join('');

  resultadosParadasEl.querySelectorAll('.btn-ir-parada').forEach((btn) => {
    btn.addEventListener('click', () => {
      enfocarCoordenada(
        btn.dataset.lat,
        btn.dataset.lng,
        `<strong>${btn.dataset.nombre}</strong><br><span>${btn.dataset.ref}</span>`
      );
      document.querySelector('#mapa-barinas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });
}

inputBuscarParada.addEventListener('input', (e) => {
  renderizarResultadosParadas(e.target.value);
});

function renderizarAlternativasSitio(puntoId) {
  if (!puntoId) {
    resultadosAlternativasEl.innerHTML = '';
    return;
  }

  const punto = puntosCache.find((pt) => Number(pt.id) === Number(puntoId));
  if (!punto) return;

  const pLat = Number(punto.latitud);
  const pLng = Number(punto.longitud);

  if (!Number.isNaN(pLat) && !Number.isNaN(pLng)) {
    enfocarCoordenada(
      pLat,
      pLng,
      `<strong>${punto.nombre}</strong><br><span>${punto.categoria_display || punto.categoria}</span>`
    );
  }

  const paradasConDistancia = paradasCache
    .map((parada) => {
      const sLat = Number(parada.latitud);
      const sLng = Number(parada.longitud);
      const dist =
        Number.isNaN(pLat) || Number.isNaN(pLng) || Number.isNaN(sLat) || Number.isNaN(sLng)
          ? null
          : distanciaKm(pLat, pLng, sLat, sLng);
      return { ...parada, distanciaKm: dist };
    })
    .filter((p) => p.distanciaKm !== null)
    .sort((a, b) => a.distanciaKm - b.distanciaKm);

  const paradasCercanas = paradasConDistancia.slice(0, 3);
  const idsCercanos = new Set(paradasCercanas.map((p) => p.id));

  const variantesAlternativas = variantesCache
    .map((variante) => {
      const paradasVariante = (variante.paradas_detalle || []).map((d) => d.parada?.id);
      const coincidencias = paradasVariante.filter((id) => idsCercanos.has(id)).length;
      return { variante, coincidencias };
    })
    .filter((item) => item.coincidencias > 0)
    .sort((a, b) => b.coincidencias - a.coincidencias);

  resultadosAlternativasEl.innerHTML = `
    <p style="margin: 0 0 0.45rem; font-size: 0.9rem;">
      <strong>Paradas más cercanas a ${punto.nombre}:</strong>
    </p>
    <ul style="margin: 0 0 0.8rem; padding-left: 1.15rem; font-size: 0.88rem; display: grid; gap: 0.3rem;">
      ${
        paradasCercanas
          .map(
            (p) =>
              `<li><strong>${p.nombre}</strong> — ${p.distanciaKm.toFixed(2)} km${
                p.referencia_popular ? ` (<em>${p.referencia_popular}</em>)` : ''
              }</li>`
          )
          .join('') || '<li>Sin paradas con coordenadas registradas</li>'
      }
    </ul>

    <p style="margin: 0 0 0.45rem; font-size: 0.9rem;">
      <strong>Variantes alternativas que pasan cerca:</strong>
    </p>
    ${
      variantesAlternativas.length
        ? `<div style="display: grid; gap: 0.45rem;">
            ${variantesAlternativas
              .map(
                ({ variante, coincidencias }) => `
              <button
                type="button"
                data-variante-id="${variante.id}"
                class="btn-trazar-variante br-btn-verde-outline"
                style="text-align: left;"
              >
                Trazar ${variante.linea_codigo} — ${variante.nombre} (${variante.sentido_display}, ${coincidencias} parada${coincidencias > 1 ? 's' : ''} cerca)
              </button>
            `
              )
              .join('')}
          </div>`
        : '<p style="margin: 0; color: var(--text-muted); font-size: 0.88rem;">Ninguna variante registrada tiene paradas dentro de las más cercanas a este sitio aún.</p>'
    }
  `;

  resultadosAlternativasEl.querySelectorAll('.btn-trazar-variante').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idVar = Number(btn.dataset.varianteId);
      const variante = variantesCache.find((v) => v.id === idVar);
      if (!variante) return;
      const linea = lineasPorId.get(variante.linea);
      selectorVariante.value = String(variante.id);
      dibujarVariante(variante, linea?.color_hex || '#0284c7');
      renderizarDetalleVariante(variante);
      activarPestana('tab-variante');
      document.querySelector('#mapa-barinas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });
}

selectorSitio.addEventListener('change', (e) => {
  renderizarAlternativasSitio(e.target.value);
});

btnGps.addEventListener('click', () => {
  if (!navigator.geolocation) {
    estadoGps.textContent = 'Tu navegador no soporta geolocalización.';
    estadoGps.style.color = '#e11d48';
    return;
  }

  estadoGps.textContent = 'Obteniendo ubicación GPS...';
  estadoGps.style.color = 'var(--text-muted)';

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      dibujarUbicacionUsuario(latitude, longitude, 'Tu ubicación GPS');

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
        estadoGps.textContent = `Ubicación marcada (${latitude.toFixed(5)}, ${longitude.toFixed(5)}). Parada más cercana: ${masCercana.nombre} a ${masCercana.distanciaKm.toFixed(2)} km.`;
      } else {
        estadoGps.textContent = `Ubicación marcada (${latitude.toFixed(5)}, ${longitude.toFixed(5)}).`;
      }
      estadoGps.style.color = 'var(--verde-oscuro)';
    },
    (err) => {
      estadoGps.textContent = `No se pudo obtener el GPS: ${err.message}`;
      estadoGps.style.color = '#e11d48';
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
      ${variante.linea_codigo} — ${variante.nombre} (${variante.sentido_display})
    </h2>
    <p style="margin: 0 0 0.75rem; font-size: 0.9rem;">
      Línea: <strong>${variante.linea_nombre}</strong> · Tiempo estimado: <span class="br-tarifa-pill">${variante.tiempo_estimado_min} min</span>
    </p>
    ${
      paradasOrdenadas.length
        ? `<ol style="margin: 0; padding-left: 1.2rem; display: grid; gap: 0.4rem; font-size: 0.9rem;">
            ${paradasOrdenadas
              .map(
                (item) =>
                  `<li><strong>${item.parada?.nombre || 'Parada'}</strong> (${item.tiempo_desde_inicio_min} min) — <em>${item.parada?.referencia_popular || ''}</em></li>`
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
                `<li><strong>${l.codigo}</strong> — ${l.nombre} <span class="br-tarifa-pill">Tarifa: ${l.tarifa}</span></li>`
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
                `<li><strong>${p.nombre}</strong>${
                  p.referencia_popular ? ` — <em>${p.referencia_popular}</em>` : ''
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
                `<li><strong>${pt.nombre}</strong> <span class="br-chip">${pt.categoria_display || pt.categoria}</span></li>`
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
            <strong>[${inc.tipo_display}] ${inc.titulo}</strong>
            ${inc.linea_nombre ? ` · <small>Línea: ${inc.linea_nombre}</small>` : ''}
            <p style="margin: 0.35rem 0 0;">${inc.descripcion}</p>
          </article>
        `
        )
        .join('')}
    </div>
  `;
}

formPunto.addEventListener('submit', async (e) => {
  e.preventDefault();
  estadoFormPunto.textContent = 'Enviando sitio...';
  estadoFormPunto.style.color = 'var(--text-muted)';

  const fd = new FormData(formPunto);
  const payload = {
    nombre: fd.get('nombre').trim(),
    categoria: fd.get('categoria'),
    descripcion: fd.get('descripcion').trim(),
    latitud: Number(fd.get('latitud')),
    longitud: Number(fd.get('longitud')),
  };

  try {
    const creado = await crearPuntoInteres(payload);
    formPunto.reset();
    estadoFormPunto.textContent = `Sitio enviado (estado: ${creado.estado_display || creado.estado}).`;
    estadoFormPunto.style.color = 'var(--verde-oscuro)';
    await iniciarApp();
  } catch (error) {
    estadoFormPunto.textContent = `No se pudo enviar: ${error.message}`;
    estadoFormPunto.style.color = '#e11d48';
  }
});

formIncidente.addEventListener('submit', async (e) => {
  e.preventDefault();
  estadoFormIncidente.textContent = 'Enviando reporte...';
  estadoFormIncidente.style.color = 'var(--text-muted)';

  const fd = new FormData(formIncidente);
  const payload = {
    tipo: fd.get('tipo'),
    linea: fd.get('linea') ? Number(fd.get('linea')) : null,
    titulo: fd.get('titulo').trim(),
    descripcion: fd.get('descripcion').trim(),
    latitud: fd.get('latitud') ? Number(fd.get('latitud')) : null,
    longitud: fd.get('longitud') ? Number(fd.get('longitud')) : null,
  };

  try {
    const creado = await crearIncidente(payload);
    formIncidente.reset();
    estadoFormIncidente.textContent = `Reporte enviado (estado: ${creado.estado_display || creado.estado}).`;
    estadoFormIncidente.style.color = 'var(--verde-oscuro)';
    await iniciarApp();
  } catch (error) {
    estadoFormIncidente.textContent = `No se pudo enviar: ${error.message}`;
    estadoFormIncidente.style.color = '#e11d48';
  }
});

selectorVariante.addEventListener('change', (e) => {
  const varianteId = Number(e.target.value);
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
  inicializarMapa('mapa-barinas');

  try {
    const [lineas, variantes, paradas, puntos, incidentes] = await Promise.all([
      obtenerLineas(),
      obtenerVariantes(),
      obtenerParadas(),
      obtenerPuntosInteres(),
      obtenerIncidentes(),
    ]);

    variantesCache = variantes;
    lineasPorId = new Map(lineas.map((l) => [l.id, l]));
    paradasCache = paradas;
    puntosCache = puntos;

    dibujarParadas(paradas);
    dibujarPuntosInteres(puntos);
    dibujarIncidentes(incidentes);
    renderizarResultadosParadas();
    renderizarCatalogos(lineas, paradas, puntos);
    renderizarIncidentes(incidentes);

    selectLineaIncidente.innerHTML =
      '<option value="">-- Sin línea específica --</option>' +
      lineas.map((l) => `<option value="${l.id}">${l.codigo} - ${l.nombre}</option>`).join('');

    selectorSitio.innerHTML =
      '<option value="">-- Selecciona un punto de interés --</option>' +
      puntos
        .map((pt) => `<option value="${pt.id}">${pt.nombre}</option>`)
        .join('');

    selectorVariante.innerHTML =
      '<option value="">Todas / Vista general</option>' +
      variantes
        .map(
          (v) =>
            `<option value="${v.id}">${v.linea_codigo} - ${v.nombre} (${v.sentido_display})</option>`
        )
        .join('');

    resumenCards.innerHTML = `
      <div class="br-stat-card">
        <strong>Líneas activas</strong>
        <div class="br-stat-num">${lineas.length}</div>
      </div>
      <div class="br-stat-card verde">
        <strong>Variantes</strong>
        <div class="br-stat-num">${variantes.length}</div>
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
    estadoEl.style.color = '#d1fae5';
  } catch (error) {
    estadoEl.textContent = `Error al cargar datos: ${error.message}`;
    estadoEl.style.color = '#fecdd3';
  }
}

iniciarApp();
