import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const BARINAS_COORDS = [8.6226, -70.2075];

const COLORES_CATEGORIA = {
  salud: '#dc2626',
  educacion: '#2563eb',
  comercial: '#d97706',
  transporte: '#0891b2',
  interes_general: '#475569',
};

let map = null;
let capaRutas = null;
let capaParadas = null;
let capaPuntos = null;
let capaIncidentes = null;
let capaUsuario = null;
let capaSeleccion = null;
let menuPopup = null;

export function inicializarMapa(contenedorId = 'mapa-barinas') {
  if (map) return map;

  map = L.map(contenedorId).setView(BARINAS_COORDS, 13);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(map);

  capaRutas = L.layerGroup().addTo(map);
  capaParadas = L.layerGroup().addTo(map);
  capaPuntos = L.layerGroup().addTo(map);
  capaIncidentes = L.layerGroup().addTo(map);
  capaUsuario = L.layerGroup().addTo(map);
  capaSeleccion = L.layerGroup().addTo(map);

  return map;
}

export function alHacerClicMapa(handler) {
  if (!map) return () => {};
  const listener = (event) => {
    if (!event?.latlng) return;
    handler(event);
  };
  map.on('click', listener);
  return () => {
    if (map) map.off('click', listener);
  };
}

export function abrirMenuMapa(latlng, { acciones = [], titulo = 'Ubicación seleccionada' } = {}) {
  if (!map || !latlng) return null;
  const lat = Number(latlng.lat);
  const lng = Number(latlng.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const cont = document.createElement('div');
  cont.className = 'br-map-menu';

  const title = document.createElement('div');
  title.className = 'br-map-menu-title';
  title.textContent = titulo;
  cont.appendChild(title);

  const coords = document.createElement('div');
  coords.className = 'br-map-menu-coords';
  coords.textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  cont.appendChild(coords);

  const actionsEl = document.createElement('div');
  actionsEl.className = 'br-map-menu-actions';
  acciones.forEach((accion) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `br-map-menu-btn${accion.peligro ? ' br-map-menu-btn-danger' : ''}`;
    btn.textContent = accion.label;
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (map) map.closePopup(popup);
      accion.onClick?.({ lat, lng });
    });
    actionsEl.appendChild(btn);
  });
  cont.appendChild(actionsEl);

  L.DomEvent.disableClickPropagation(cont);
  L.DomEvent.disableScrollPropagation(cont);

  if (menuPopup && map) map.closePopup(menuPopup);
  const popup = L.popup({
    className: 'br-map-menu-popup',
    closeButton: true,
    maxWidth: 300,
    minWidth: 220,
    autoPan: true,
  })
    .setLatLng([lat, lng])
    .setContent(cont)
    .openOn(map);
  menuPopup = popup;
  map.once('popupclose', () => {
    if (menuPopup === popup) menuPopup = null;
  });
  return popup;
}

export function marcarSeleccionMapa(lat, lng, etiqueta = 'Ubicación seleccionada') {
  if (!map || !capaSeleccion) return;
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return;

  capaSeleccion.clearLayers();
  L.circleMarker([latNum, lngNum], {
    radius: 9,
    color: '#ffffff',
    weight: 2,
    fillColor: '#22c55e',
    fillOpacity: 0.95,
    bubblingMouseEvents: false,
  })
    .bindTooltip(etiqueta, { permanent: true, direction: 'top', offset: [0, -8] })
    .addTo(capaSeleccion);
}

export function limpiarSeleccionMapa() {
  if (capaSeleccion) capaSeleccion.clearLayers();
}

export function dibujarParadas(paradas = []) {
  if (!map || !capaParadas) return;
  capaParadas.clearLayers();

  paradas.forEach((parada) => {
    const lat = Number(parada.latitud);
    const lng = Number(parada.longitud);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    L.circleMarker([lat, lng], {
      radius: 7,
      color: '#ffffff',
      weight: 2,
      fillColor: '#0284c7',
      fillOpacity: 0.95,
      bubblingMouseEvents: false,
    })
      .bindPopup(
        `<strong>${parada.nombre}</strong><br><span>${parada.referencia_popular || ''}</span>`
      )
      .addTo(capaParadas);
  });
}

export function dibujarPuntosInteres(puntos = []) {
  if (!map || !capaPuntos) return;
  capaPuntos.clearLayers();

  puntos.forEach((punto) => {
    const lat = Number(punto.latitud);
    const lng = Number(punto.longitud);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    L.circleMarker([lat, lng], {
      radius: 7,
      color: '#ffffff',
      weight: 2,
      fillColor: COLORES_CATEGORIA[punto.categoria] || COLORES_CATEGORIA.interes_general,
      fillOpacity: 0.95,
      bubblingMouseEvents: false,
    })
      .bindPopup(
        `<strong>${punto.nombre}</strong><br><span>${punto.categoria_display || punto.categoria}</span>${
          punto.descripcion ? `<br><small>${punto.descripcion}</small>` : ''
        }`
      )
      .addTo(capaPuntos);
  });
}

