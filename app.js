// Los datos geopolíticos se cargan desde data/geopolitical.js (expuesto en window)
// ==================== CONFIG CHART.JS ====================
Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = '#334155';
Chart.defaults.font.family = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

const colorPalette = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#06b6d4', '#f97316', '#84cc16', '#8b5cf6'];

// ==================== TABS ====================
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.tab).classList.add('active');
  });
});

// ==================== MARKET STATUS ====================
async function checkMarketStatus() {
  const el = document.getElementById('market-status');
  try {
    const r = await fetch('/api/stock?ticker=SPY&type=quote');
    if (r.ok) {
      const data = await r.json();
      const arrow = data.changePercent >= 0 ? '▲' : '▼';
      const color = data.changePercent >= 0 ? 'var(--success)' : 'var(--danger)';
      el.innerHTML = `Datos en vivo • SPY $${data.price?.toFixed(2)} <span style="color:${color};">${arrow} ${data.changePercent?.toFixed(2)}%</span>`;
    } else {
      el.textContent = 'Modo offline — usa ejemplos precargados';
      document.querySelector('.pulse').style.background = 'var(--warning)';
    }
  } catch {
    el.textContent = 'Modo local — despliega en Vercel para datos en vivo';
    document.querySelector('.pulse').style.background = 'var(--warning)';
  }
}
window.addEventListener('load', checkMarketStatus);

// ==================== PERFIL DE RIESGO ====================
const preguntas = [
  { q: "Si tu inversión pierde 20% en un mes, ¿qué harías?",
    opts: [{t:"Vendería todo",v:1},{t:"Vendería una parte",v:2},{t:"Esperaría",v:3},{t:"Compraría más",v:4}]},
  { q: "¿Cuál es tu horizonte de inversión?",
    opts: [{t:"&lt;2 años",v:1},{t:"2-5 años",v:2},{t:"5-10 años",v:3},{t:"&gt;10 años",v:4}]},
  { q: "¿Qué tanta experiencia tienes?",
    opts: [{t:"Ninguna",v:1},{t:"Poca",v:2},{t:"Moderada",v:3},{t:"Amplia",v:4}]},
  { q: "¿Cuál es tu objetivo principal?",
    opts: [{t:"Preservar valor",v:1},{t:"Superar inflación",v:2},{t:"Crecer largo plazo",v:3},{t:"Maximizar rendimiento",v:4}]},
  { q: "¿Qué % de tus ingresos podrías perder?",
    opts: [{t:"Nada",v:1},{t:"Hasta 5%",v:2},{t:"5-20%",v:3},{t:"&gt;20%",v:4}]}
];

function renderQuiz() {
  document.getElementById('quiz-container').innerHTML = preguntas.map((p, i) => `
    <div class="question-block">
      <p>${i + 1}. ${p.q}</p>
      ${p.opts.map(o => `<label class="option-label"><input type="radio" name="q${i}" value="${o.v}"> ${o.t}</label>`).join('')}
    </div>
  `).join('');
}
renderQuiz();

window.calcularPerfil = function() {
  let total = 0, contestadas = 0;
  preguntas.forEach((_, i) => {
    const sel = document.querySelector(`input[name="q${i}"]:checked`);
    if (sel) { total += parseInt(sel.value); contestadas++; }
  });
  if (contestadas < preguntas.length) {
    alert('Por favor responde todas las preguntas.');
    return;
  }
  const max = preguntas.length * 4;
  const pct = (total / max) * 100;
  let perfil, desc, color;
  if (pct < 40) {
    perfil = "Conservador"; color = "badge-low";
    desc = "Prefieres seguridad sobre rentabilidad. Te convienen bonos, CDTs, fondos de dinero, y un pequeño % en acciones estables.";
  } else if (pct < 70) {
    perfil = "Moderado"; color = "badge-med";
    desc = "Buscas balance entre crecimiento y seguridad. Te conviene un portafolio mixto: ~60% acciones (ETFs amplios) y ~40% bonos.";
  } else {
    perfil = "Agresivo"; color = "badge-high";
    desc = "Aceptas volatilidad a cambio de mayor retorno potencial. Mayor exposición a acciones de crecimiento, emergentes, small caps.";
  }
  document.getElementById('perfil-content').innerHTML = `
    <div class="grid-3">
      <div class="stat-card primary"><h4>Puntaje</h4><div class="value">${total}/${max}</div></div>
      <div class="stat-card"><h4>Perfil</h4><div class="value" style="font-size:1.3em;"><span class="badge ${color}">${perfil}</span></div></div>
      <div class="stat-card"><h4>Posición</h4><div class="value">${pct.toFixed(0)}%</div><div class="sub">Del máximo</div></div>
    </div>
    <p style="margin-top:16px;color:var(--text-muted);">${desc}</p>
  `;
  document.getElementById('perfil-result').classList.remove('hidden');
  document.getElementById('p-perfil').value = perfil.toLowerCase();
};

