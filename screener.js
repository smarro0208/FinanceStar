// ======================================================================
// SCREENER — Evaluador de acciones en tiempo real
// ======================================================================
// Toma los stocks de window.stocksUniverse, consulta /api/screener para
// datos en vivo, calcula un puntaje 1-100 combinando:
//   - Momentum (corto y mediano plazo)
//   - Volatilidad (penaliza riesgo excesivo)
//   - Posición en rango 52 semanas (evita sobrecomprado)
//   - Tendencia vs media móvil 200 días
//   - Salud geopolítica del sector
// ======================================================================

// ---------- STATE ----------
let screenerData = [];      // Datos crudos + scores
let screenerFilters = {
  sector: 'all',
  sortBy: 'score',          // 'score' | 'chg1D' | 'chg1W' | 'chg1M' | 'chg3M' | 'chg1Y' | 'volatility' | 'price'
  sortDir: 'desc',          // 'asc' | 'desc'
  minScore: 0,
  search: '',
};

// ---------- UTILIDADES ----------
function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
function fmtPct(n, dec = 2) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(dec)}%`;
}
function fmtPrice(n, cur = 'USD') {
  if (n === null || n === undefined || isNaN(n)) return '—';
  const symbol = cur === 'USD' ? '$' : cur === 'EUR' ? '€' : cur === 'MXN' ? 'MX$' : '';
  return `${symbol}${n.toFixed(2)}`;
}
function pctColor(n) {
  if (n === null || n === undefined || isNaN(n)) return 'var(--text-muted)';
  return n >= 0 ? 'var(--success)' : 'var(--danger)';
}

// ---------- SECTOR GEOPOLITICAL HEALTH ----------
// Devuelve score -100 a +100 según los conflictos activos y su impacto al sector
function sectorGeoHealth(sector) {
  if (!window.geopoliticalRisks || sector === 'ETF') return 0;
  let total = 0;
  let count = 0;
  for (const risk of window.geopoliticalRisks) {
    const impact = risk.sectorImpacts?.[sector];
    if (!impact) continue;
    const sevMult = risk.severity === 'alta' ? 3 : risk.severity === 'media' ? 2 : 1;
    // direction +1 = beneficia, -1 = perjudica; magnitude 1-3
    total += impact.direction * impact.magnitude * sevMult;
    count++;
  }
  if (count === 0) return 0;
  // Normalizar a -100..+100 (máximo teórico: magnitude 3 × sev 3 = 9 por conflicto)
  return clamp((total / (count * 9)) * 100, -100, 100);
}

// ---------- CÁLCULO DE SCORE 1-100 ----------
// Ingredientes (pesos totales = 100):
//   Momentum 1M:             20 pts
//   Momentum 3M:             15 pts
//   Posición 52sem:          15 pts (sweet spot 35-70%)
//   Tendencia vs MA200:      15 pts
//   Penalización volatilidad:15 pts (lower = better)
//   Salud geopolítica sector:20 pts
function calcularScore(stock, sector) {
  const pts = { momentum1M: 0, momentum3M: 0, range52w: 0, ma200: 0, volatility: 0, geopolitics: 0 };

  // --- Momentum 1M (0-20 pts) ---
  // +10% al mes = máximo; -10% = mínimo
  const m1 = stock.chg1M ?? 0;
  pts.momentum1M = clamp(10 + (m1 * 1.0), 0, 20);

  // --- Momentum 3M (0-15 pts) ---
  // +20% en 3M = máximo; -20% = mínimo
  const m3 = stock.chg3M ?? 0;
  pts.momentum3M = clamp(7.5 + (m3 * 0.375), 0, 15);

  // --- Posición 52 semanas (0-15 pts) ---
  // Sweet spot: 35-70% del rango (no tan bajo que esté en crisis, ni tan alto que no tenga espacio)
  const rp = stock.rangePosition ?? 50;
  if (rp >= 35 && rp <= 70) pts.range52w = 15;
  else if (rp < 35) pts.range52w = clamp((rp / 35) * 12, 0, 15);
  else /* rp > 70 */ pts.range52w = clamp(15 - ((rp - 70) / 30) * 12, 3, 15);

  // --- MA200 (0-15 pts) ---
  // Arriba de la MA200 = tendencia alcista saludable
  const ama = stock.aboveMA200 ?? 0;
  if (ama >= 0) pts.ma200 = clamp(10 + (ama * 0.25), 10, 15);
  else           pts.ma200 = clamp(10 + (ama * 0.5), 0, 10);

  // --- Volatilidad (0-15 pts, inverso) ---
  // Vol < 15% anual = excelente (15 pts); 40% = 0 pts
  const vol = stock.volatility ?? 25;
  pts.volatility = clamp(15 - ((vol - 15) / 25) * 15, 0, 15);

  // --- Geopolítica (0-20 pts, centrado en 10) ---
  const geo = sectorGeoHealth(sector);
  pts.geopolitics = clamp(10 + (geo / 100) * 10, 0, 20);

  const total = Object.values(pts).reduce((a, b) => a + b, 0);
  return {
    total: Math.round(clamp(total, 1, 100)),
    breakdown: pts,
    geoHealth: geo,
  };
}

// ---------- TEXTO DE RECOMENDACIÓN ----------
function recommendationBadge(score) {
  if (score >= 75) return { text: 'Muy favorable', cls: 'badge-low', emoji: '🟢' };
  if (score >= 60) return { text: 'Favorable',     cls: 'badge-low', emoji: '🟢' };
  if (score >= 45) return { text: 'Neutral',       cls: 'badge-med', emoji: '🟡' };
  if (score >= 30) return { text: 'Cuidado',       cls: 'badge-med', emoji: '🟠' };
  return             { text: 'Desfavorable',       cls: 'badge-high', emoji: '🔴' };
}

// ---------- SPARKLINE SVG ----------
function sparkSVG(points) {
  if (!points || points.length < 2) return '';
  const w = 80, h = 24;
  const min = Math.min(...points), max = Math.max(...points);
  const range = max - min || 1;
  const step = w / (points.length - 1);
  const coords = points.map((p, i) => `${(i * step).toFixed(1)},${(h - ((p - min) / range) * h).toFixed(1)}`);
  const color = points[points.length - 1] >= points[0] ? '#10b981' : '#ef4444';
  return `<svg width="${w}" height="${h}" style="display:block;">
    <polyline points="${coords.join(' ')}" fill="none" stroke="${color}" stroke-width="1.5"/>
  </svg>`;
}

// ---------- CARGA INICIAL ----------
async function cargarScreener(force = false) {
  const statusEl = document.getElementById('screener-status');
  const tbody = document.getElementById('screener-tbody');
  if (!statusEl || !tbody) return;

  statusEl.innerHTML = `<span class="pulse"></span> Cargando datos en vivo de ~${window.stocksUniverse.length} acciones...`;
  tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text-muted);">⏳ Consultando el mercado...</td></tr>`;

  // Aviso si estamos en file:// (no se pueden hacer requests al API)
  if (location.protocol === 'file:') {
    statusEl.textContent = '⚠️ Abre la app desplegada en Vercel para ver datos en vivo.';
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--warning);">
      Estás abriendo el archivo local. Las APIs de Yahoo Finance solo funcionan al desplegar en Vercel.
    </td></tr>`;
    return;
  }

  try {
    const symbols = window.stocksUniverse.map(s => s.t).join(',');
    const r = await fetch(`/api/screener?symbols=${symbols}${force ? '&t=' + Date.now() : ''}`);
    if (!r.ok) throw new Error(`API respondió ${r.status}`);
    const payload = await r.json();
    if (!payload.data) throw new Error('Respuesta vacía');

    // Merge con universo (para sector/emoji que no vienen de Yahoo) y calcular scores
    screenerData = payload.data
      .map(d => {
        const meta = window.stocksUniverse.find(s => s.t === d.symbol) || {};
        if (!d.ok) return { ...meta, ...d, scoreObj: null };
        const scoreObj = calcularScore(d, meta.s);
        return { ...meta, ...d, scoreObj };
      });

    const okCount = screenerData.filter(s => s.ok).length;
    const failCount = screenerData.length - okCount;
    const ts = new Date(payload.timestamp).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    statusEl.innerHTML = `✓ ${okCount} acciones evaluadas${failCount ? ` · ${failCount} fallaron` : ''} · Actualizado ${ts}`;

    renderScreener();
  } catch (err) {
    statusEl.textContent = `✗ Error: ${err.message}`;
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--danger);">
      No se pudieron cargar los datos. Intenta de nuevo en unos segundos.
    </td></tr>`;
  }
}

