import { getCurrentUser, login, register, updateProfile } from '../auth.js';
import { getQueryParam, navigate } from '../router.js';
import { escapeHtml, errorMessage, showFormErrors, toast } from '../ui.js';

function safeNextPath() {
  const next = getQueryParam('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  return null;
}

function setFormError(errorBox, error) {
  errorBox.textContent = error ? errorMessage(error) : '';
  errorBox.hidden = !error;
}

export function renderLoginView(container) {
  container.innerHTML = `
    <div class="br-auth-wrap">
      <div class="br-auth-card">
        <h1>Iniciar sesión</h1>
        <p class="br-muted">Accede a tu cuenta de BarinasRoute.</p>
        <form id="form-login" class="br-form-grid" novalidate>
          <label class="br-label">
            <span>Usuario *</span>
            <input type="text" name="username" autocomplete="username" required class="br-input" />
          </label>
          <label class="br-label">
            <span>Contraseña *</span>
            <input type="password" name="password" autocomplete="current-password" required class="br-input" />
          </label>
          <div class="br-form-error" id="login-error" hidden></div>
          <div class="br-form-actions">
            <button type="submit" class="br-btn-azul">Entrar</button>
            <a href="/registro" data-link class="br-link">Crear una cuenta</a>
            <a href="/" data-link class="br-link">Volver al mapa</a>
          </div>
        </form>
      </div>
    </div>
  `;

  const form = container.querySelector('#form-login');
  const errorBox = container.querySelector('#login-error');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setFormError(errorBox, null);
    submitBtn.disabled = true;
    submitBtn.textContent = 'Ingresando...';

    const fd = new FormData(form);
    const username = String(fd.get('username') || '').trim();
    const password = String(fd.get('password') || '');

    try {
      const user = await login(username, password);
      const target = safeNextPath() || (user?.is_staff ? '/panel' : '/');
      navigate(target, { replace: true });
    } catch (error) {
      showFormErrors(form, error, errorBox);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Entrar';
    }
  });

  return null;
}

export function renderRegisterView(container) {
  container.innerHTML = `
    <div class="br-auth-wrap">
      <div class="br-auth-card br-auth-card-wide">
        <h1>Crear cuenta</h1>
        <p class="br-muted">Regístrate para reportar incidentes y sugerir sitios.</p>
        <form id="form-registro" class="br-form-grid" novalidate>
          <div class="br-form-row">
            <label class="br-label">
              <span>Usuario *</span>
              <input type="text" name="username" autocomplete="username" required class="br-input" />
            </label>
            <label class="br-label">
              <span>Correo electrónico *</span>
              <input type="email" name="email" autocomplete="email" required class="br-input" />
            </label>
          </div>
          <div class="br-form-row">
            <label class="br-label">
              <span>Nombres *</span>
              <input type="text" name="first_name" autocomplete="given-name" required class="br-input" />
            </label>
            <label class="br-label">
              <span>Apellidos *</span>
              <input type="text" name="last_name" autocomplete="family-name" required class="br-input" />
            </label>
          </div>
          <div class="br-form-row">
            <label class="br-label">
              <span>Contraseña *</span>
              <input type="password" name="password" autocomplete="new-password" required class="br-input" />
            </label>
            <label class="br-label">
              <span>Confirmar contraseña *</span>
              <input type="password" name="confirm_password" autocomplete="new-password" required class="br-input" />
            </label>
          </div>
          <div class="br-form-error" id="registro-error" hidden></div>
          <div class="br-form-actions">
            <button type="submit" class="br-btn-azul">Registrarme</button>
            <a href="/login" data-link class="br-link">Ya tengo cuenta</a>
            <a href="/" data-link class="br-link">Volver al mapa</a>
          </div>
        </form>
      </div>
    </div>
  `;

  const form = container.querySelector('#form-registro');
  const errorBox = container.querySelector('#registro-error');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setFormError(errorBox, null);

    const fd = new FormData(form);
    const payload = {
      username: String(fd.get('username') || '').trim(),
      first_name: String(fd.get('first_name') || '').trim(),
      last_name: String(fd.get('last_name') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      password: String(fd.get('password') || ''),
    };
    const confirmPassword = String(fd.get('confirm_password') || '');

    if (payload.password !== confirmPassword) {
      setFormError(errorBox, { message: 'Las contraseñas no coinciden.' });
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creando cuenta...';
    try {
      await register(payload, { autoLogin: true });
      toast('Cuenta creada e inicio de sesión exitoso.', 'success');
      navigate('/', { replace: true });
    } catch (error) {
      showFormErrors(form, error, errorBox);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Registrarme';
    }
  });

  return null;
}

