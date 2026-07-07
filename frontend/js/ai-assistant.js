/* ═══════════════════════════════════════════════════════════════
   DVD Rental Analytics — AI Assistant v3.0
   + Persistent changes via localStorage
   + Reset button in navbar
   ═══════════════════════════════════════════════════════════════ */

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const AI_CONFIG = {
  groq: {
    apiKey: 'masukkin api nya',
    baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
    model: 'llama-3.3-70b-versatile',
  },
  ollama: {
    baseUrl: 'http://localhost:11434/api/chat',
    model: 'qwen2.5:7b',
  },
  backendUrl: 'http://localhost:8000',
};

// ─── PERSISTENCE ──────────────────────────────────────────────────────────────
// Storage key per page: "dvd_ai_profitability", "dvd_ai_store", etc.
function storageKey() { return `dvd_ai_${getCurrentPage()}`; }

function loadPersistedState() {
  try { return JSON.parse(localStorage.getItem(storageKey())) || {}; }
  catch { return {}; }
}

function savePersistedState(data) {
  try {
    const current = loadPersistedState();
    localStorage.setItem(storageKey(), JSON.stringify({ ...current, ...data }));
  } catch(e) { console.warn('localStorage save failed:', e); }
}

function clearPersistedState() {
  localStorage.removeItem(storageKey());
}

// ─── CHART REGISTRY ───────────────────────────────────────────────────────────
const CHART_REGISTRY = {
  profitability: {
    'revenue by category':      { id: 'chartRevCat',      defaultType: 'bar' },
    'revenue kategori':         { id: 'chartRevCat',      defaultType: 'bar' },
    'rental demand vs revenue': { id: 'chartRentalRev',   defaultType: 'scatter' },
    'rental vs revenue':        { id: 'chartRentalRev',   defaultType: 'scatter' },
    'revenue trend':            { id: 'chartTrend',       defaultType: 'line' },
    'tren revenue':             { id: 'chartTrend',       defaultType: 'line' },
    'price vs demand':          { id: 'chartPriceDemand', defaultType: 'scatter' },
    'harga vs demand':          { id: 'chartPriceDemand', defaultType: 'scatter' },
  },
  engagement: {
    'rentals by day':       { id: 'chartRentalDay',      defaultType: 'bar' },
    'rental per hari':      { id: 'chartRentalDay',      defaultType: 'bar' },
    'rentals by hour':      { id: 'chartRentalHour',     defaultType: 'bar' },
    'rental per jam':       { id: 'chartRentalHour',     defaultType: 'bar' },
    'revenue by hour':      { id: 'chartRevHour',        defaultType: 'bar' },
    'revenue per jam':      { id: 'chartRevHour',        defaultType: 'bar' },
    'dual axis':            { id: 'chartDualAxis',       defaultType: 'bar' },
    'weekday weekend':      { id: 'chartWeekdayWeekend', defaultType: 'bar' },
    'weekday vs weekend':   { id: 'chartWeekdayWeekend', defaultType: 'bar' },
  },
  store: {
    'revenue by store':            { id: 'chartRevStore',  defaultType: 'bar' },
    'revenue per store':           { id: 'chartRevStore',  defaultType: 'bar' },
    'rentals customers by store':  { id: 'chartRentalCust',defaultType: 'bar' },
    'transaction funnel':          { id: 'chartFunnel',    defaultType: 'bar' },
    'funnel':                      { id: 'chartFunnel',    defaultType: 'bar' },
    'revenue vs active customers': { id: 'chartRevCust',   defaultType: 'scatter' },
  },
  customer: {
    'segment distribution':  { id: 'chartSegDist',      defaultType: 'pie' },
    'distribusi segmen':     { id: 'chartSegDist',      defaultType: 'pie' },
    'avg monetary':          { id: 'chartSegMonetary',  defaultType: 'bar' },
    'monetary segmen':       { id: 'chartSegMonetary',  defaultType: 'bar' },
    'genre distribution':    { id: 'chartGenre',        defaultType: 'bar' },
    'distribusi genre':      { id: 'chartGenre',        defaultType: 'bar' },
    'top 10 customers':      { id: 'chartTopCustomers', defaultType: 'bar' },
    'top customer':          { id: 'chartTopCustomers', defaultType: 'bar' },
    'customers by store':    { id: 'chartStoreCust',    defaultType: 'bar' },
    'avg revenue by store':  { id: 'chartStoreRev',     defaultType: 'bar' },
  },
};