// ==================== VOLATILIDAD ====================
const ejemplos = {
  sp500: { n: "S&P 500 (SPY)", d: "2.1,-0.8,3.2,1.5,-2.3,4.1,0.9,-1.2,2.8,1.1,-0.5,3.4" },
  apple: { n: "Apple (AAPL)", d: "5.2,-3.1,6.8,-1.5,4.2,-2.8,7.1,3.5,-4.2,5.9,-1.8,4.5" },
  tesla: { n: "Tesla (TSLA)", d: "12.5,-8.3,15.2,-6.8,9.1,-11.2,18.4,7.5,-9.8,14.2,-7.5,10.8" },
  bonos: { n: "Bonos del Tesoro", d: "0.3,0.5,-0.2,0.4,0.1,0.6,-0.3,0.4,0.2,0.5,-0.1,0.3" },
  bitcoin: { n: "Bitcoin (BTC)", d: "18.5,-22.3,30.1,-15.8,24.2,-28.5,35.2,12.8,-19.5,27.4,-14.2,22.1" },
  oro: { n: "Oro (GLD)", d: "1.8,-1.2,2.5,0.8,-1.5,3.2,-0.5,1.9,2.1,-0.8,1.5,2.3" }
};

window.cargarEjemplo = function(k) {
  document.getElementById('vol-nombre').value = ejemplos[k].n;
  document.getElementById('vol-datos').value = ejemplos[k].d;
};

let priceChart = null, histogramChart = null;
let ultimoActivo = null; // guarda los precios del último buscado para graficar

window.buscarEnVivo = async function() {
  const query = document.getElementById('search-input').value.trim();
  const tipo = document.getElementById('search-type').value;
  const statusEl = document.getElementById('search-status');
  if (!query) { statusEl.textContent = '⚠️ Escribe un ticker primero.'; return; }

  statusEl.innerHTML = '<span class="loader"></span>Buscando datos del mercado...';
  try {
    const url = tipo === 'stock'
      ? `/api/stock?ticker=${encodeURIComponent(query)}&type=history&interval=1mo&range=2y`
      : `/api/crypto?id=${encodeURIComponent(query.toLowerCase())}&type=history&days=730`;
    const r = await fetch(url);
    const data = await r.json();

    if (!r.ok) {
      statusEl.innerHTML = `❌ ${data.error || 'No encontrado.'}<br><span style="font-size:0.85em;">${data.hint || ''}</span>`;
      return;
    }
    if (!data.returns || data.returns.length < 6) {
      statusEl.textContent = '❌ Datos insuficientes.';
      return;
    }

    document.getElementById('vol-nombre').value = data.name || data.symbol || query;
    document.getElementById('vol-datos').value = data.returns.join(',');
    ultimoActivo = data;

    // Traer info del sector (solo para acciones)
    if (tipo === 'stock') {
      try {
        const infoR = await fetch(`/api/asset-info?ticker=${encodeURIComponent(query)}`);
        if (infoR.ok) {
          const info = await infoR.json();
          ultimoActivo.info = info;
        }
      } catch {}
    }

    const precio = data.currentPrice || data.price;
    const moneda = data.currency || 'USD';
    statusEl.innerHTML = `✅ <strong>${data.name || data.symbol}</strong> cargado • ${data.returns.length} meses de datos${precio ? ` • Precio: ${precio.toFixed(2)} ${moneda}` : ''}`;

    calcularVolatilidad();
  } catch (err) {
    statusEl.innerHTML = `❌ Error: ${err.message}`;
  }
};