// ---------- RENDER TABLA ----------
function renderScreener() {
  const tbody = document.getElementById('screener-tbody');
  if (!tbody || !screenerData.length) return;

  // --- Aplicar filtros ---
  let rows = screenerData.filter(s => s.ok);
  if (screenerFilters.sector !== 'all') {
    rows = rows.filter(r => r.s === screenerFilters.sector);
  }
  if (screenerFilters.minScore > 0) {
    rows = rows.filter(r => (r.scoreObj?.total ?? 0) >= screenerFilters.minScore);
  }
  if (screenerFilters.search) {
    const q = screenerFilters.search.toLowerCase();
    rows = rows.filter(r => r.symbol.toLowerCase().includes(q) || (r.n || '').toLowerCase().includes(q));
  }

  // --- Ordenar ---
  const sortBy = screenerFilters.sortBy;
  rows.sort((a, b) => {
    let va, vb;
    if (sortBy === 'score') { va = a.scoreObj?.total ?? 0; vb = b.scoreObj?.total ?? 0; }
    else { va = a[sortBy] ?? -Infinity; vb = b[sortBy] ?? -Infinity; }
    return screenerFilters.sortDir === 'desc' ? vb - va : va - vb;
  });

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text-muted);">
      Ningún activo coincide con los filtros actuales.
    </td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const badge = recommendationBadge(r.scoreObj.total);
    const scoreColor = r.scoreObj.total >= 60 ? 'var(--success)' : r.scoreObj.total >= 45 ? 'var(--warning)' : 'var(--danger)';
    return `
      <tr class="screener-row" onclick="mostrarDetalleStock('${r.symbol}')">
        <td><span class="stock-emoji">${r.e || '📈'}</span> <strong>${r.symbol}</strong></td>
        <td class="muted-cell">${r.n || r.name}</td>
        <td class="sector-tag">${r.s || '—'}</td>
        <td>${fmtPrice(r.price, r.currency)}</td>
        <td style="color:${pctColor(r.chg1D)}">${fmtPct(r.chg1D)}</td>
        <td style="color:${pctColor(r.chg1M)}">${fmtPct(r.chg1M)}</td>
        <td style="color:${pctColor(r.chg1Y)}">${fmtPct(r.chg1Y)}</td>
        <td class="spark-cell">${sparkSVG(r.spark)}</td>
        <td>
          <div class="score-pill" style="background:${scoreColor}22;color:${scoreColor};border:1px solid ${scoreColor};">
            <strong>${r.scoreObj.total}</strong>/100
          </div>
          <div class="score-badge">${badge.emoji} ${badge.text}</div>
        </td>
      </tr>`;
  }).join('');
}

