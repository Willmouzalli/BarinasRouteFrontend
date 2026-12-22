import { api } from './api.js';
import { crearSelectorMapa } from './mapaSelector.js';
import {
  escapeHtml,
  formatearCoordenada,
  leerCoordenadasFormulario,
  openModal,
  setCoordenadasEnFormulario,
  toast,
} from './ui.js';
import { CATEGORIAS_PUNTO, optionsHtml } from './views/panel/common.js';

function valorInicial(valor) {
  const texto = formatearCoordenada(valor);
  return escapeHtml(texto);
}

function cuerpoCoordenadas(latitud, longitud) {
  return `
    <div class="br-form-row">
      <label class="br-label">
        <span>Latitud *</span>
        <input type="number" name="latitud" step="0.000001" required class="br-input" value="${valorInicial(
          latitud
        )}" />
      </label>
      <label class="br-label">
        <span>Longitud *</span>
        <input type="number" name="longitud" step="0.000001" required class="br-input" value="${valorInicial(
          longitud
        )}" />
      </label>
    </div>
    <div class="br-map-picker-head">
      <span class="br-muted">Arrastra el marcador o haz clic en el mapa para ajustar la ubicación.</span>
      <button type="button" class="br-btn-secondary br-btn-mini" data-elegir-mapa>
        📍 Elegir en el mapa
      </button>
    </div>
    <div class="br-map-picker" data-mapa-selector></div>
  `;
}

function conectarSelectorMapa(form, latitud, longitud) {
  let selector = null;
  const contenedor = form.querySelector('[data-mapa-selector]');
  if (contenedor) {
    selector = crearSelectorMapa(contenedor, {
      latitud,
      longitud,
      onChange: ({ lat, lng }) => setCoordenadasEnFormulario(form, lat, lng),
    });
  }
  const btnElegir = form.querySelector('[data-elegir-mapa]');
  if (btnElegir) {
    btnElegir.addEventListener('click', () => {
      selector?.activarSeleccion();
    });
  }
  return selector;
}

export function abrirFormularioParada({ parada = null, lat = null, lng = null, onSaved } = {}) {
  const editing = Boolean(parada);
  const latInicial = parada ? parada.latitud : lat;
  const lngInicial = parada ? parada.longitud : lng;
  let selector = null;

  openModal({
    title: editing ? `Editar parada #${parada.id}` : 'Nueva parada',
    wide: true,
    bodyHtml: `
      <label class="br-label">
        <span>Nombre *</span>
        <input type="text" name="nombre" maxlength="120" required class="br-input" value="${escapeHtml(
          parada?.nombre || ''
        )}" />
      </label>
      <label class="br-label">
        <span>Referencia popular *</span>
        <input type="text" name="referencia_popular" maxlength="200" required class="br-input" value="${escapeHtml(
          parada?.referencia_popular || ''
        )}" />
      </label>
      ${cuerpoCoordenadas(latInicial, lngInicial)}
    `,
    onOpen: (_modal, form) => {
      selector = conectarSelectorMapa(form, latInicial, lngInicial);
    },
    onSubmit: async (fd, form) => {
      const coords = leerCoordenadasFormulario(form);
      const payload = {
        nombre: String(fd.get('nombre') || '').trim(),
        referencia_popular: String(fd.get('referencia_popular') || '').trim(),
        latitud: coords.lat,
        longitud: coords.lng,
      };
      if (editing) await api.paradas.parcial(parada.id, payload);
      else await api.paradas.crear(payload);
      toast(editing ? 'Parada actualizada.' : 'Parada creada.', 'success');
      if (typeof onSaved === 'function') await onSaved();
    },
    onClose: () => {
      selector?.destruir();
      selector = null;
    },
  });
}

export function abrirFormularioPunto({ punto = null, lat = null, lng = null, onSaved } = {}) {
  const editing = Boolean(punto);
  const latInicial = punto ? punto.latitud : lat;
  const lngInicial = punto ? punto.longitud : lng;
  const categoriaInicial = punto?.categoria || 'interes_general';
  let selector = null;

  openModal({
    title: editing ? `Editar punto de interés #${punto.id}` : 'Nuevo punto de interés',
    wide: true,
    bodyHtml: `
      <label class="br-label">
        <span>Nombre *</span>
        <input type="text" name="nombre" maxlength="120" required class="br-input" value="${escapeHtml(
          punto?.nombre || ''
        )}" />
      </label>
      <label class="br-label">
        <span>Categoría *</span>
        <select name="categoria" required class="br-select">
          ${optionsHtml(CATEGORIAS_PUNTO, categoriaInicial)}
        </select>
      </label>
      <label class="br-label">
        <span>Descripción</span>
        <textarea name="descripcion" rows="2" class="br-textarea">${escapeHtml(
          punto?.descripcion || ''
        )}</textarea>
      </label>
      ${cuerpoCoordenadas(latInicial, lngInicial)}
    `,
    onOpen: (_modal, form) => {
      selector = conectarSelectorMapa(form, latInicial, lngInicial);
    },
    onSubmit: async (fd, form) => {
      const coords = leerCoordenadasFormulario(form);
      const payload = {
        nombre: String(fd.get('nombre') || '').trim(),
        categoria: String(fd.get('categoria') || ''),
        descripcion: String(fd.get('descripcion') || '').trim(),
        latitud: coords.lat,
        longitud: coords.lng,
      };
      if (editing) await api.puntos.parcial(punto.id, payload);
      else await api.puntos.crear(payload);
      toast(editing ? 'Punto de interés actualizado.' : 'Punto de interés creado.', 'success');
      if (typeof onSaved === 'function') await onSaved();
    },
    onClose: () => {
      selector?.destruir();
      selector = null;
    },
  });
}