window.calcularVolatilidad = function() {
  const datos = document.getElementById('vol-datos').value
    .split(',').map(x => parseFloat(x.trim())).filter(x => !isNaN(x));
  if (datos.length < 6) { alert('Ingresa al menos 6 rendimientos.'); return; }

  const media = datos.reduce((a,b)=>a+b,0) / datos.length;
  const varianza = datos.reduce((s,x)=>s+Math.pow(x-media,2),0) / (datos.length-1);
  const stdM = Math.sqrt(varianza);
  const stdA = stdM * Math.sqrt(12);
  const min = Math.min(...datos);
  const max = Math.max(...datos);

  let cat, color;
  if (stdA < 10) { cat = "Baja"; color = "badge-low"; }
  else if (stdA < 25) { cat = "Media"; color = "badge-med"; }
  else { cat = "Alta"; color = "badge-high"; }

  const nombre = document.getElementById('vol-nombre').value || "Activo";

  // Stat cards
  document.getElementById('vol-stats').innerHTML = `
    <div class="stat-card ${stdA >= 25 ? 'danger' : stdA >= 10 ? 'warning' : 'success'}">
      <h4>Volatilidad anual</h4>
      <div class="value">${stdA.toFixed(1)}%</div>
      <div class="sub"><span class="badge ${color}">${cat}</span></div>
    </div>
    <div class="stat-card ${media >= 0 ? 'success' : 'danger'}">
      <h4>Rendimiento mensual</h4>
      <div class="value">${media.toFixed(2)}%</div>
      <div class="sub">Anualizado: ${(media*12).toFixed(1)}%</div>
    </div>
    <div class="stat-card danger">
      <h4>Peor mes</h4>
      <div class="value">${min.toFixed(1)}%</div>
    </div>
    <div class="stat-card success">
      <h4>Mejor mes</h4>
      <div class="value">+${max.toFixed(1)}%</div>
    </div>
  `;

  // Asset info card
  let infoHtml = '';
  if (ultimoActivo?.info && ultimoActivo.info.sector) {
    const info = ultimoActivo.info;
    infoHtml = `
      <div class="asset-info-card">
        <h4><span class="ticker-badge">${info.symbol}</span> ${info.name}</h4>
        <div style="margin-top:8px;">
          ${info.sector ? `<span class="asset-tag">🏭 ${sectorNamesES[info.sector] || info.sector}</span>` : ''}
          ${info.industry ? `<span class="asset-tag">⚙️ ${info.industry}</span>` : ''}
          ${info.country ? `<span class="asset-tag">🌐 ${info.country}</span>` : ''}
          ${info.employees ? `<span class="asset-tag">👥 ${info.employees.toLocaleString()} empleados</span>` : ''}
        </div>
        ${info.summary ? `<p style="color:var(--text-muted);font-size:0.88em;margin-top:10px;">${info.summary}…</p>` : ''}
      </div>
    `;
  }
  document.getElementById('asset-info-container').innerHTML = infoHtml;

  // Gráfico de precio histórico
  if (priceChart) priceChart.destroy();
  if (ultimoActivo?.prices && ultimoActivo.prices.length > 0) {
    const ctx = document.getElementById('price-chart');
    priceChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ultimoActivo.prices.map(p => new Date(p.t).toLocaleDateString('es', {month:'short',year:'2-digit'})),
        datasets: [{
          label: 'Precio',
          data: ultimoActivo.prices.map(p => p.p),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.15)',
          fill: true,
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 6,
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          title: { display: true, text: 'Precio histórico', color: '#f1f5f9', font: { size: 14 } }
        },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: 'rgba(51,65,85,0.3)' } }
        }
      }
    });
  } else {
    // Sin precios, mostrar los rendimientos acumulados como proxy
    const ctx = document.getElementById('price-chart');
    let acum = 100;
    const serie = [acum];
    datos.forEach(r => { acum = acum * (1 + r/100); serie.push(acum); });
    priceChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: serie.map((_,i)=>`M${i}`),
        datasets: [{
          label: 'Valor (base 100)',
          data: serie,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.15)',
          fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, title: { display: true, text: 'Evolución simulada (base 100)', color: '#f1f5f9' } },
        scales: { x: { grid: { display: false } }, y: { grid: { color: 'rgba(51,65,85,0.3)' } } }
      }
    });
  }

  // Histograma de rendimientos
  if (histogramChart) histogramChart.destroy();
  const bins = 8;
  const step = (max - min) / bins || 1;
  const hist = Array(bins).fill(0);
  const labels = [];
  for (let i = 0; i < bins; i++) {
    const from = min + i * step;
    labels.push(`${from.toFixed(1)}%`);
  }
  datos.forEach(v => {
    let idx = Math.floor((v - min) / step);
    if (idx >= bins) idx = bins - 1;
    if (idx < 0) idx = 0;
    hist[idx]++;
  });
  const histColors = labels.map((_, i) => {
    const valor = min + i * step + step/2;
    return valor < 0 ? '#ef4444' : valor < media ? '#f59e0b' : '#10b981';
  });
  histogramChart = new Chart(document.getElementById('histogram-chart'), {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Frecuencia', data: hist, backgroundColor: histColors, borderRadius: 4 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, title: { display: true, text: 'Distribución de rendimientos', color: '#f1f5f9', font: { size: 14 } } },
      scales: { x: { grid: { display: false } }, y: { grid: { color: 'rgba(51,65,85,0.3)' }, beginAtZero: true, ticks: { precision: 0 } } }
    }
  });

  // Diagnóstico
  document.getElementById('vol-content').innerHTML = `
    <div class="metric"><span class="metric-label">Activo</span><span class="metric-value">${nombre}</span></div>
    <div class="metric"><span class="metric-label">Volatilidad mensual (σ)</span><span class="metric-value">${stdM.toFixed(2)}%</span></div>
    <div class="metric"><span class="metric-label">Rango del 68% de meses</span><span class="metric-value">${(media-stdM).toFixed(1)}% a ${(media+stdM).toFixed(1)}%</span></div>
    <div class="metric"><span class="metric-label">Rango del 95% de meses</span><span class="metric-value">${(media-2*stdM).toFixed(1)}% a ${(media+2*stdM).toFixed(1)}%</span></div>
    <p style="margin-top:14px;color:var(--text-muted);font-size:0.9em;">
      💡 Con volatilidad anual de ${stdA.toFixed(1)}%, en un año típico este activo puede moverse ±${stdA.toFixed(1)}% alrededor de su rendimiento promedio (regla del 68%).
    </p>
  `;

  document.getElementById('vol-result').classList.remove('hidden');
  document.getElementById('p-vol').value = stdA.toFixed(2);
};

// ==================== DIVERSIFICACIÓN ====================
let activos = [];
let pieChart = null, sectorChart = null;

const portafolios = {
  conservador: [
    { n: "Bonos gubernamentales", p: 60, t: "bonos" },
    { n: "ETF S&P 500", p: 20, t: "acciones" },
    { n: "Fondo de dinero", p: 15, t: "efectivo" },
    { n: "Oro", p: 5, t: "materias" }
  ],
  balanceado: [
    { n: "ETF S&P 500", p: 40, t: "acciones" },
    { n: "ETF internacional", p: 20, t: "acciones" },
    { n: "Bonos corporativos", p: 25, t: "bonos" },
    { n: "REITs", p: 10, t: "inmobiliario" },
    { n: "Efectivo", p: 5, t: "efectivo" }
  ],
  agresivo: [
    { n: "ETF Nasdaq", p: 35, t: "acciones" },
    { n: "Emergentes", p: 20, t: "acciones" },
    { n: "Small cap", p: 20, t: "acciones" },
    { n: "Crypto", p: 10, t: "cripto" },
    { n: "Bonos corporativos", p: 10, t: "bonos" },
    { n: "Efectivo", p: 5, t: "efectivo" }
  ],
  concentrado: [
    { n: "Tesla", p: 70, t: "acciones" },
    { n: "Bitcoin", p: 20, t: "cripto" },
    { n: "Efectivo", p: 10, t: "efectivo" }
  ]
};