const PAGES = {
  home:          { url: '/static/index.html',         label: 'Home' },
  profitability: { url: '/static/profitability.html', label: 'Profitability' },
  engagement:    { url: '/static/engagement.html',    label: 'Engagement & Timing' },
  store:         { url: '/static/store.html',         label: 'Store Performance' },
  customer:      { url: '/static/customer.html',      label: 'Customer Segmentation' },
};

function getCurrentPage() {
  const p = window.location.pathname;
  if (p.includes('profitability')) return 'profitability';
  if (p.includes('engagement'))   return 'engagement';
  if (p.includes('store'))        return 'store';
  if (p.includes('customer'))     return 'customer';
  return 'home';
}

// ─── SYSTEM PROMPT ────────────────────────────────────────────────────────────
function buildSystemPrompt() {
  const page   = getCurrentPage();
  const charts = Object.keys(CHART_REGISTRY[page] || {}).join(', ') || 'none';
  return `You are a sharp data analyst AI inside the DVD Rental Analytics Dashboard.

CURRENT PAGE: ${PAGES[page]?.label || 'Home'}
CHARTS HERE: ${charts}

RULES:
- Be concise. No greetings or filler. Just answers.
- Calculate precisely when numbers are involved. Show formula briefly.
- Always give a business interpretation alongside numbers.
- Match user language (Indonesian/English).

ACTIONS — output as raw JSON on its own line (no code block):

Navigate:      {"action":"navigate","page":"store"}
Change chart:  {"action":"change_chart","chart":"revenue by category","type":"pie"}
Reset chart:   {"action":"reset_chart","chart":"revenue by category"}
Highlight KPI: {"action":"highlight_kpi","id":"kpi-revenue","message":"Tertinggi bulan ini"}
Fetch data:    {"action":"fetch_data","endpoint":"/api/profitability/kpi"}
Change layout: {"action":"change_layout","columns":1}
Add insight:   {"action":"add_insight","title":"Judul","text":"Isi insight..."}

Pages: home, profitability, engagement, store, customer
Chart types: bar, line, pie, doughnut, radar, polarArea
Layout columns: 1, 2, 3

Keep responses under 4 sentences unless asked for more detail.`;
}

// ─── STATE ────────────────────────────────────────────────────────────────────
const state = { mode: 'groq', isOpen: false, isLoading: false, messages: [] };

// ─── CHART MANIPULATION ───────────────────────────────────────────────────────
function findChart(name) {
  const reg  = CHART_REGISTRY[getCurrentPage()] || {};
  const key  = name.toLowerCase().trim();
  if (reg[key]) return reg[key];
  for (const [k, v] of Object.entries(reg)) {
    if (key.includes(k) || k.includes(key)) return v;
  }
  const words = key.split(' ').filter(w => w.length > 3);
  for (const [k, v] of Object.entries(reg)) {
    if (words.some(w => k.includes(w))) return v;
  }
  return null;
}

function applyChartType(canvasId, newType) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return false;
  const inst = Chart.getChart(canvas);
  if (!inst)  return false;

  // Save original before first change
  if (!canvas._origType) {
    canvas._origType = inst.config.type;
    canvas._origData = JSON.parse(JSON.stringify(inst.data));
  }

  inst.config.type = newType;
  const palette = ['#f59e0b','#14b8a6','#3b82f6','#a855f7','#f43f5e','#22c55e','#fb923c','#e879f9'];
  inst.data.datasets.forEach(ds => {
    if (['pie','doughnut','polarArea'].includes(newType)) {
      if (!Array.isArray(ds.backgroundColor))
        ds.backgroundColor = (ds.data || []).map((_, i) => palette[i % palette.length]);
    }
    if (newType === 'line') { ds.fill = false; ds.tension = 0.4; }
    if (newType === 'radar') {
      ds.backgroundColor = 'rgba(245,158,11,0.15)';
      ds.borderColor = '#f59e0b';
    }
  });
  inst.update('active');
  return true;
}

