let renderHandler = null;

export function currentPath() {
  return window.location.pathname.replace(/\/+$/, '') || '/';
}

export function navigate(path, { replace = false } = {}) {
  const target = path.startsWith('/') ? path : `/${path}`;
  const current = `${window.location.pathname}${window.location.search}`;
  if (target === current) return;
  if (replace) {
    window.history.replaceState({}, '', target);
  } else {
    window.history.pushState({}, '', target);
  }
  if (renderHandler) renderHandler();
}

export function startRouter(handler) {
  renderHandler = handler;

  window.addEventListener('popstate', () => {
    if (renderHandler) renderHandler();
  });

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest('a[data-link]');
    if (!link) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const href = link.getAttribute('href');
    if (!href || !href.startsWith('/') || link.target === '_blank') return;
    event.preventDefault();
    navigate(href);
  });

  handler();
}

export function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}