window.cargarPortafolio = function(k) { activos = [...portafolios[k]]; renderActivos(); };
window.agregarActivo = function() { activos.push({ n: "", p: 0, t: "acciones" }); renderActivos(); };
window.eliminarActivo = function(i) { activos.splice(i, 1); renderActivos(); };
window.actualizarActivo = function(i, campo, val) { activos[i][campo] = campo === 'p' ? parseFloat(val) || 0 : val; };

function renderActivos() {
  const c = document.getElementById('portfolio-list');
  if (activos.length === 0) {
    c.innerHTML = '<p style="color:var(--text-muted);margin:14px 0;">No hay activos. Agrega uno o carga un ejemplo.</p>';
    return;
  }
  c.innerHTML = `
    <div class="asset-row" style="font-weight:600;color:var(--text-muted);font-size:0.82em;">
      <div>Nombre</div><div>Tipo</div><div>% del total</div><div></div>
    </div>
  ` + activos.map((a, i) => `
    <div class="asset-row">
      <input type="text" value="${a.n}" placeholder="Nombre" onchange="actualizarActivo(${i},'n',this.value)">
      <select onchange="actualizarActivo(${i},'t',this.value)">
        <option value="acciones" ${a.t==='acciones'?'selected':''}>Acciones</option>
        <option value="bonos" ${a.t==='bonos'?'selected':''}>Bonos</option>
        <option value="efectivo" ${a.t==='efectivo'?'selected':''}>Efectivo</option>
        <option value="inmobiliario" ${a.t==='inmobiliario'?'selected':''}>Inmobiliario</option>
        <option value="materias" ${a.t==='materias'?'selected':''}>Materias primas</option>
        <option value="cripto" ${a.t==='cripto'?'selected':''}>Cripto</option>
      </select>
      <input type="number" value="${a.p}" min="0" max="100" step="0.1" onchange="actualizarActivo(${i},'p',this.value)">
      <button class="remove-btn" onclick="eliminarActivo(${i})">✕</button>
    </div>
  `).join('');
}
renderActivos();

window.analizarPortafolio = function() {
  if (activos.length === 0) { alert('Agrega al menos un activo.'); return; }
  const total = activos.reduce((s, a) => s + a.p, 0);
  if (Math.abs(total - 100) > 0.5) {
    alert(`Los porcentajes deben sumar 100%. Actualmente: ${total.toFixed(1)}%.`);
    return;
  }
  const maxActivo = activos.reduce((m, a) => a.p > m.p ? a : m, activos[0]);
  const tipos = {};
  activos.forEach(a => { tipos[a.t] = (tipos[a.t] || 0) + a.p; });
  const numTipos = Object.keys(tipos).length;
  const hhi = activos.reduce((s, a) => s + Math.pow(a.p, 2), 0);
  const divScore = Math.max(0, Math.min(100, 100 - (hhi - 10000/activos.length) / 100));

  let cat, color;
  if (hhi < 2500 && numTipos >= 4) { cat = "Bien diversificado"; color = "badge-low"; }
  else if (hhi < 4000 && numTipos >= 3) { cat = "Diversificación moderada"; color = "badge-med"; }
  else { cat = "Poco diversificado"; color = "badge-high"; }

  // Stat cards
  document.getElementById('div-stats').innerHTML = `
    <div class="stat-card primary"><h4>Activos</h4><div class="value">${activos.length}</div></div>
    <div class="stat-card"><h4>Tipos diferentes</h4><div class="value">${numTipos}</div></div>
    <div class="stat-card ${maxActivo.p > 25 ? 'danger' : 'success'}"><h4>Mayor peso</h4><div class="value">${maxActivo.p}%</div><div class="sub">${maxActivo.n}</div></div>
    <div class="stat-card ${divScore > 70 ? 'success' : divScore > 40 ? 'warning' : 'danger'}"><h4>Diversificación</h4><div class="value">${divScore.toFixed(0)}</div><div class="sub">de 100</div></div>
  `;

  // Advertencias
  let advertencias = [];
  if (maxActivo.p > 25) advertencias.push(`⚠️ "${maxActivo.n}" representa ${maxActivo.p}% — riesgo alto de concentración.`);
  if (!tipos.bonos && !tipos.efectivo) advertencias.push(`⚠️ No tienes activos defensivos (bonos o efectivo).`);
  if ((tipos.cripto || 0) > 15) advertencias.push(`⚠️ Tu exposición a cripto es ${tipos.cripto}% — muy volátil.`);

  document.getElementById('div-content').innerHTML = `
    <div class="flex" style="margin-bottom:12px;"><span class="metric-label">Diagnóstico:</span>&nbsp;<span class="badge ${color}">${cat}</span></div>
    <p style="color:var(--text-muted);">${advertencias.length ? 'Puntos de atención:' : 'Tu portafolio se ve saludable en términos de concentración.'}</p>
    ${advertencias.map(a => `<p style="color:var(--warning);font-size:0.9em;margin-top:8px;">${a}</p>`).join('')}
  `;
  document.getElementById('div-result').classList.remove('hidden');
  document.getElementById('p-activos').value = activos.length;

  // Pie chart de activos
  if (pieChart) pieChart.destroy();
  pieChart = new Chart(document.getElementById('pie-chart'), {
    type: 'doughnut',
    data: {
      labels: activos.map(a => a.n),
      datasets: [{
        data: activos.map(a => a.p),
        backgroundColor: colorPalette.slice(0, activos.length),
        borderColor: '#0f172a', borderWidth: 2
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { color: '#f1f5f9', font: { size: 11 } } },
        title: { display: true, text: 'Por activo', color: '#f1f5f9' }
      }
    }
  });

  // Sector chart (por tipo)
  if (sectorChart) sectorChart.destroy();
  const tipoNombres = { acciones: 'Acciones', bonos: 'Bonos', efectivo: 'Efectivo', inmobiliario: 'Inmobiliario', materias: 'Materias primas', cripto: 'Cripto' };
  sectorChart = new Chart(document.getElementById('sector-chart'), {
    type: 'doughnut',
    data: {
      labels: Object.keys(tipos).map(t => tipoNombres[t] || t),
      datasets: [{
        data: Object.values(tipos),
        backgroundColor: colorPalette.slice(0, Object.keys(tipos).length),
        borderColor: '#0f172a', borderWidth: 2
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { color: '#f1f5f9', font: { size: 11 } } },
        title: { display: true, text: 'Por tipo de activo', color: '#f1f5f9' }
      }
    }
  });
};

