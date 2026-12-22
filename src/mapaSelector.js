import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const BARINAS_COORDS = [8.6226, -70.2075];

const ICONO_MARCADOR = L.divIcon({
  className: 'br-map-picker-marker',
  html: '',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function tieneCoordenadas(lat, lng) {
  if (lat === null || lat === undefined || lat === '') return false;
  if (lng === null || lng === undefined || lng === '') return false;
  return Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
}

/**
 * Mapa embebido para formularios modales. Permite fijar la ubicación con clic
 * en el mapa o arrastrando el marcador (dragend), y notifica las coordenadas
 * completas al callback onChange.
 */
export function crearSelectorMapa(contenedor, { latitud = null, longitud = null, onChange } = {}) {
  const el = typeof contenedor === 'string' ? document.querySelector(contenedor) : contenedor;
  if (!el) return null;

  const inicialValido = tieneCoordenadas(latitud, longitud);
  const latInicial = inicialValido ? Number(latitud) : BARINAS_COORDS[0];
  const lngInicial = inicialValido ? Number(longitud) : BARINAS_COORDS[1];

  let mapa = L.map(el, { scrollWheelZoom: false }).setView(
    [latInicial, lngInicial],
    inicialValido ? 16 : 13
  );

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(mapa);

  let marcador = null;

  function emitir(latlng) {
    const lat = Number(latlng?.lat);
    const lng = Number(latlng?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (typeof onChange === 'function') onChange({ lat, lng });
  }

  function colocarMarcador(lat, lng) {
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return;
    if (!marcador) {
      marcador = L.marker([latNum, lngNum], {
        draggable: true,
        icon: ICONO_MARCADOR,
      }).addTo(mapa);
      marcador.on('dragend', () => {
        const pos = marcador.getLatLng();
        el.classList.remove('br-map-picking');
        emitir({ lat: pos.lat, lng: pos.lng });
      });
    } else {
      marcador.setLatLng([latNum, lngNum]);
    }
  }

  if (inicialValido) {
    colocarMarcador(latInicial, lngInicial);
  }

  mapa.on('click', (event) => {
    colocarMarcador(event.latlng.lat, event.latlng.lng);
    el.classList.remove('br-map-picking');
    emitir(event.latlng);
  });

  const invalidar = () => {
    if (!mapa) return;
    try {
      mapa.invalidateSize({ pan: false });
    } catch {
      /* noop */
    }
  };
  requestAnimationFrame(invalidar);
  window.setTimeout(invalidar, 120);
  window.setTimeout(invalidar, 320);

  return {
    mapa,
    activarSeleccion() {
      el.classList.add('br-map-picking');
      invalidar();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    irA(lat, lng) {
      if (!tieneCoordenadas(lat, lng)) return;
      colocarMarcador(Number(lat), Number(lng));
      mapa.setView([Number(lat), Number(lng)], 16);
    },
    destruir() {
      if (mapa) {
        mapa.remove();
        mapa = null;
      }
    },
  };
}