export function renderPerfilView(container) {
  const user = getCurrentUser();
  if (!user) {
    navigate('/login?next=%2Fperfil', { replace: true });
    return null;
  }

  const profile = user.profile || {};
  const grupos = Array.isArray(user.groups_nombres) ? user.groups_nombres.join(', ') : '';

  container.innerHTML = `
    <div class="br-container">
      <section class="br-card-section" style="margin-top: 0; max-width: 760px; margin-inline: auto;">
        <h2>Mi perfil</h2>
        <p class="br-muted">
          Usuario: <strong>${escapeHtml(user.username)}</strong>
          ${user.is_staff ? '<span class="br-badge-staff">Staff</span>' : ''}
          ${user.is_superuser ? '<span class="br-badge-staff">Superusuario</span>' : ''}
        </p>
        <p class="br-muted">
          Rol: <strong>${escapeHtml(profile.role_display || profile.role || '—')}</strong>
          · Grupos: <strong>${escapeHtml(grupos || 'Sin grupos')}</strong>
        </p>
        <form id="form-perfil" class="br-form-grid" novalidate>
          <div class="br-form-row">
            <label class="br-label">
              <span>Nombres</span>
              <input type="text" name="first_name" value="${escapeHtml(user.first_name || '')}" class="br-input" />
            </label>
            <label class="br-label">
              <span>Apellidos</span>
              <input type="text" name="last_name" value="${escapeHtml(user.last_name || '')}" class="br-input" />
            </label>
          </div>
          <label class="br-label">
            <span>Correo electrónico</span>
            <input type="email" name="email" value="${escapeHtml(user.email || '')}" class="br-input" />
          </label>
          <div class="br-form-row">
            <label class="br-label">
              <span>Teléfono</span>
              <input type="text" name="telefono" value="${escapeHtml(profile.telefono || '')}" class="br-input" />
            </label>
            <label class="br-label">
              <span>Comunidad / Sector</span>
              <input type="text" name="comunidad_sector" value="${escapeHtml(profile.comunidad_sector || '')}" class="br-input" />
            </label>
          </div>
          <div class="br-form-error" id="perfil-error" hidden></div>
          <div class="br-form-actions">
            <button type="submit" class="br-btn-azul">Guardar cambios</button>
            <span id="perfil-ok" class="br-status-inline" hidden>Perfil actualizado.</span>
          </div>
        </form>
      </section>
    </div>
  `;

  const form = container.querySelector('#form-perfil');
  const errorBox = container.querySelector('#perfil-error');
  const okBox = container.querySelector('#perfil-ok');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setFormError(errorBox, null);
    okBox.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Guardando...';

    const fd = new FormData(form);
    const payload = {
      first_name: String(fd.get('first_name') || '').trim(),
      last_name: String(fd.get('last_name') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      profile: {
        telefono: String(fd.get('telefono') || '').trim(),
        comunidad_sector: String(fd.get('comunidad_sector') || '').trim(),
      },
    };

    try {
      await updateProfile(payload);
      okBox.hidden = false;
      toast('Perfil actualizado.', 'success');
    } catch (error) {
      showFormErrors(form, error, errorBox);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Guardar cambios';
    }
  });

  return null;
}