// ==================== ESCENARIOS ====================
const escenariosPre = {
  bonos: { pes: 0, real: 3, opt: 5 },
  sp500: { pes: -2, real: 8, opt: 15 },
  tech: { pes: -10, real: 12, opt: 25 }
};
let scenarioChart = null;

window.cargarEscenario = function(k) {
  const e = escenariosPre[k];
  document.getElementById('esc-pes').value = e.pes;
  document.getElementById('esc-real').value = e.real;
  document.getElementById('esc-opt').value = e.opt;
};

window.simularEscenarios = function() {
  const monto = parseFloat(document.getElementById('esc-monto').value) || 0;
  const aporte = parseFloat(document.getElementById('esc-aporte').value) || 0;
  const anios = parseInt(document.getElementById('esc-anios').value) || 1;
  const rPes = parseFloat(document.getElementById('esc-pes').value) / 100;
  const rReal = parseFloat(document.getElementById('esc-real').value) / 100;
  const rOpt = parseFloat(document.getElementById('esc-opt').value) / 100;

  const proyectar = (r) => {
    const saldos = [monto];
    let saldo = monto;
    for (let y = 1; y <= anios; y++) {
      for (let m = 0; m < 12; m++) saldo = saldo * (1 + r/12) + aporte;
      saldos.push(saldo);
    }
    return saldos;
  };
  const pes = proyectar(rPes), real = proyectar(rReal), opt = proyectar(rOpt);
  const totalInv = monto + aporte * 12 * anios;
  const fmt = v => '$' + v.toLocaleString('es', {maximumFractionDigits: 0});

  document.getElementById('esc-stats').innerHTML = `
    <div class="stat-card primary"><h4>Capital invertido</h4><div class="value">${fmt(totalInv)}</div></div>
    <div class="stat-card danger"><h4>Pesimista</h4><div class="value">${fmt(pes[anios])}</div></div>
    <div class="stat-card warning"><h4>Realista</h4><div class="value">${fmt(real[anios])}</div></div>
    <div class="stat-card success"><h4>Optimista</h4><div class="value">${fmt(opt[anios])}</div></div>
  `;

  if (scenarioChart) scenarioChart.destroy();
  const labels = Array.from({length: anios + 1}, (_, i) => `Año ${i}`);
  scenarioChart = new Chart(document.getElementById('scenario-chart'), {
    type: 'line',
    data: { labels, datasets: [
      { label: 'Optimista', data: opt, borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.15)', fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2.5 },
      { label: 'Realista', data: real, borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.1)', fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2.5 },
      { label: 'Pesimista', data: pes, borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.15)', fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2.5 }
    ]},
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'top', labels: { color: '#f1f5f9' } } },
      scales: {
        x: { grid: { display: false } },
        y: { grid: { color: 'rgba(51,65,85,0.3)' }, ticks: { callback: v => '$' + v.toLocaleString('es') } }
      }
    }
  });

  document.getElementById('esc-result').classList.remove('hidden');
  document.getElementById('p-horizonte').value = anios;
};

// ==================== ANÁLISIS GEOPOLÍTICO ====================
const tickersEjemplo = {
  tech: "AAPL, MSFT, GOOGL, NVDA, META, AMZN, TSLA",
  energy: "XOM, CVX, COP, SLB, OXY, LNG",
  defense: "LMT, RTX, NOC, GD, BA",
  latam: "WALMEX.MX, FEMSAUBD.MX, GRUMAB.MX, ECOPETROL.CL, PETR4.SA",
  mixto: "AAPL, XOM, LMT, NVDA, JPM, WMT, SPY, WALMEX.MX"
};

window.cargarTickersEjemplo = function(k) {
  document.getElementById('geo-tickers').value = tickersEjemplo[k];
};

