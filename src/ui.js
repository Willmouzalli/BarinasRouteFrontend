export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatFecha(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return date.toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return date.toLocaleString();
  }
}

let toastContainer = null;

export function toast(message, type = 'info', { duration = 4500 } = {}) {
  if (!toastContainer || !document.body.contains(toastContainer)) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'br-toasts';
    toastContainer.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastContainer);
  }

  const el = document.createElement('div');
  el.className = `br-toast br-toast-${type}`;
  el.setAttribute('role', 'status');
  el.textContent = message;
  toastContainer.appendChild(el);

  requestAnimationFrame(() => el.classList.add('show'));
  window.setTimeout(() => {
    el.classList.remove('show');
    window.setTimeout(() => el.remove(), 250);
  }, duration);
}

export function errorMessage(error) {
  if (!error) return 'Ocurrió un error inesperado.';
  if (typeof error === 'string') return error;
  return error.message || 'Ocurrió un error inesperado.';
}

export function formatearCoordenada(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '';
  return numero.toFixed(6);
}

export function redondearCoordenada(valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return null;
  return Number(numero.toFixed(6));
}

export function setCoordenadasEnFormulario(form, lat, lng) {
  if (!form) return;
  const latInput = form.querySelector('[name="latitud"]');
  const lngInput = form.querySelector('[name="longitud"]');
  const latTexto = formatearCoordenada(lat);
  const lngTexto = formatearCoordenada(lng);
  if (latInput && latTexto !== '') latInput.value = latTexto;
  if (lngInput && lngTexto !== '') lngInput.value = lngTexto;
}

export function leerCoordenadasFormulario(form) {
  if (!form) return { lat: null, lng: null };
  const latRaw = form.querySelector('[name="latitud"]')?.value?.trim() ?? '';
  const lngRaw = form.querySelector('[name="longitud"]')?.value?.trim() ?? '';
  return {
    lat: latRaw === '' ? null : redondearCoordenada(latRaw),
    lng: lngRaw === '' ? null : redondearCoordenada(lngRaw),
  };
}

function fieldSelector(name) {
  const escaped =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(String(name))
      : String(name).replaceAll('"', '\\"');
  return `[name="${escaped}"]`;
}

export function clearFormErrors(form) {
  form.querySelectorAll('.br-field-error').forEach((node) => node.remove());
  form.querySelectorAll('[aria-invalid="true"]').forEach((node) => {
    node.removeAttribute('aria-invalid');
  });
}

export function showFormErrors(form, error, errorBox) {
  clearFormErrors(form);
  const fields = error && typeof error === 'object' && error.fields ? error.fields : {};
  let unmatched = [];

  Object.entries(fields).forEach(([name, message]) => {
    const input = form.querySelector(fieldSelector(name));
    if (!input) {
      unmatched.push(`${name}: ${message}`);
      return;
    }
    input.setAttribute('aria-invalid', 'true');
    const span = document.createElement('span');
    span.className = 'br-field-error';
    span.textContent = message;
    const anchor = input.closest('.br-label') || input;
    anchor.insertAdjacentElement('afterend', span);
  });

  const general = errorMessage(error);
  const text = error && error.fields && Object.keys(error.fields).length
    ? unmatched.join(' · ')
    : general;

  if (errorBox) {
    if (text) {
      errorBox.textContent = text;
      errorBox.hidden = false;
    } else {
      errorBox.textContent = '';
      errorBox.hidden = true;
    }
  }
}

export function openModal({
  title,
  bodyHtml = '',
  submitLabel = 'Guardar',
  cancelLabel = 'Cancelar',
  onSubmit,
  onOpen,
  onClose,
  wide = false,
}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'br-modal-backdrop';
  backdrop.innerHTML = `
    <div class="br-modal${wide ? ' br-modal-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="br-modal-title">
      <div class="br-modal-header">
        <h2 id="br-modal-title">${escapeHtml(title)}</h2>
        <button type="button" class="br-icon-btn" data-modal-close aria-label="Cerrar">✕</button>
      </div>
      <form class="br-modal-form" novalidate>
        <div class="br-modal-body br-form-grid">${bodyHtml}</div>
        <div class="br-form-error" data-form-error hidden></div>
        <div class="br-modal-actions">
          <button type="button" class="br-btn-secondary" data-modal-close>${escapeHtml(cancelLabel)}</button>
          <button type="submit" class="br-btn-azul" data-submit>${escapeHtml(submitLabel)}</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(backdrop);

  const modal = backdrop.querySelector('.br-modal');
  const form = backdrop.querySelector('form');
  const errorBox = backdrop.querySelector('[data-form-error]');
  const submitBtn = backdrop.querySelector('[data-submit]');
  let closed = false;

  const onKeydown = (event) => {
    if (event.key === 'Escape') close();
  };

  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeydown);
    backdrop.remove();
    if (typeof onClose === 'function') onClose();
  }

  document.addEventListener('keydown', onKeydown);
  backdrop.querySelectorAll('[data-modal-close]').forEach((btn) => {
    btn.addEventListener('click', close);
  });
  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) close();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitBtn.disabled) return;
    clearFormErrors(form);
    errorBox.hidden = true;
    errorBox.textContent = '';
    submitBtn.disabled = true;
    const originalLabel = submitBtn.textContent;
    submitBtn.textContent = 'Guardando...';

    try {
      const result = await onSubmit(new FormData(form), form);
      if (result === false) return;
      close();
    } catch (error) {
      showFormErrors(form, error, errorBox);
    } finally {
      if (!closed) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    }
  });

  if (typeof onOpen === 'function') onOpen(modal, form);

  const firstField = form.querySelector(
    'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])'
  );
  if (firstField) firstField.focus();

  return { close, form, modal };
}

export function confirmDialog(
  message,
  { title = 'Confirmar acción', confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger = false } = {}
) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'br-modal-backdrop';
    backdrop.innerHTML = `
      <div class="br-modal br-modal-sm" role="alertdialog" aria-modal="true">
        <div class="br-modal-header">
          <h2>${escapeHtml(title)}</h2>
        </div>
        <div class="br-modal-body">
          <p class="br-modal-message">${escapeHtml(message)}</p>
        </div>
        <div class="br-modal-actions">
          <button type="button" class="br-btn-secondary" data-cancel>${escapeHtml(cancelLabel)}</button>
          <button type="button" class="${danger ? 'br-btn-danger' : 'br-btn-azul'}" data-confirm>${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const onKey = (event) => {
      if (event.key === 'Escape') finish(false);
    };
    function finish(value) {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
      resolve(value);
    }
    document.addEventListener('keydown', onKey);
    backdrop.querySelector('[data-cancel]').addEventListener('click', () => finish(false));
    backdrop.querySelector('[data-confirm]').addEventListener('click', () => finish(true));
    backdrop.querySelector('[data-confirm]').focus();
  });
}
