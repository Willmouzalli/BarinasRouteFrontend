import { api } from '../../api.js';
import { getCurrentUser, isSuperuser } from '../../auth.js';
import {
  confirmDialog,
  errorMessage,
  escapeHtml,
  openModal,
  toast,
} from '../../ui.js';
import {
  ROLES_PERFIL,
  formValue,
  optionsHtml,
  setPanelStatus,
} from './common.js';

const TEMPLATE = `
  <div class="br-panel-header">
    <div>
      <h1>Usuarios y Grupos</h1>
      <p class="br-muted">Gestión de cuentas, perfiles y asignación de grupos.</p>
    </div>
    <button type="button" class="br-btn-azul" id="btn-nuevo-usuario">＋ Nuevo usuario</button>
  </div>

  <div id="panel-status" class="br-panel-status" hidden></div>

  <section class="br-panel-card">
    <form id="form-filtros-usuarios" class="br-filters">
      <label class="br-label br-filter-search">
        <span>Buscar</span>
        <input type="search" name="search" class="br-input" placeholder="Usuario, nombre, email..." />
      </label>
      <label class="br-label">
        <span>Activo</span>
        <select name="is_active" class="br-select">
          <option value="">Todos</option>
          <option value="true">Sí</option>
          <option value="false">No</option>
        </select>
      </label>
      <label class="br-label">
        <span>Staff</span>
        <select name="is_staff" class="br-select">
          <option value="">Todos</option>
          <option value="true">Sí</option>
          <option value="false">No</option>
        </select>
      </label>
      <div class="br-filter-actions">
        <button type="submit" class="br-btn-azul">Filtrar</button>
        <button type="button" class="br-btn-secondary" id="btn-limpiar">Limpiar</button>
      </div>
    </form>
    <div id="usuarios-contenedor" class="br-table-wrap">
      <p class="br-muted">Cargando usuarios...</p>
    </div>
  </section>

  <section class="br-panel-card">
    <div class="br-panel-card-header">
      <h2>Grupos</h2>
      <span class="br-muted">Catálogo de solo lectura (se asigna desde cada usuario)</span>
    </div>
    <div id="grupos-contenedor" class="br-table-wrap">
      <p class="br-muted">Cargando grupos...</p>
    </div>
  </section>
`;