window.analizarGeopolitica = async function() {
  const input = document.getElementById('geo-tickers').value.trim();
  if (!input) { alert('Ingresa al menos un ticker.'); return; }
  const tickers = input.split(',').map(t => t.trim().toUpperCase()).filter(Boolean);
  const progressEl = document.getElementById('geo-progress');

  progressEl.innerHTML = `<span class="loader"></span>Obteniendo información de ${tickers.length} activos...`;

  // Fetch info de cada ticker
  const assets = [];
  for (let i = 0; i < tickers.length; i++) {
    progressEl.innerHTML = `<span class="loader"></span>Analizando ${tickers[i]} (${i+1}/${tickers.length})...`;
    try {
      const r = await fetch(`/api/asset-info?ticker=${encodeURIComponent(tickers[i])}`);
      if (r.ok) {
        const data = await r.json();
        assets.push({ ticker: tickers[i], ...data });
      } else {
        assets.push({ ticker: tickers[i], sector: null, country: null, error: true });
      }
    } catch {
      assets.push({ ticker: tickers[i], sector: null, country: null, error: true });
    }
  }
  progressEl.innerHTML = '';

  // Calcular exposición por riesgo
  const exposiciones = geopoliticalRisks.map(risk => {
    const impactos = assets.map(asset => {
      let score = 0;
      let reason = '';

      // Match directo por ticker en beneficiarios/vulnerables
      if (risk.beneficiaryTickers.includes(asset.ticker)) {
        score = 2.5;
        reason = 'Beneficiario directo';
      } else if (risk.vulnerableTickers.includes(asset.ticker)) {
        score = -2.5;
        reason = 'Vulnerable directo';
      } else if (asset.sector && risk.sectorImpacts[asset.sector]) {
        const imp = risk.sectorImpacts[asset.sector];
        score = imp.direction * imp.magnitude;
        reason = imp.reason;
      }

      // Ajuste por país (menor peso)
      if (asset.country && risk.countryImpacts) {
        const countryCode = countryToCode(asset.country);
        if (countryCode && risk.countryImpacts[countryCode]) {
          const cimp = risk.countryImpacts[countryCode];
          score += cimp.direction * cimp.magnitude * 0.5;
        }
      }

      return { ticker: asset.ticker, sector: asset.sector, country: asset.country, score, reason };
    });

    const total = impactos.reduce((s, i) => s + i.score, 0);
    const absoluto = impactos.reduce((s, i) => s + Math.abs(i.score), 0);
    return { risk, impactos, total, absoluto };
  });

  // Stats globales
  const totalAbsoluto = exposiciones.reduce((s, e) => s + e.absoluto, 0);
  const netoPositivo = exposiciones.reduce((s, e) => s + (e.total > 0 ? e.total : 0), 0);
  const netoNegativo = exposiciones.reduce((s, e) => s + (e.total < 0 ? e.total : 0), 0);
  const activosConSector = assets.filter(a => a.sector).length;
  const exposicionPromedio = activosConSector ? totalAbsoluto / activosConSector : 0;

  let nivelGlobal = 'Baja', nivelColor = 'badge-low', nivelValue = 0;
  if (exposicionPromedio > 3) { nivelGlobal = 'Alta'; nivelColor = 'badge-high'; nivelValue = 2; }
  else if (exposicionPromedio > 1.5) { nivelGlobal = 'Media'; nivelColor = 'badge-med'; nivelValue = 1; }

  document.getElementById('geo-stats').innerHTML = `
    <div class="stat-card primary"><h4>Activos analizados</h4><div class="value">${activosConSector}/${tickers.length}</div><div class="sub">${tickers.length - activosConSector ? `${tickers.length-activosConSector} sin datos` : 'Todos con datos'}</div></div>
    <div class="stat-card ${nivelValue === 2 ? 'danger' : nivelValue === 1 ? 'warning' : 'success'}"><h4>Exposición global</h4><div class="value"><span class="badge ${nivelColor}">${nivelGlobal}</span></div></div>
    <div class="stat-card success"><h4>Beneficios netos</h4><div class="value">+${netoPositivo.toFixed(1)}</div></div>
    <div class="stat-card danger"><h4>Vulnerabilidades</h4><div class="value">${netoNegativo.toFixed(1)}</div></div>
  `;

  // Auto-llenar el puntaje
  document.getElementById('p-geo').value = nivelValue;

  // Ordenar por exposición absoluta
  const ordenadas = [...exposiciones].sort((a, b) => b.absoluto - a.absoluto);
  document.getElementById('risk-cards').innerHTML = ordenadas.map(e => {
    const maxAbs = Math.max(1, exposiciones[0].absoluto);
    const widthPct = Math.min(100, (e.absoluto / 10) * 100);
    const impactColor = e.total > 0.5 ? '#10b981' : e.total < -0.5 ? '#ef4444' : '#94a3b8';
    const impactText = e.total > 0.5 ? `Neto +${e.total.toFixed(1)} (beneficio)` : e.total < -0.5 ? `Neto ${e.total.toFixed(1)} (riesgo)` : 'Neto neutro';
    const relevantAssets = e.impactos.filter(i => Math.abs(i.score) > 0.5)
      .sort((a,b) => Math.abs(b.score) - Math.abs(a.score))
      .slice(0, 5);

    return `
      <div class="risk-card">
        <div class="risk-card-header">
          <div class="risk-card-title">${e.risk.icon} ${e.risk.name}</div>
          <span class="badge ${e.risk.severity === 'alta' ? 'badge-high' : e.risk.severity === 'media' ? 'badge-med' : 'badge-low'}">Severidad ${e.risk.severity}</span>
        </div>
        <div class="risk-card-desc">${e.risk.description}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
          <span style="font-size:0.88em;color:${impactColor};font-weight:600;">${impactText}</span>
          <span style="font-size:0.82em;color:var(--text-muted);">Exposición: ${e.absoluto.toFixed(1)}</span>
        </div>
        <div class="exposure-bar">
          <div class="exposure-bar-fill" style="width:${widthPct}%;background:${impactColor};"></div>
        </div>
        ${relevantAssets.length ? `<div style="margin-top:10px;">
          ${relevantAssets.map(a => {
            const c = a.score > 0 ? '#10b981' : '#ef4444';
            const sign = a.score > 0 ? '+' : '';
            return `<span class="asset-tag" style="color:${c};border:1px solid ${c}33;" title="${a.reason}">${a.ticker} ${sign}${a.score.toFixed(1)}</span>`;
          }).join('')}
        </div>` : ''}
      </div>
    `;
  }).join('');

  // Heatmap
  renderHeatmap(assets, exposiciones);

  // Recomendaciones
  generarRecomendaciones(assets, exposiciones, netoPositivo, netoNegativo);

  document.getElementById('geo-result').classList.remove('hidden');
};

