import { getGalponState, setGalponState as saveGalponState } from '../state/toggleState.js';
import { createRegistro, listRegistros } from './api.js';

const isMobile = () => window.matchMedia('(max-width: 700px)').matches;
const galponTitleSel = '.galpon__title';

const SIZE_FROM_ID = {
  b: 'B', bb: 'B',
  a: 'A',
  aa: 'AA',
  aaa: 'AAA',
};

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function readForm(form) {
  const inputs = form.querySelectorAll('input[type="number"][name^="cantidad-"]');
  const rotosInput = form.querySelector('input[name^="rotos-"]');
  const detalles = [];
  inputs.forEach((input) => {
    const id = input.id;
    const last = id.split('-').pop();
    const tamano = SIZE_FROM_ID[last];
    if (!tamano) return;
    const cantidad = Number.parseInt(input.value, 10);
    detalles.push({ tamano, cantidad: Number.isFinite(cantidad) && cantidad >= 0 ? cantidad : 0 });
  });
  const rotosRaw = rotosInput ? Number.parseInt(rotosInput.value, 10) : 0;
  return {
    galpon: form.dataset.galpon,
    fecha: todayISO(),
    hora: nowHHMM(),
    rotos: Number.isFinite(rotosRaw) && rotosRaw >= 0 ? rotosRaw : 0,
    detalles,
  };
}

function setFeedback(galpon, message, type = 'info') {
  const el = document.querySelector(`[data-feedback-for="${galpon}"]`);
  if (!el) return;
  el.textContent = message;
  el.dataset.type = type;
}

function setAvg(galpon, text) {
  const el = document.querySelector(`[data-average="${galpon}"]`);
  if (el) el.textContent = text;
}

function applyGalponState(title, expand) {
  const body = title.parentElement.querySelector('.galpon__body');
  const icon = title.querySelector('.galpon__icon');
  const galponName = title.parentElement.dataset.galponName;
  if (expand) {
    body.removeAttribute('hidden');
    title.setAttribute('aria-expanded', 'true');
    if (icon) icon.textContent = '▼';
  } else {
    body.setAttribute('hidden', '');
    title.setAttribute('aria-expanded', 'false');
    if (icon) icon.textContent = '▶';
  }
  if (galponName) {
    saveGalponState(galponName, expand);
  }
}

function toggleGalpon(title) {
  const body = title.parentElement.querySelector('.galpon__body');
  applyGalponState(title, body.hasAttribute('hidden'));
}

function handleGalponClick(title) {
  if (isMobile()) {
    toggleGalpon(title);
  } else {
    const body = title.parentElement.querySelector('.galpon__body');
    document.querySelectorAll(galponTitleSel).forEach((t) => {
      const tBody = t.parentElement.querySelector('.galpon__body');
      applyGalponState(t, tBody.hasAttribute('hidden'));
    });
  }
}

function initializeGalpones() {
  document.querySelectorAll('.galpon[data-galpon-name]').forEach((article) => {
    const title = article.querySelector(galponTitleSel);
    const galponName = article.dataset.galponName;
    const savedState = getGalponState(galponName);
    applyGalponState(title, savedState);
  });
}

function attachListeners() {
  document.querySelectorAll(galponTitleSel).forEach((title) => {
    title.addEventListener('click', () => handleGalponClick(title));
    title.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleGalponClick(title);
      }
    });
  });
}

function cleanup() {
  document.querySelectorAll(galponTitleSel).forEach((title) => {
    const newTitle = title.cloneNode(true);
    title.parentNode.replaceChild(newTitle, title);
  });
}

function formatErrorMessage(err) {
  if (err.status === 0) return err.message || 'No se pudo conectar con el servidor';
  if (err.status >= 500) return 'Error del servidor. Intenta de nuevo en unos segundos.';
  const base = err.message || 'Solicitud inválida';
  if (Array.isArray(err.details) && err.details.length > 0) {
    const fields = err.details.map((d) => d.field).filter(Boolean);
    if (fields.length > 0) return `${base} (${fields.join(', ')})`;
  }
  return base;
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const galpon = form.dataset.galpon;
  const payload = readForm(form);

  if (payload.detalles.length !== 4) {
    setFeedback(galpon, 'Faltan campos de tamaño', 'error');
    return;
  }
  if (payload.detalles.every((d) => d.cantidad === 0) && payload.rotos === 0) {
    setFeedback(galpon, 'Ingresa al menos una cantidad mayor a 0', 'error');
    return;
  }

  setFeedback(galpon, 'Guardando…', 'info');

  try {
    const result = await createRegistro(payload);
    const t = result.totales;
    setFeedback(
      galpon,
      `Guardado (ID ${result.id}): ${t.producido} produzidos · ${t.rotos} rotos · ${t.neto} netos`,
      'success',
    );
    form.reset();
    setAvg(galpon, `Total ${galpon}: ${t.producido} producidos · ${t.neto} netos`);
    await refreshDailyTotal();
  } catch (err) {
    setFeedback(galpon, formatErrorMessage(err), 'error');
  }
}
}

function attachFormListeners() {
  document.querySelectorAll('.form__egg').forEach((form) => {
    form.addEventListener('submit', handleFormSubmit);
  });
}

async function refreshDailyTotal() {
  const prodEl = document.getElementById('total-producido');
  const rotosEl = document.getElementById('total-rotos');
  const netoEl = document.getElementById('total-neto');
  const regEl = document.getElementById('total-registros');
  if (!prodEl || !rotosEl || !netoEl || !regEl) return;
  try {
    const today = todayISO();
    const result = await listRegistros({ from: today, to: today, pageSize: 100 });
    const tot = result.items.reduce(
      (acc, r) => {
        acc.producido += r.totales.producido;
        acc.rotos += r.totales.rotos;
        acc.neto += r.totales.neto;
        return acc;
      },
      { producido: 0, rotos: 0, neto: 0 },
    );
    prodEl.textContent = tot.producido;
    rotosEl.textContent = tot.rotos;
    netoEl.textContent = tot.neto;
    regEl.textContent = `Registros: ${result.items.length}`;
  } catch (err) {
    regEl.textContent = 'No se pudo cargar el total diario';
  }
}

export function init() {
  const titulo = document.querySelector('.title');
  if (titulo) titulo.setAttribute('contentEditable', 'true');
  cleanup();
  initializeGalpones();
  attachListeners();
  attachFormListeners();
  refreshDailyTotal();
}