// ---------- DETALLE DE UNA ACCIÓN ----------
window.mostrarDetalleStock = function(symbol) {
  const r = screenerData.find(x => x.symbol === symbol);
  if (!r || !r.ok) return;
  const b = r.scoreObj.breakdown;
  const badge = recommendationBadge(r.scoreObj.total);

  const modal = document.getElementById('stock-detail-modal');
  const content = document.getElementById('stock-detail-content');
  content.innerHTML = `
    <h2>${r.e || '📈'} ${r.symbol} · ${r.n || r.name}</h2>
    <p style="color:var(--text-muted);margin-bottom:20px;">${r.s} · ${fmtPrice(r.price, r.currency)} · Vol anual ${r.volatility}%</p>

    <div class="score-hero" style="text-align:center;padding:20px;background:rgba(59,130,246,0.05);border-radius:12px;margin-bottom:20px;">
      <div style="font-size:3em;font-weight:bold;color:${r.scoreObj.total >= 60 ? 'var(--success)' : r.scoreObj.total >= 45 ? 'var(--warning)' : 'var(--danger)'}">${r.scoreObj.total}/100</div>
      <div style="font-size:1.2em;margin-top:4px;">${badge.emoji} ${badge.text} para invertir ahora</div>
    </div>

    <h3>Desglose del puntaje</h3>
    <div class="score-breakdown">
      ${scoreBar('Momentum 1 mes',       b.momentum1M, 20, r.chg1M  != null ? fmtPct(r.chg1M)  : '—')}
      ${scoreBar('Momentum 3 meses',     b.momentum3M, 15, r.chg3M  != null ? fmtPct(r.chg3M)  : '—')}
      ${scoreBar('Posición vs 52 sem',   b.range52w,   15, `${r.rangePosition?.toFixed(0)}% del rango`)}
      ${scoreBar('Tendencia (MA 200d)',  b.ma200,      15, fmtPct(r.aboveMA200))}
      ${scoreBar('Volatilidad (inverso)',b.volatility, 15, `${r.volatility}% anual`)}
      ${scoreBar('Salud geopolítica',    b.geopolitics,20, r.scoreObj.geoHealth >= 0 ? `+${r.scoreObj.geoHealth.toFixed(0)}` : r.scoreObj.geoHealth.toFixed(0))}
    </div>

    <h3 style="margin-top:20px;">Datos clave</h3>
    <div class="grid-4">
      <div class="stat-mini"><div class="stat-label">Precio actual</div><div class="stat-value">${fmtPrice(r.price, r.currency)}</div></div>
      <div class="stat-mini"><div class="stat-label">Máximo 52 sem</div><div class="stat-value">${fmtPrice(r.high52, r.currency)}</div></div>
      <div class="stat-mini"><div class="stat-label">Mínimo 52 sem</div><div class="stat-value">${fmtPrice(r.low52, r.currency)}</div></div>
      <div class="stat-mini"><div class="stat-label">Media 200 días</div><div class="stat-value">${fmtPrice(r.ma200, r.currency)}</div></div>
    </div>

    <h3 style="margin-top:20px;">Cambios por periodo</h3>
    <div class="grid-4">
      <div class="stat-mini"><div class="stat-label">1 día</div><div class="stat-value" style="color:${pctColor(r.chg1D)}">${fmtPct(r.chg1D)}</div></div>
      <div class="stat-mini"><div class="stat-label">1 semana</div><div class="stat-value" style="color:${pctColor(r.chg1W)}">${fmtPct(r.chg1W)}</div></div>
      <div class="stat-mini"><div class="stat-label">1 mes</div><div class="stat-value" style="color:${pctColor(r.chg1M)}">${fmtPct(r.chg1M)}</div></div>
      <div class="stat-mini"><div class="stat-label">1 año</div><div class="stat-value" style="color:${pctColor(r.chg1Y)}">${fmtPct(r.chg1Y)}</div></div>
    </div>

    <h3 style="margin-top:20px;">Interpretación</h3>
    <div class="info-box">
      ${interpretacion(r)}
    </div>
  `;
  modal.classList.remove('hidden');
};