export function renderUsuariosPanel(container) {
  container.innerHTML = TEMPLATE;

  const statusEl = container.querySelector('#panel-status');
  const usuariosContenedor = container.querySelector('#usuarios-contenedor');
  const gruposContenedor = container.querySelector('#grupos-contenedor');
  const formFiltros = container.querySelector('#form-filtros-usuarios');
  const btnLimpiar = container.querySelector('#btn-limpiar');

  let usuarios = [];
  let grupos = [];
  let gruposDisponibles = false;

  function paramsFiltros() {
    const fd = new FormData(formFiltros);
    return {
      search: String(fd.get('search') || '').trim(),
      is_active: String(fd.get('is_active') || ''),
      is_staff: String(fd.get('is_staff') || ''),
    };
  }

  function renderUsuarios() {
    if (!usuarios.length) {
      usuariosContenedor.innerHTML =
        '<p class="br-muted">No hay usuarios con los filtros seleccionados.</p>';
      return;
    }

    const actual = getCurrentUser();

    usuariosContenedor.innerHTML = `
      <table class="br-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Usuario</th>
            <th>Nombre</th>
            <th>Email</th>
            <th>Rol</th>
            <th>Grupos</th>
            <th>Activo</th>
            <th>Staff</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${usuarios
            .map((usuario) => {
              const profile = usuario.profile || {};
              const nombres = [
                usuario.first_name,
                usuario.last_name,
              ]
                .filter(Boolean)
                .join(' ');
              const gruposNombres = Array.isArray(usuario.groups_nombres)
                ? usuario.groups_nombres.join(', ')
                : '';
              const esActual = actual && Number(actual.id) === Number(usuario.id);
              return `
              <tr>
                <td>${escapeHtml(usuario.id)}</td>
                <td>
                  <strong>${escapeHtml(usuario.username)}</strong>
                  ${esActual ? '<span class="br-badge br-badge-neutral">Tú</span>' : ''}
                  ${usuario.is_superuser ? '<span class="br-badge br-badge-staff">Superusuario</span>' : ''}
                </td>
                <td>${escapeHtml(nombres || '—')}</td>
                <td>${escapeHtml(usuario.email || '—')}</td>
                <td>${escapeHtml(profile.role_display || profile.role || '—')}</td>
                <td>${escapeHtml(gruposNombres || '—')}</td>
                <td>${usuario.is_active ? '<span class="br-badge br-badge-aprobado">Activo</span>' : '<span class="br-badge br-badge-rechazado">Inactivo</span>'}</td>
                <td>${usuario.is_staff ? '<span class="br-badge br-badge-staff">Staff</span>' : '<span class="br-muted">No</span>'}</td>
                <td class="br-actions-cell">
                  <button type="button" class="br-btn-mini br-btn-secondary" data-editar-usuario="${escapeHtml(usuario.id)}">Editar</button>
                  ${
                    esActual
                      ? ''
                      : `<button type="button" class="br-btn-mini br-btn-outline-danger" data-eliminar-usuario="${escapeHtml(usuario.id)}">Eliminar</button>`
                  }
                </td>
              </tr>
            `;
            })
            .join('')}
        </tbody>
      </table>
    `;

    usuariosContenedor.querySelectorAll('[data-editar-usuario]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const usuario = usuarios.find((u) => u.id === Number(btn.dataset.editarUsuario));
        if (usuario) abrirFormUsuario(usuario);
      });
    });

    usuariosContenedor.querySelectorAll('[data-eliminar-usuario]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const usuario = usuarios.find((u) => u.id === Number(btn.dataset.eliminarUsuario));
        if (usuario) eliminarUsuario(usuario);
      });
    });
  }

  function renderGrupos() {
    if (!grupos.length) {
      gruposContenedor.innerHTML = '<p class="br-muted">No hay grupos registrados.</p>';
      return;
    }
    gruposContenedor.innerHTML = `
      <table class="br-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Nombre</th>
          </tr>
        </thead>
        <tbody>
          ${grupos
            .map(
              (grupo) => `
            <tr>
              <td>${escapeHtml(grupo.id)}</td>
              <td><strong>${escapeHtml(grupo.name)}</strong></td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  async function cargarUsuarios() {
    setPanelStatus(statusEl, null);
    try {
      const data = await api.usuarios.listar(paramsFiltros());
      if (!container.isConnected) return;
      usuarios = Array.isArray(data) ? data : [];
      renderUsuarios();
    } catch (error) {
      if (!container.isConnected) return;
      setPanelStatus(statusEl, errorMessage(error), 'error');
      usuariosContenedor.innerHTML = '<p class="br-muted">No se pudieron cargar los usuarios.</p>';
    }
  }

  async function cargarGrupos() {
    try {
      const data = await api.grupos.listar();
      if (!container.isConnected) return;
      grupos = Array.isArray(data) ? data : [];
      gruposDisponibles = true;
      renderGrupos();
    } catch (error) {
      if (!container.isConnected) return;
      grupos = [];
      gruposDisponibles = false;
      gruposContenedor.innerHTML =
        '<p class="br-muted">No se pudieron cargar los grupos (la API es solo para staff).</p>';
      console.warn('No se pudieron cargar grupos:', error);
    }
  }

  function abrirFormUsuario(usuario = null) {
    const editing = Boolean(usuario);
    const profile = usuario?.profile || {};
    const puedeToggleStaff = isSuperuser();
    const seleccionados = new Set((usuario?.groups || []).map(Number));

    const gruposHtml = grupos.length
      ? `
        <div class="br-label">
          <span>Grupos</span>
          <div class="br-checkbox-grid">
            ${grupos
              .map(
                (grupo) => `
              <label class="br-checkbox">
                <input type="checkbox" name="groups" value="${escapeHtml(grupo.id)}" ${
                  seleccionados.has(Number(grupo.id)) ? 'checked' : ''
                } />
                <span>${escapeHtml(grupo.name)}</span>
              </label>
            `
              )
              .join('')}
          </div>
        </div>
      `
      : '<p class="br-muted">No hay grupos disponibles para asignar.</p>';

    openModal({
      title: editing ? `Editar usuario ${usuario.username}` : 'Nuevo usuario',
      wide: true,
      bodyHtml: `
        <div class="br-form-row">
          <label class="br-label">
            <span>Usuario *</span>
            <input type="text" name="username" required autocomplete="off" class="br-input" value="${escapeHtml(
              usuario?.username || ''
            )}" />
          </label>
          <label class="br-label">
            <span>Correo electrónico</span>
            <input type="email" name="email" class="br-input" value="${escapeHtml(
              usuario?.email || ''
            )}" />
          </label>
        </div>
        <div class="br-form-row">
          <label class="br-label">
            <span>Nombres</span>
            <input type="text" name="first_name" class="br-input" value="${escapeHtml(
              usuario?.first_name || ''
            )}" />
          </label>
          <label class="br-label">
            <span>Apellidos</span>
            <input type="text" name="last_name" class="br-input" value="${escapeHtml(
              usuario?.last_name || ''
            )}" />
          </label>
        </div>
        <label class="br-label">
          <span>${editing ? 'Contraseña (opcional, dejar en blanco para mantener)' : 'Contraseña *'}</span>
          <input type="password" name="password" autocomplete="new-password" ${
            editing ? '' : 'required'
          } class="br-input" />
        </label>
        <div class="br-checkbox-grid">
          <label class="br-checkbox">
            <input type="checkbox" name="is_active" ${
              usuario ? (usuario.is_active ? 'checked' : '') : 'checked'
            } />
            <span>Usuario activo</span>
          </label>
          ${
            puedeToggleStaff
              ? `<label class="br-checkbox">
                  <input type="checkbox" name="is_staff" ${usuario?.is_staff ? 'checked' : ''} />
                  <span>Staff (acceso al Panel de Gestión)</span>
                </label>`
              : ''
          }
        </div>
        <div class="br-form-row">
          <label class="br-label">
            <span>Rol del perfil</span>
            <select name="profile_role" class="br-select">${optionsHtml(
              ROLES_PERFIL,
              profile.role || 'usuario'
            )}</select>
          </label>
          <label class="br-label">
            <span>Teléfono</span>
            <input type="text" name="profile_telefono" class="br-input" value="${escapeHtml(
              profile.telefono || ''
            )}" />
          </label>
        </div>
        <label class="br-label">
          <span>Comunidad / Sector</span>
          <input type="text" name="profile_comunidad_sector" class="br-input" value="${escapeHtml(
            profile.comunidad_sector || ''
          )}" />
        </label>
        ${gruposHtml}
      `,
      onSubmit: async (fd) => {
        const payload = {
          username: formValue(fd, 'username'),
          first_name: formValue(fd, 'first_name'),
          last_name: formValue(fd, 'last_name'),
          email: formValue(fd, 'email'),
          is_active: fd.get('is_active') === 'on',
          profile: {
            role: formValue(fd, 'profile_role') || 'usuario',
            telefono: formValue(fd, 'profile_telefono'),
            comunidad_sector: formValue(fd, 'profile_comunidad_sector'),
          },
        };

        const password = formValue(fd, 'password');
        if (password) payload.password = password;

        if (puedeToggleStaff) {
          payload.is_staff = fd.get('is_staff') === 'on';
        }

        if (gruposDisponibles) {
          payload.groups = fd
            .getAll('groups')
            .map((value) => Number(value))
            .filter((value) => !Number.isNaN(value));
        }

        if (editing) await api.usuarios.parcial(usuario.id, payload);
        else await api.usuarios.crear(payload);

        toast(editing ? 'Usuario actualizado.' : 'Usuario creado.', 'success');
        await cargarUsuarios();
      },
    });
  }

  async function eliminarUsuario(usuario) {
    const ok = await confirmDialog(
      `¿Eliminar al usuario "${usuario.username}"? Esta acción no se puede deshacer.`,
      { title: 'Eliminar usuario', confirmLabel: 'Eliminar', danger: true }
    );
    if (!ok) return;
    try {
      await api.usuarios.eliminar(usuario.id);
      toast('Usuario eliminado.', 'success');
      await cargarUsuarios();
    } catch (error) {
      setPanelStatus(statusEl, errorMessage(error), 'error');
      toast(errorMessage(error), 'error');
    }
  }

  container.querySelector('#btn-nuevo-usuario').addEventListener('click', () => abrirFormUsuario());

  formFiltros.addEventListener('submit', (event) => {
    event.preventDefault();
    cargarUsuarios();
  });

  btnLimpiar.addEventListener('click', () => {
    formFiltros.reset();
    cargarUsuarios();
  });

  (async () => {
    await Promise.all([cargarUsuarios(), cargarGrupos()]);
  })();
}