function countryToCode(country) {
  const map = {
    'United States': 'US', 'USA': 'US',
    'China': 'CN', 'Russia': 'RU', 'Ukraine': 'UA',
    'Germany': 'DE', 'Japan': 'JP', 'South Korea': 'KR',
    'Taiwan': 'TW', 'Mexico': 'MX', 'Brazil': 'BR',
    'India': 'IN', 'Vietnam': 'VN', 'Israel': 'IL',
    'Saudi Arabia': 'SA', 'Norway': 'NO', 'Chile': 'CL',
    'Colombia': 'CO', 'Argentina': 'AR', 'Turkey': 'TR',
    'Poland': 'PL', 'France': 'FR', 'United Kingdom': 'GB',
    'Switzerland': 'CH', 'Italy': 'IT', 'Spain': 'ES', 'Canada': 'CA',
  };
  return map[country] || null;
}

function renderHeatmap(assets, exposiciones) {
  const cont = document.getElementById('heatmap-container');
  const validAssets = assets.filter(a => a.sector || a.country || !a.error);
  if (validAssets.length === 0) { cont.innerHTML = '<p style="color:var(--text-muted);">No hay datos suficientes para el heatmap.</p>'; return; }

  const gridCols = `minmax(120px, 1fr) repeat(${exposiciones.length}, minmax(80px, 1fr))`;
  let html = `<div class="heatmap" style="grid-template-columns:${gridCols};">`;
  html += '<div class="heatmap-cell header">Activo</div>';
  exposiciones.forEach(e => {
    html += `<div class="heatmap-cell header" title="${e.risk.name}">${e.risk.icon}</div>`;
  });
  validAssets.forEach(asset => {
    html += `<div class="heatmap-cell label" title="${asset.name||''}">${asset.ticker}</div>`;
    exposiciones.forEach(e => {
      const imp = e.impactos.find(i => i.ticker === asset.ticker);
      const score = imp?.score || 0;
      let bg = 'rgba(51,65,85,0.3)', text = '-';
      if (score > 0.5) {
        const intensity = Math.min(1, Math.abs(score) / 3);
        bg = `rgba(16, 185, 129, ${0.2 + intensity * 0.6})`;
        text = `+${score.toFixed(1)}`;
      } else if (score < -0.5) {
        const intensity = Math.min(1, Math.abs(score) / 3);
        bg = `rgba(239, 68, 68, ${0.2 + intensity * 0.6})`;
        text = score.toFixed(1);
      }
      html += `<div class="heatmap-cell" style="background:${bg};" title="${imp?.reason||'Sin impacto significativo'}">${text}</div>`;
    });
  });
  html += '</div>';
  cont.innerHTML = html;
}

function generarRecomendaciones(assets, exposiciones, netoPositivo, netoNegativo) {
  const recs = [];
  const topRiesgo = [...exposiciones].filter(e => e.total < -1).sort((a,b) => a.total - b.total)[0];
  const topBeneficio = [...exposiciones].filter(e => e.total > 1).sort((a,b) => b.total - a.total)[0];
  const sinSector = assets.filter(a => !a.sector).length;

  if (topRiesgo) recs.push(`🛡️ <strong>Mayor vulnerabilidad:</strong> "${topRiesgo.risk.name}". Considera añadir activos de los sectores beneficiados (ej: ${topRiesgo.risk.beneficiaryTickers.slice(0,3).join(', ')}) para balancear.`);
  if (topBeneficio) recs.push(`✨ <strong>Mayor beneficio potencial:</strong> "${topBeneficio.risk.name}". Tu portafolio está bien posicionado para este escenario.`);
  if (netoNegativo < -5) recs.push(`⚠️ <strong>Exposición negativa alta:</strong> varios conflictos podrían perjudicar tu portafolio. Diversifica en sectores defensivos (consumo básico, utilities) o activos refugio (oro, bonos).`);
  if (Math.abs(netoPositivo) + Math.abs(netoNegativo) < 2) recs.push(`🎯 <strong>Portafolio resiliente:</strong> tu exposición neta es baja, lo que sugiere buen balance frente a múltiples escenarios.`);

  // Concentración sectorial
  const sectorCount = {};
  assets.forEach(a => { if (a.sector) sectorCount[a.sector] = (sectorCount[a.sector]||0)+1; });
  const maxSector = Object.entries(sectorCount).sort((a,b) => b[1]-a[1])[0];
  if (maxSector && maxSector[1] > assets.length * 0.5) {
    recs.push(`🎯 <strong>Concentración sectorial:</strong> más del 50% de tus activos está en ${sectorNamesES[maxSector[0]] || maxSector[0]}. Considera diversificar a otros sectores.`);
  }

  if (sinSector > 0) recs.push(`ℹ️ ${sinSector} ticker(s) no pudieron clasificarse. El análisis se basa en los demás.`);
  if (recs.length === 0) recs.push(`🎉 Tu portafolio se ve equilibrado frente a los principales riesgos geopolíticos.`);

  document.getElementById('geo-recomendaciones').innerHTML = recs.map(r => `<p style="margin:10px 0;">${r}</p>`).join('');
}