function scoreBar(label, value, max, detail) {
  const pct = (value / max) * 100;
  const color = pct >= 60 ? 'var(--success)' : pct >= 35 ? 'var(--warning)' : 'var(--danger)';
  return `
    <div class="score-row">
      <div class="score-row-label">${label}</div>
      <div class="score-row-bar">
        <div class="score-row-fill" style="width:${pct}%;background:${color};"></div>
      </div>
      <div class="score-row-value">${value.toFixed(1)}/${max}</div>
      <div class="score-row-detail">${detail}</div>
    </div>`;
}

function interpretacion(r) {
  const s = r.scoreObj.total;
  const parts = [];
  if (s >= 60)     parts.push(`<strong>${r.symbol}</strong> muestra condiciones favorables para invertir. `);
  else if (s >= 45) parts.push(`<strong>${r.symbol}</strong> está en una zona neutral — no hay señales claras ni a favor ni en contra. `);
  else             parts.push(`<strong>${r.symbol}</strong> presenta señales desfavorables — conviene esperar o investigar más antes de comprar. `);

  if (r.chg1M > 10) parts.push(`Subió fuerte (${fmtPct(r.chg1M)}) en el último mes, lo que puede ser momentum o estar cerca de sobrecompra. `);
  else if (r.chg1M < -10) parts.push(`Cayó ${fmtPct(r.chg1M)} en el último mes — podría ser oportunidad de compra o señal de problemas. `);

  if (r.volatility > 35) parts.push(`Volatilidad alta (${r.volatility}% anual) — cambios bruscos son normales en este activo. `);
  else if (r.volatility < 18) parts.push(`Volatilidad baja (${r.volatility}% anual) — movimientos relativamente estables. `);

  if (r.rangePosition > 85) parts.push(`Está cerca del máximo de 52 semanas (${r.rangePosition.toFixed(0)}%) — poco espacio para subir sin corrección. `);
  else if (r.rangePosition < 20) parts.push(`Está cerca del mínimo de 52 semanas (${r.rangePosition.toFixed(0)}%) — o es oportunidad o está en tendencia bajista. `);

  const geo = r.scoreObj.geoHealth;
  if (Math.abs(geo) > 20) {
    const dir = geo > 0 ? 'favorable' : 'desfavorable';
    parts.push(`El contexto geopolítico actual es <strong>${dir}</strong> para el sector <em>${r.s}</em>. `);
  }

  parts.push(`<br><br><em>Recordatorio: este puntaje es una guía cuantitativa, no una recomendación de inversión. Siempre investiga y considera tu perfil de riesgo.</em>`);
  return parts.join('');
}

