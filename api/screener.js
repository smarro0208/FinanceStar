// Serverless batch screener: obtiene datos de múltiples tickers en paralelo
// y calcula métricas (momentum, volatilidad, rango de 52 semanas) para cada uno.
// Endpoint: /api/screener?symbols=AAPL,MSFT,GOOGL,...

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  // Cache 3 minutos en CDN — evita pegarle a Yahoo en cada request y protege el quota del free tier
  res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=300');

  const { symbols } = req.query;
  if (!symbols) return res.status(400).json({ error: 'Falta parámetro symbols (CSV)' });

  const tickers = String(symbols).split(',').map(s => s.trim()).filter(Boolean).slice(0, 80);
  if (tickers.length === 0) return res.status(400).json({ error: 'No se enviaron tickers válidos' });

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json',
  };

  async function fetchOne(ticker) {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=1y`;
      const r = await fetch(url, { headers });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      const result = data.chart?.result?.[0];
      if (!result) throw new Error('Sin datos');

      const meta = result.meta;
      const timestamps = result.timestamp || [];
      const closes = (result.indicators?.quote?.[0]?.close || []).map((c, i) => ({ t: timestamps[i], c }))
        .filter(x => x.c !== null && x.c !== undefined);

      if (closes.length < 30) throw new Error('Historial muy corto');

      // === Cálculo de retornos por ventana ===
      const last = closes[closes.length - 1].c;
      const pctChange = (fromIdx) => {
        if (fromIdx < 0 || fromIdx >= closes.length) return null;
        return ((last - closes[fromIdx].c) / closes[fromIdx].c) * 100;
      };

      // Aproximaciones: 5 = 1 semana, 21 = 1 mes, 63 = 3 meses, 252 = 1 año (días hábiles)
      const n = closes.length;
      const chg1D = n >= 2 ? pctChange(n - 2) : null;
      const chg1W = n >= 6 ? pctChange(n - 6) : null;
      const chg1M = n >= 22 ? pctChange(n - 22) : null;
      const chg3M = n >= 64 ? pctChange(n - 64) : null;
      const chg1Y = n >= 252 ? pctChange(0) : pctChange(0);

      // === Volatilidad anualizada (std dev de retornos diarios) ===
      const dailyReturns = [];
      for (let i = 1; i < closes.length; i++) {
        dailyReturns.push((closes[i].c - closes[i - 1].c) / closes[i - 1].c);
      }
      const mean = dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length;
      const variance = dailyReturns.reduce((a, b) => a + (b - mean) ** 2, 0) / dailyReturns.length;
      const volatility = Math.sqrt(variance) * Math.sqrt(252) * 100; // anualizada %

      // === Rango 52 semanas ===
      const high52 = meta.fiftyTwoWeekHigh ?? Math.max(...closes.map(x => x.c));
      const low52  = meta.fiftyTwoWeekLow  ?? Math.min(...closes.map(x => x.c));
      const rangePosition = ((last - low52) / (high52 - low52)) * 100; // 0 = mínimo, 100 = máximo

      // === Momentum 200-day MA ===
      const window200 = closes.slice(-Math.min(200, closes.length)).map(x => x.c);
      const ma200 = window200.reduce((a, b) => a + b, 0) / window200.length;
      const aboveMA200 = ((last - ma200) / ma200) * 100;

      // === Sparkline compacta (últimos 60 días) ===
      const spark = closes.slice(-60).map(x => Number(x.c.toFixed(2)));

      return {
        symbol: meta.symbol,
        name: meta.longName || meta.shortName || meta.symbol,
        price: last,
        currency: meta.currency || 'USD',
        chg1D, chg1W, chg1M, chg3M, chg1Y,
        volatility: Number(volatility.toFixed(2)),
        high52: Number(high52.toFixed(2)),
        low52:  Number(low52.toFixed(2)),
        rangePosition: Number(rangePosition.toFixed(1)),
        ma200: Number(ma200.toFixed(2)),
        aboveMA200: Number(aboveMA200.toFixed(2)),
        spark,
        ok: true,
      };
    } catch (err) {
      return { symbol: ticker, ok: false, error: err.message };
    }
  }

  try {
    // Fetch en paralelo con allSettled para que un fallo no tumbe todo
    const results = await Promise.all(tickers.map(fetchOne));
    return res.status(200).json({
      count: results.length,
      okCount: results.filter(r => r.ok).length,
      timestamp: Date.now(),
      data: results,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error en screener' });
  }
}