function changeChartType(chartName, newType) {
  const entry = findChart(chartName);
  if (!entry) return `Chart "${chartName}" tidak ditemukan di halaman ini.`;

  const ok = applyChartType(entry.id, newType);
  if (!ok) return `Chart belum siap, coba lagi sebentar.`;

  // Persist: save chart type changes as object { canvasId: newType }
  const persisted = loadPersistedState();
  const charts = persisted.charts || {};
  charts[entry.id] = newType;
  savePersistedState({ charts });

  return `✅ **${chartName}** → **${newType}**. Perubahan disimpan permanen.`;
}

function resetChart(chartName) {
  const entry  = findChart(chartName);
  if (!entry) return `Chart "${chartName}" tidak ditemukan.`;
  const canvas = document.getElementById(entry.id);
  if (!canvas) return `Canvas tidak ditemukan.`;
  const inst   = Chart.getChart(canvas);
  if (!inst)   return `Chart belum siap.`;

  const defaultType = entry.defaultType;
  applyChartType(entry.id, defaultType);
  canvas._origType = null;
  canvas._origData = null;

  // Remove from persisted charts
  const persisted = loadPersistedState();
  const charts = persisted.charts || {};
  delete charts[entry.id];
  savePersistedState({ charts });

  return `✅ **${chartName}** dikembalikan ke tipe semula (${defaultType}).`;
}

function highlightKPI(id, message) {
  const el = document.getElementById(id);
  if (!el) return;

  // Apply persistent highlight style
  el.style.transition = 'all 0.3s';
  el.style.color      = '#f59e0b';
  el.style.transform  = 'scale(1.12)';
  el.style.textShadow = '0 0 18px rgba(245,158,11,0.6)';
  setTimeout(() => { el.style.transform = 'scale(1)'; }, 2200);

  // Show tooltip (temporary, not persisted)
  if (message) {
    const tip = document.createElement('div');
    tip.textContent = message;
    tip.style.cssText = 'position:fixed;background:#f59e0b;color:#0d0f14;padding:5px 11px;border-radius:7px;font-size:11px;font-weight:600;z-index:9999;pointer-events:none;box-shadow:0 4px 12px rgba(245,158,11,.4);font-family:DM Sans,sans-serif;';
    document.body.appendChild(tip);
    const r = el.getBoundingClientRect();
    tip.style.left = r.left + 'px';
    tip.style.top  = (r.top - 38) + 'px';
    setTimeout(() => tip.remove(), 3000);
  }

  // Persist: save highlighted KPI ids
  const persisted = loadPersistedState();
  const kpis = persisted.kpis || {};
  kpis[id] = { color: '#f59e0b', message };
  savePersistedState({ kpis });
}

function applyKPIHighlight(id, color) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.color = color;
  el.style.textShadow = `0 0 12px ${color}55`;
}

function changeLayout(cols) {
  document.querySelectorAll('.chart-grid').forEach(g => {
    g.className = g.className.replace(/chart-grid-\d/g, '').trim();
    g.classList.add('chart-grid-' + cols);
  });
  // Persist layout
  savePersistedState({ layout: cols });
  return `✅ Layout → **${cols} kolom**. Perubahan disimpan permanen.`;
}

function addInsight(title, text) {
  // Check if already rendered (avoid duplicate on restore)
  const existingId = `insight-${btoa(title+text).slice(0,12)}`;
  if (document.getElementById(existingId)) return;

  let grid = document.querySelector('.ai-insight-grid');
  if (!grid) {
    grid = document.createElement('div');
    grid.className = 'ai-insight-grid';
    (document.querySelector('.page-wrapper') || document.querySelector('.page') || document.body).appendChild(grid);
  }
  const card = document.createElement('div');
  card.id = existingId;
  card.className = 'ai-insight-card';
  card.innerHTML = `
    <div class="ai-insight-header">
      <span>🤖 ${title}</span>
      <button onclick="removeInsight('${existingId}','${btoa(title+text).slice(0,12)}')" title="Hapus">✕</button>
    </div>
    <p>${text}</p>
    <small>${new Date().toLocaleTimeString()}</small>`;
  grid.appendChild(card);
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  // Persist insights as array
  const persisted = loadPersistedState();
  const insights  = persisted.insights || [];
  if (!insights.find(i => i.key === btoa(title+text).slice(0,12))) {
    insights.push({ key: btoa(title+text).slice(0,12), title, text, time: new Date().toLocaleTimeString() });
    savePersistedState({ insights });
  }
}

