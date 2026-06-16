import { listRegistros, listGalpones, listTamanos } from './api.js';

const GALPONES = ['primeras', 'segundas', 'terceras'];
const TAMANO_ORDER = ['B', 'A', 'AA', 'AAA'];
const GALPON_LABEL = { primeras: 'Primeras', segundas: 'Segundas', terceras: 'Terceras' };

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function setFeedback(message, type = 'info') {
  const el = document.getElementById('inventory-feedback');
  if (!el) return;
  el.textContent = message;
  el.dataset.type = type;
}

function buildCard(galpon, registro) {
  const detallesMap = new Map();
  if (registro) {
    registro.detalles.forEach((d) => detallesMap.set(d.tamano, d.cantidad));
  }
  const rows = TAMANO_ORDER.map((tamano) => {
    const cant = detallesMap.get(tamano) ?? 0;
    return `<tr><td>${tamano}</td><td>${cant}</td></tr>`;
  }).join('');

  let footer = '';
  if (registro) {
    const t = registro.totales;
    footer = `
      <tfoot>
        <tr><th>Producido</th><td>${t.producido}</td></tr>
        <tr><th>Rotos</th><td>${t.rotos}</td></tr>
        <tr class="inventory__neto"><th>Neto</th><td>${t.neto}</td></tr>
      </tfoot>`;
  }

  const empty = registro
    ? ''
    : '<p class="inventory__empty">Sin registro para este galpón en la fecha seleccionada.</p>';

  const meta = registro
    ? `<p class="inventory__meta">Fecha: <strong>${registro.fecha}</strong> · Hora: <strong>${registro.hora}</strong> · ID: <strong>${registro.id}</strong></p>`
    : '';

  return `
    <article class="inventory__card" data-galpon="${galpon}">
      <h2>${GALPON_LABEL[galpon]}</h2>
      ${meta}
      <table class="inventory__table">
        <thead>
          <tr><th>Tamaño</th><th>Cantidad</th></tr>
        </thead>
        <tbody>${rows}</tbody>
        ${footer}
      </table>
      ${empty}
    </article>`;
}

function renderGrid(registros) {
  const grid = document.getElementById('inventory-grid');
  if (!grid) return;
  const map = new Map();
  registros.forEach((r) => map.set(r.galpon, r));
  grid.innerHTML = GALPONES.map((g) => buildCard(g, map.get(g) || null)).join('');
}

async function loadCatalogs() {
  try {
    const [galpones, tamanos] = await Promise.all([listGalpones(), listTamanos()]);
    if (Array.isArray(galpones?.items)) {
      galpones.items.forEach((g) => {
        if (!GALPONES.includes(g.codigo)) GALPONES.push(g.codigo);
        if (g.nombre) GALPON_LABEL[g.codigo] = g.nombre;
      });
    }
    if (Array.isArray(tamanos?.items)) {
      const order = tamanos.items.map((t) => t.codigo);
      if (order.length > 0) {
        TAMANO_ORDER.length = 0;
        TAMANO_ORDER.push(...order);
      }
    }
  } catch {
    // Catálogos fallaron (backend caído), usamos defaults
  }
}

async function loadRegistros() {
  const dateEl = document.getElementById('inventory-date');
  const fecha = dateEl?.value || todayISO();
  setFeedback('Cargando…', 'info');
  try {
    const result = await listRegistros({ from: fecha, to: fecha, pageSize: 100 });
    renderGrid(result.items);
    setFeedback(`${result.items.length} registro(s) para ${fecha}`, 'success');
  } catch (err) {
    setFeedback(err.message || 'No se pudo cargar el inventario', 'error');
    const grid = document.getElementById('inventory-grid');
    if (grid) grid.innerHTML = GALPONES.map((g) => buildCard(g, null)).join('');
  }
}

function attachListeners() {
  const dateEl = document.getElementById('inventory-date');
  const refreshBtn = document.getElementById('inventory-refresh');
  if (dateEl) {
    if (!dateEl.value) dateEl.value = todayISO();
    dateEl.addEventListener('change', loadRegistros);
  }
  if (refreshBtn) refreshBtn.addEventListener('click', loadRegistros);
}

export async function init() {
  attachListeners();
  await loadCatalogs();
  await loadRegistros();
}