// ==================== PUNTAJE FINAL ====================
window.calcularPuntaje = function() {
  const perfil = document.getElementById('p-perfil').value;
  const vol = parseFloat(document.getElementById('p-vol').value) || 0;
  const activosN = parseInt(document.getElementById('p-activos').value) || 1;
  const horizonte = parseFloat(document.getElementById('p-horizonte').value) || 0;
  const patrimonio = parseFloat(document.getElementById('p-patrimonio').value) || 0;
  const emergencia = parseFloat(document.getElementById('p-emergencia').value) || 0;
  const geoExp = parseFloat(document.getElementById('p-geo').value) || 0;

  // 1. Compatibilidad perfil-volatilidad (25)
  const volMax = { conservador: 10, moderado: 20, agresivo: 40 };
  const volIdeal = volMax[perfil];
  let compat = vol <= volIdeal ? 25
    : vol <= volIdeal * 1.5 ? 25 - ((vol - volIdeal) / (volIdeal * 0.5)) * 12
    : Math.max(0, 13 - ((vol - volIdeal * 1.5) / volIdeal) * 8);

  // 2. Diversificación (20)
  let divS = activosN >= 8 ? 20 : activosN >= 5 ? 16 : activosN >= 3 ? 10 : 4;

  // 3. Horizonte (15)
  let horS = horizonte >= 10 ? 15 : horizonte >= 5 ? 11 : horizonte >= 2 ? 6 : 2;
  if (horizonte < 3 && vol > 15) horS = Math.max(0, horS - 4);

  // 4. Gestión riesgo personal (20)
  const emerS = emergencia * 10;
  let patS = patrimonio <= 20 ? 10 : patrimonio <= 40 ? 6 : patrimonio <= 60 ? 3 : 0;

  // 5. Geopolítico (20)
  const geoS = geoExp === 0 ? 20 : geoExp === 1 ? 12 : 5;

  const total = Math.round(compat + divS + horS + emerS + patS + geoS);
  let label, desc, color;
  if (total >= 80) { label = "Excelente"; color = "#10b981"; desc = "Inversión bien alineada con tu situación. Mantén disciplina y constancia."; }
  else if (total >= 60) { label = "Buena"; color = "#6ee7b7"; desc = "Inversión razonable con aspectos por mejorar. Revisa el desglose."; }
  else if (total >= 40) { label = "Regular"; color = "#f59e0b"; desc = "Varios riesgos a considerar. Reevalúa antes de comprometer más dinero."; }
  else { label = "Riesgosa"; color = "#ef4444"; desc = "Esta inversión no parece adecuada para ti. Considera cambiar de estrategia."; }

  document.getElementById('score-num').textContent = total;
  document.getElementById('score-num').style.color = color;
  document.getElementById('score-label').textContent = label;
  document.getElementById('score-label').style.color = color;
  document.getElementById('score-desc').textContent = desc;

  // Animar gauge
  const circumference = 534; // 2*pi*85
  const offset = circumference - (total / 100) * circumference;
  const fill = document.getElementById('gauge-fill');
  fill.setAttribute('stroke', color);
  setTimeout(() => { fill.setAttribute('stroke-dashoffset', offset); }, 100);

  document.getElementById('score-breakdown').innerHTML = `
    <div class="metric"><span class="metric-label">Compatibilidad perfil ↔ volatilidad</span><span class="metric-value">${compat.toFixed(0)} / 25</span></div>
    <div class="metric"><span class="metric-label">Diversificación</span><span class="metric-value">${divS} / 20</span></div>
    <div class="metric"><span class="metric-label">Horizonte temporal</span><span class="metric-value">${horS} / 15</span></div>
    <div class="metric"><span class="metric-label">Fondo de emergencia</span><span class="metric-value">${emerS.toFixed(0)} / 10</span></div>
    <div class="metric"><span class="metric-label">% patrimonio invertido</span><span class="metric-value">${patS} / 10</span></div>
    <div class="metric"><span class="metric-label">Riesgo geopolítico</span><span class="metric-value">${geoS} / 20</span></div>
    <div class="metric" style="margin-top:10px;font-size:1.1em;"><span class="metric-label"><strong>TOTAL</strong></span><span class="metric-value"><strong>${total} / 100</strong></span></div>
    <p style="margin-top:14px;color:var(--text-muted);font-size:0.9em;">
      💡 ${total < 60 ? 'Mejora tu puntaje: construye fondo de emergencia, diversifica más, alarga horizonte, reduce % expuesto, o reduce exposición geopolítica.' : 'Mantén la disciplina y revisa este puntaje cada 6 meses.'}
    </p>
  `;
  document.getElementById('puntaje-result').classList.remove('hidden');
};

// Enter key para búsqueda
document.getElementById('search-input')?.addEventListener('keypress', e => {
  if (e.key === 'Enter') window.buscarEnVivo();
});
document.getElementById('geo-tickers')?.addEventListener('keypress', e => {
  if (e.key === 'Enter') window.analizarGeopolitica();
});
