import { listRegistros } from './api.js';

function sum(items, key) {
  return items.reduce((acc, r) => acc + (r.totales?.[key] || 0), 0);
}

function renderStats({ total, producido, rotos, neto, registros, porGalpon }) {
  const root = document.getElementById('progreso-stats');
  if (!root) return;
  const galponRows = Object.entries(porGalpon)
    .map(([g, t]) => `<tr><td>${g}</td><td>${t.producido}</td><td>${t.rotos}</td><td>${t.neto}</td></tr>`)
    .join('');
  root.innerHTML = `
    <p>Total registros: <strong>${registros}</strong></p>
    <table class="inventory__table">
      <thead>
        <tr><th>Métrica</th><th>Valor</th></tr>
      </thead>
      <tbody>
        <tr><td>Producido</td><td>${producido}</td></tr>
        <tr><td>Rotos</td><td>${rotos}</td></tr>
        <tr class="inventory__neto"><td>Neto</td><td>${neto}</td></tr>
      </tbody>
    </table>
    <h3>Por galpón</h3>
    <table class="inventory__table">
      <thead>
        <tr><th>Galpón</th><th>Producido</th><th>Rotos</th><th>Neto</th></tr>
      </thead>
      <tbody>${galponRows}</tbody>
    </table>
  `;
}

function setMessage(text, type = 'info') {
  const el = document.getElementById('progreso-message');
  if (el) {
    el.textContent = text;
    el.dataset.type = type;
  }
}

async function load() {
  setMessage('Cargando acumulado…', 'info');
  try {
    const result = await listRegistros({ pageSize: 100 });
    const items = result.items || [];
    const porGalpon = items.reduce((acc, r) => {
      if (!acc[r.galpon]) acc[r.galpon] = { producido: 0, rotos: 0, neto: 0 };
      acc[r.galpon].producido += r.totales.producido;
      acc[r.galpon].rotos += r.totales.rotos;
      acc[r.galpon].neto += r.totales.neto;
      return acc;
    }, {});
    renderStats({
      total: items.length,
      producido: sum(items, 'producido'),
      rotos: sum(items, 'rotos'),
      neto: sum(items, 'neto'),
      registros: items.length,
      porGalpon,
    });
    setMessage(`${items.length} registros cargados`, 'success');
  } catch (err) {
    setMessage(err.message || 'No se pudo cargar el progreso', 'error');
  }
}

export function init() {
  const btn = document.getElementById('progreso-refresh');
  if (btn) btn.addEventListener('click', load);
  load();
}