function removeInsight(cardId, key) {
  document.getElementById(cardId)?.remove();
  const persisted = loadPersistedState();
  const insights  = (persisted.insights || []).filter(i => i.key !== key);
  savePersistedState({ insights });
}

// ─── RESTORE ALL PERSISTED CHANGES ───────────────────────────────────────────
// Called after charts finish loading (with retry for chart instances)
function restorePersistedChanges() {
  const persisted = loadPersistedState();
  if (!Object.keys(persisted).length) return;

  // Restore layout immediately (no chart dependency)
  if (persisted.layout) {
    document.querySelectorAll('.chart-grid').forEach(g => {
      g.className = g.className.replace(/chart-grid-\d/g, '').trim();
      g.classList.add('chart-grid-' + persisted.layout);
    });
  }

  // Restore KPI highlights immediately
  if (persisted.kpis) {
    Object.entries(persisted.kpis).forEach(([id, { color }]) => applyKPIHighlight(id, color));
  }

  // Restore insights immediately
  if (persisted.insights?.length) {
    persisted.insights.forEach(({ title, text }) => addInsight(title, text));
  }

  // Restore chart types — retry until Chart.js instances are ready
  if (persisted.charts && Object.keys(persisted.charts).length) {
    let attempts = 0;
    const tryRestore = () => {
      attempts++;
      let allDone = true;
      Object.entries(persisted.charts).forEach(([canvasId, chartType]) => {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const inst = Chart.getChart(canvas);
        if (!inst) { allDone = false; return; }
        if (inst.config.type !== chartType) applyChartType(canvasId, chartType);
      });
      if (!allDone && attempts < 20) setTimeout(tryRestore, 500);
    };
    setTimeout(tryRestore, 800);
  }
}

// ─── RESET ALL ────────────────────────────────────────────────────────────────
function resetDashboard() {
  if (!confirm('Reset semua perubahan AI di halaman ini ke default?')) return;
  clearPersistedState();
  location.reload();
}