export function dibujarIncidentes(incidentes = []) {
  if (!map || !capaIncidentes) return;
  capaIncidentes.clearLayers();

  incidentes.forEach((inc) => {
    if (inc.latitud === null || inc.longitud === null) return;
    const lat = Number(inc.latitud);
    const lng = Number(inc.longitud);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    L.circleMarker([lat, lng], {
      radius: 9,
      color: '#1e293b',
      weight: 2,
      fillColor: '#eab308',
      fillOpacity: 0.95,
      bubblingMouseEvents: false,
    })
      .bindPopup(
        `<strong>⚠️ [${inc.tipo_display || inc.tipo}] ${inc.titulo}</strong><br><span>${inc.descripcion || ''}</span>${
          inc.linea_nombre ? `<br><small>Línea afectada: ${inc.linea_nombre}</small>` : ''
        }`
      )
      .addTo(capaIncidentes);
  });
}

export function dibujarVariante(variante, colorLinea = '#0284c7') {
  if (!map || !capaRutas) return;
  capaRutas.clearLayers();

  if (!variante || !Array.isArray(variante.paradas_detalle)) return;

  const ordenadas = [...variante.paradas_detalle].sort((a, b) => a.orden - b.orden);
  const coordenadas = ordenadas
    .map((item) => {
      const lat = Number(item.parada?.latitud);
      const lng = Number(item.parada?.longitud);
      return Number.isNaN(lat) || Number.isNaN(lng) ? null : [lat, lng];
    })
    .filter(Boolean);

  if (coordenadas.length >= 2) {
    const polyline = L.polyline(coordenadas, {
      color: colorLinea || '#0284c7',
      weight: 5,
      opacity: 0.85,
    }).addTo(capaRutas);

    map.fitBounds(polyline.getBounds(), { padding: [30, 30] });
  } else if (coordenadas.length === 1) {
    map.setView(coordenadas[0], 15);
  }
}

export function destruirMapa() {
  if (map) {
    map.remove();
  }
  map = null;
  capaRutas = null;
  capaParadas = null;
  capaPuntos = null;
  capaIncidentes = null;
  capaUsuario = null;
  capaSeleccion = null;
  menuPopup = null;
}

export function dibujarRutaCoordenadas(coordenadas = [], color = '#0284c7') {
  if (!map || !capaRutas) return;
  capaRutas.clearLayers();

  const puntos = (coordenadas || [])
    .map((coordenada) => {
      if (!Array.isArray(coordenada) || coordenada.length < 2) return null;
      const lat = Number(coordenada[0]);
      const lng = Number(coordenada[1]);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
      return [lat, lng];
    })
    .filter(Boolean);

  if (puntos.length >= 2) {
    const polyline = L.polyline(puntos, {
      color: color || '#0284c7',
      weight: 5,
      opacity: 0.85,
    }).addTo(capaRutas);
    map.fitBounds(polyline.getBounds(), { padding: [30, 30] });
  } else if (puntos.length === 1) {
    map.setView(puntos[0], 15);
  }
}

export function limpiarVariante() {
  if (capaRutas && map) {
    capaRutas.clearLayers();
    map.setView(BARINAS_COORDS, 13);
  }
}

let resizeListenerAgregado = false;

export function refrescarMapa() {
  if (!map) return;

  const actualizar = () => {
    if (map) {
      map.invalidateSize({ pan: false });
    }
  };

  requestAnimationFrame(actualizar);
  setTimeout(actualizar, 80);
  setTimeout(actualizar, 250);

  if (!resizeListenerAgregado && typeof window !== 'undefined') {
    window.addEventListener('resize', () => {
      setTimeout(actualizar, 100);
    });
    resizeListenerAgregado = true;
  }
}

export function enfocarCoordenada(lat, lng, popupHtml = '') {
  if (!map) return;
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (Number.isNaN(latNum) || Number.isNaN(lngNum)) return;

  map.setView([latNum, lngNum], 16);

  if (popupHtml) {
    L.popup().setLatLng([latNum, lngNum]).setContent(popupHtml).openOn(map);
  }
}

export function dibujarUbicacionUsuario(lat, lng, etiqueta = 'Tu ubicación actual') {
  if (!map) return;
  if (!capaUsuario) {
    capaUsuario = L.layerGroup().addTo(map);
  }
  capaUsuario.clearLayers();

  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (Number.isNaN(latNum) || Number.isNaN(lngNum)) return;

  L.circleMarker([latNum, lngNum], {
    radius: 8,
    color: '#ffffff',
    weight: 2,
    fillColor: '#22c55e',
    fillOpacity: 0.95,
    bubblingMouseEvents: false,
  })
    .bindPopup(`<strong>${etiqueta}</strong>`)
    .addTo(capaUsuario);

  map.setView([latNum, lngNum], 15);
}