// ---------- INTERACCIÓN CON FILTROS ----------
window.cerrarDetalle = function() {
  document.getElementById('stock-detail-modal').classList.add('hidden');
};

window.refrescarScreener = function() {
  cargarScreener(true);
};

window.aplicarFiltros = function() {
  screenerFilters.sector   = document.getElementById('filter-sector').value;
  screenerFilters.sortBy   = document.getElementById('filter-sort').value;
  screenerFilters.sortDir  = document.getElementById('filter-dir').value;
  screenerFilters.minScore = parseInt(document.getElementById('filter-minscore').value || 0);
  screenerFilters.search   = document.getElementById('filter-search').value.trim();
  renderScreener();
};

window.limpiarFiltros = function() {
  document.getElementById('filter-sector').value = 'all';
  document.getElementById('filter-sort').value = 'score';
  document.getElementById('filter-dir').value = 'desc';
  document.getElementById('filter-minscore').value = 0;
  document.getElementById('filter-search').value = '';
  aplicarFiltros();
};

// ---------- INICIAR ----------
// Llena el dropdown de sectores dinámicamente y lanza la carga inicial
function initScreener() {
  if (!window.stocksUniverse) return;
  const sectorSel = document.getElementById('filter-sector');
  if (sectorSel && sectorSel.options.length <= 1) {
    const sectores = [...new Set(window.stocksUniverse.map(s => s.s))].sort();
    sectores.forEach(sec => {
      const opt = document.createElement('option');
      opt.value = sec;
      opt.textContent = sec;
      sectorSel.appendChild(opt);
    });
  }
  cargarScreener();
}

// Cargar apenas el DOM esté listo
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initScreener);
} else {
  initScreener();
}

// Exponer para debugging
window.cargarScreener = cargarScreener;
window.screenerData = () => screenerData;