// ─── API CALLS ────────────────────────────────────────────────────────────────
async function callGroq(messages) {
  const res = await fetch(AI_CONFIG.groq.baseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${AI_CONFIG.groq.apiKey}` },
    body: JSON.stringify({
      model: AI_CONFIG.groq.model,
      messages: [{ role: 'system', content: buildSystemPrompt() }, ...messages],
      max_tokens: 600, temperature: 0.35,
    }),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error(`Non-JSON response: ${text.slice(0, 100)}`); }
  if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
  const content = data.choices[0].message.content;
  console.log('[Groq Response]', content);
  return content;
}

async function callOllama(messages) {
  const res = await fetch(AI_CONFIG.ollama.baseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: AI_CONFIG.ollama.model,
      messages: [{ role: 'system', content: buildSystemPrompt() }, ...messages],
      stream: false,
    }),
  });
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
  return (await res.json()).message.content;
}

async function callAI(messages) {
  return state.mode === 'groq' ? await callGroq(messages) : await callOllama(messages);
}

async function fetchAndAnalyze(endpoint, userCtx) {
  const r = await fetch(`${AI_CONFIG.backendUrl}${endpoint}`);
  if (!r.ok) throw new Error(`API ${r.status}`);
  const data    = await r.json();
  const summary = JSON.stringify(data).slice(0, 1200);
  return await callAI([
    ...state.messages.slice(-4).map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: `Data dari ${endpoint}: ${summary}\nUser bertanya: "${userCtx}"\nBerikan analisis bisnis ringkas (max 3 kalimat), sertakan angka spesifik. Jangan gunakan JSON action.` },
  ]);
}

// ─── EXECUTE ACTIONS ──────────────────────────────────────────────────────────
async function executeActions(raw, userText) {
  const matches = raw.match(/\{[^{}]*"action"\s*:\s*"[^"]*"[^{}]*\}/g) || [];
  let clean     = raw.replace(/\{[^{}]*"action"\s*:\s*"[^"]*"[^{}]*\}/g, '').replace(/\n{3,}/g, '\n\n').trim();
  const extras  = [];

  for (const m of matches) {
    let a; try { a = JSON.parse(m); } catch { continue; }
    switch (a.action) {
      case 'navigate':
        if (PAGES[a.page]) { setTimeout(() => { window.location.href = PAGES[a.page].url; }, 1200); extras.push(`🧭 Membuka **${PAGES[a.page].label}**...`); }
        break;
      case 'change_chart':  { const r = changeChartType(a.chart, a.type); if (r) extras.push(r); break; }
      case 'reset_chart':   { const r = resetChart(a.chart);              if (r) extras.push(r); break; }
      case 'highlight_kpi':   highlightKPI(a.id, a.message || '');          break;
      case 'change_layout': { const r = changeLayout(a.columns);          if (r) extras.push(r); break; }
      case 'add_insight':     addInsight(a.title, a.text); extras.push('💡 Insight ditambahkan ke halaman (permanen).'); break;
      case 'fetch_data':
        try   { extras.push(await fetchAndAnalyze(a.endpoint, userText)); }
        catch (e) { extras.push(`⚠️ Gagal ambil data: ${e.message}`); }
        break;
    }
  }
  return [clean, ...extras].filter(Boolean).join('\n\n').trim();
}

// ─── CHAT ─────────────────────────────────────────────────────────────────────
async function sendMessage(text) {
  if (!text.trim() || state.isLoading) return;
  state.messages.push({ role: 'user', content: text });
  renderMessages(); setLoading(true);

  try {
    const raw   = await callAI(state.messages.map(m => ({ role: m.role, content: m.content })));
    const final = await executeActions(raw, text);
    state.messages.push({ role: 'assistant', content: final });
  } catch (e) {
    let msg = `⚠️ ${e.message}`;
    if (e.message.includes('401') || e.message.includes('403'))
      msg = '🔑 API key tidak valid. Buka `frontend/js/ai-assistant.js` dan ganti `YOUR_GROQ_API_KEY_HERE`.';
    else if (state.mode === 'ollama')
      msg = '🦙 Ollama tidak merespons. Pastikan sudah jalankan `ollama serve` di terminal.';
    state.messages.push({ role: 'assistant', content: msg });
  }
  setLoading(false); renderMessages();
}

// ─── RENDER ───────────────────────────────────────────────────────────────────
function fmt(t) {
  return t.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')
          .replace(/\*(.*?)\*/g,'<em>$1</em>')
          .replace(/`(.*?)`/g,'<code>$1</code>')
          .replace(/\n/g,'<br>');
}

function renderMessages() {
  const el = document.getElementById('ai-messages');
  if (!el) return;
  if (!state.messages.length) {
    const page  = getCurrentPage();
    const ckeys = Object.keys(CHART_REGISTRY[page] || {});
    const s1    = ckeys[0] ? `Ubah "${ckeys[0]}" jadi pie chart` : 'Ubah chart menjadi pie';
    const sug   = [
      { i:'📊', t:'Analisis data halaman ini' },
      { i:'🔄', t: s1 },
      { i:'💡', t:'Insight bisnis teratas' },
      { i:'🏠', t:'Ke halaman Home' },
    ];
    el.innerHTML = `<div class="ai-welcome">
      <div style="font-size:30px;margin-bottom:8px">🤖</div>
      <p style="color:#94a3b8;font-size:12.5px;margin-bottom:12px">Tanya data, ubah chart, atau minta navigasi.<br>Perubahan disimpan permanen.</p>
      <div class="ai-suggestions">${sug.map(s=>`<button class="ai-suggestion" onclick="sendMessage('${s.t}')">${s.i} ${s.t}</button>`).join('')}</div>
    </div>`;
    return;
  }
  el.innerHTML = state.messages.map(m=>`
    <div class="ai-msg ai-msg-${m.role}">
      ${m.role==='assistant'?'<span class="ai-avatar">🤖</span>':''}
      <div class="ai-bubble">${fmt(m.content)}</div>
      ${m.role==='user'?'<span class="ai-avatar">👤</span>':''}
    </div>`).join('');
  el.scrollTop = el.scrollHeight;
}

function setLoading(on) {
  state.isLoading = on;
  const btn    = document.getElementById('ai-send-btn');
  const input  = document.getElementById('ai-input');
  const typing = document.getElementById('ai-typing');
  if (btn)    btn.disabled   = on;
  if (input)  input.disabled = on;
  if (typing) typing.style.display = on ? 'flex' : 'none';
}

function updateModeUI() {
  const badge  = document.getElementById('ai-mode-badge');
  const toggle = document.getElementById('ai-mode-toggle');
  if (!badge || !toggle) return;
  if (state.mode === 'groq') {
    badge.textContent = '⚡ Groq'; badge.className = 'ai-mode-badge groq'; toggle.textContent = 'Offline →';
  } else {
    badge.textContent = '🦙 Ollama'; badge.className = 'ai-mode-badge ollama'; toggle.textContent = 'Online →';
  }
}

function toggleMode() {
  state.mode = state.mode === 'groq' ? 'ollama' : 'groq';
  updateModeUI();
  state.messages.push({ role:'assistant', content:`Mode → **${state.mode==='groq'?'⚡ Groq (Online)':'🦙 Ollama (Offline)'}**.` });
  renderMessages();
}

function togglePanel() {
  state.isOpen = !state.isOpen;
  document.getElementById('ai-panel')?.classList.toggle('open', state.isOpen);
  document.getElementById('ai-fab')?.classList.toggle('active', state.isOpen);
  if (state.isOpen) { renderMessages(); setTimeout(()=>document.getElementById('ai-input')?.focus(), 250); }
}

function clearChat() { state.messages = []; renderMessages(); }

function handleKey(e) { if (e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); handleSend(); } }
function handleSend() {
  const inp = document.getElementById('ai-input');
  if (!inp) return;
  const t = inp.value.trim(); if (!t) return;
  inp.value=''; inp.style.height='auto'; sendMessage(t);
}
function autoGrow(el) { el.style.height='auto'; el.style.height=Math.min(el.scrollHeight,110)+'px'; }

// ─── BUILD UI ─────────────────────────────────────────────────────────────────
function buildUI() {
  const css = document.createElement('style');
  css.textContent = `
    #ai-fab{position:fixed;bottom:24px;right:24px;z-index:1000;width:50px;height:50px;border-radius:50%;background:#f59e0b;border:none;cursor:pointer;font-size:22px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 20px rgba(245,158,11,.45);transition:all .25s cubic-bezier(.34,1.56,.64,1);}
    #ai-fab:hover{transform:scale(1.08);}
    #ai-fab.active{background:#21263a;box-shadow:0 4px 16px rgba(0,0,0,.5);}
    #ai-fab::after{content:'🤖';}
    #ai-fab.active::after{content:'✕';font-size:17px;}
    #ai-panel{position:fixed;bottom:86px;right:24px;z-index:999;width:370px;height:540px;background:#141720;border:1px solid #2a2f45;border-radius:16px;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.65);transform:scale(.88) translateY(16px);opacity:0;pointer-events:none;transition:all .28s cubic-bezier(.34,1.56,.64,1);transform-origin:bottom right;overflow:hidden;}
    #ai-panel.open{transform:scale(1) translateY(0);opacity:1;pointer-events:all;}
    .ai-head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #2a2f45;background:#1a1d27;flex-shrink:0;}
    .ai-head-title{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:#f1f5f9;flex:1;}
    .ai-mode-badge{font-family:'DM Mono',monospace;font-size:10px;padding:2px 8px;border-radius:99px;}
    .ai-mode-badge.groq{background:rgba(245,158,11,.15);color:#f59e0b;border:1px solid rgba(245,158,11,.25);}
    .ai-mode-badge.ollama{background:rgba(20,184,166,.15);color:#14b8a6;border:1px solid rgba(20,184,166,.25);}
    .ai-head-btn{background:transparent;border:1px solid #2a2f45;color:#94a3b8;width:26px;height:26px;border-radius:6px;cursor:pointer;font-size:12px;display:flex;align-items:center;justify-content:center;transition:all .15s;}
    .ai-head-btn:hover{background:#21263a;color:#f1f5f9;}
    .ai-modebar{display:flex;align-items:center;justify-content:space-between;padding:6px 14px;background:rgba(13,15,20,.5);border-bottom:1px solid #2a2f45;flex-shrink:0;}
    .ai-modebar-label{font-size:10px;color:#475569;font-family:'DM Mono',monospace;}
    #ai-mode-toggle{background:transparent;border:1px solid #2a2f45;color:#94a3b8;font-size:10px;padding:2px 9px;border-radius:5px;cursor:pointer;font-family:'DM Mono',monospace;transition:all .15s;}
    #ai-mode-toggle:hover{background:#21263a;color:#f1f5f9;}
    #ai-messages{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth;}
    #ai-messages::-webkit-scrollbar{width:3px;}
    #ai-messages::-webkit-scrollbar-thumb{background:#353c58;border-radius:99px;}
    .ai-welcome{text-align:center;padding:16px 8px;color:#94a3b8;font-size:13px;}
    .ai-suggestions{display:flex;flex-direction:column;gap:5px;margin-top:12px;}
    .ai-suggestion{background:#1a1d27;border:1px solid #2a2f45;color:#94a3b8;font-size:12px;padding:7px 12px;border-radius:7px;cursor:pointer;text-align:left;transition:all .15s;font-family:'DM Sans',sans-serif;}
    .ai-suggestion:hover{background:#21263a;color:#f1f5f9;border-color:#353c58;}
    .ai-msg{display:flex;align-items:flex-end;gap:7px;}
    .ai-msg.ai-msg-user{flex-direction:row-reverse;}
    .ai-avatar{font-size:16px;flex-shrink:0;}
    .ai-bubble{max-width:82%;padding:9px 13px;border-radius:13px;font-size:12.5px;line-height:1.65;}
    .ai-msg-assistant .ai-bubble{background:#1a1d27;border:1px solid #2a2f45;color:#f1f5f9;border-bottom-left-radius:3px;}
    .ai-msg-user .ai-bubble{background:rgba(245,158,11,.13);border:1px solid rgba(245,158,11,.22);color:#f1f5f9;border-bottom-right-radius:3px;}
    .ai-bubble code{background:rgba(255,255,255,.08);padding:1px 4px;border-radius:4px;font-family:'DM Mono',monospace;font-size:11px;}
    .ai-bubble strong{color:#f59e0b;}
    #ai-typing{display:none;align-items:center;gap:8px;padding:4px 14px 8px;flex-shrink:0;}
    .ai-dots{display:flex;gap:3px;}
    .ai-dots span{width:5px;height:5px;background:#475569;border-radius:50%;animation:aiDot 1.1s infinite;}
    .ai-dots span:nth-child(2){animation-delay:.18s;}
    .ai-dots span:nth-child(3){animation-delay:.36s;}
    @keyframes aiDot{0%,80%,100%{transform:translateY(0);opacity:.4}40%{transform:translateY(-4px);opacity:1}}
    .ai-typing-txt{font-size:10px;color:#475569;font-family:'DM Mono',monospace;}
    .ai-inputrow{display:flex;gap:7px;padding:10px 13px;border-top:1px solid #2a2f45;background:#1a1d27;flex-shrink:0;}
    #ai-input{flex:1;background:#0d0f14;border:1px solid #2a2f45;color:#f1f5f9;padding:8px 12px;border-radius:9px;font-size:12.5px;font-family:'DM Sans',sans-serif;outline:none;resize:none;transition:border-color .18s;line-height:1.5;max-height:100px;}
    #ai-input:focus{border-color:#f59e0b;}
    #ai-input::placeholder{color:#475569;}
    #ai-input:disabled{opacity:.45;}
    #ai-send-btn{background:#f59e0b;border:none;color:#0d0f14;width:36px;height:36px;border-radius:9px;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;align-self:flex-end;flex-shrink:0;transition:all .18s;}
    #ai-send-btn:hover{opacity:.85;transform:scale(1.05);}
    #ai-send-btn:disabled{opacity:.3;cursor:not-allowed;transform:none;}
    /* Nav buttons */
    .ai-nav-btn{display:flex;align-items:center;gap:6px;padding:5px 12px;border-radius:6px;background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.2);color:#f59e0b;font-size:12px;font-weight:500;cursor:pointer;transition:all .18s;font-family:'DM Sans',sans-serif;white-space:nowrap;}
    .ai-nav-btn:hover{background:rgba(245,158,11,.18);}
    .ai-nav-dot{width:5px;height:5px;border-radius:50%;background:#f59e0b;animation:aiNavP 2s infinite;}
    @keyframes aiNavP{0%,100%{opacity:1}50%{opacity:.4}}
    .ai-reset-btn{display:flex;align-items:center;gap:5px;padding:5px 11px;border-radius:6px;background:rgba(244,63,94,.08);border:1px solid rgba(244,63,94,.2);color:#f43f5e;font-size:12px;font-weight:500;cursor:pointer;transition:all .18s;font-family:'DM Sans',sans-serif;white-space:nowrap;}
    .ai-reset-btn:hover{background:rgba(244,63,94,.16);}
    .ai-nav-group{display:flex;align-items:center;gap:8px;margin-left:auto;}
    /* Insight cards */
    .ai-insight-grid{padding:0 0 20px;display:flex;flex-direction:column;gap:10px;}
    .ai-insight-card{background:#1a1d27;border:1px solid #2a2f45;border-left:3px solid #f59e0b;border-radius:10px;padding:12px 14px;}
    .ai-insight-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px;font-weight:600;color:#f59e0b;}
    .ai-insight-header button{background:transparent;border:none;color:#475569;cursor:pointer;font-size:13px;line-height:1;}
    .ai-insight-header button:hover{color:#f43f5e;}
    .ai-insight-card p{font-size:12.5px;color:#cbd5e1;line-height:1.6;margin:0;}
    .ai-insight-card small{font-size:10px;color:#475569;margin-top:6px;display:block;}
    @media(max-width:480px){#ai-panel{width:calc(100vw - 28px);right:14px;bottom:74px;}#ai-fab{bottom:14px;right:14px;}}
  `;
  document.head.appendChild(css);

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <button id="ai-fab" onclick="togglePanel()"></button>
    <div id="ai-panel">
      <div class="ai-head">
        <div><div class="ai-head-title">AI Assistant</div></div>
        <span class="ai-mode-badge groq" id="ai-mode-badge">⚡ Groq</span>
        <button class="ai-head-btn" onclick="clearChat()" title="Clear chat">🗑</button>
        <button class="ai-head-btn" onclick="togglePanel()" title="Close">✕</button>
      </div>
      <div class="ai-modebar">
        <span class="ai-modebar-label">AI Mode</span>
        <button id="ai-mode-toggle" onclick="toggleMode()">Offline →</button>
      </div>
      <div id="ai-messages"></div>
      <div id="ai-typing">
        <span class="ai-typing-txt">thinking</span>
        <div class="ai-dots"><span></span><span></span><span></span></div>
      </div>
      <div class="ai-inputrow">
        <textarea id="ai-input" rows="1"
          placeholder="Tanya data, ubah chart, atau navigasi..."
          onkeydown="handleKey(event)" oninput="autoGrow(this)"></textarea>
        <button id="ai-send-btn" onclick="handleSend()">➤</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
}

function injectNavBtn() {
  const nav = document.querySelector('.navbar');
  if (!nav || document.getElementById('ai-nav-btn')) return;

  const group = document.createElement('div');
  group.className = 'ai-nav-group';

  // Check if there are persisted changes to show reset button
  const hasSaved = Object.keys(loadPersistedState()).length > 0;

  group.innerHTML = `
    <button id="ai-nav-btn" class="ai-nav-btn" onclick="togglePanel()">
      <span class="ai-nav-dot"></span>AI Assistant
    </button>
    <button id="ai-reset-btn" class="ai-reset-btn" onclick="resetDashboard()" 
      style="display:${hasSaved ? 'flex' : 'none'}" title="Reset semua perubahan AI">
      ↺ Reset
    </button>`;
  nav.appendChild(group);
}

// Show/hide reset button based on whether there are saved changes
function updateResetBtn() {
  const btn = document.getElementById('ai-reset-btn');
  if (!btn) return;
  const hasSaved = Object.keys(loadPersistedState()).length > 0;
  btn.style.display = hasSaved ? 'flex' : 'none';
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
function init() {
  buildUI();
  injectNavBtn();
  renderMessages();
  updateModeUI();
  // Restore persisted changes after page loads
  restorePersistedChanges();
}

document.readyState === 'loading'
  ? document.addEventListener('DOMContentLoaded', init)
  : init();
