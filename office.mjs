// office.mjs: Soul-Brews-Studio/office-8bit (Bevy 0.15 compiled to WASM, MIT) in Studio's WASM slot
// (docs/design/plugin-sdk.md). The game runs in an iframe so leaving the page ends it cleanly (Bevy has no shutdown on
// the web); the iframe is same-origin (srcdoc), so the game reaches the host through parent.arraHost.
//
//   data in   arra's projects (GET /api/oracles) become the game's agents: window.__oracle_agents()
//   WASM out  clicking an agent calls window.__oracle_show_popup(target, x, y): Studio shows a card with "open in
//             Search", which navigates Studio itself
//   config    the room picker in the title row saves the plugin's own setting (host.config.set -> the catalog,
//             the same POST as the Plugins page and oracle_plugin_set), then reloads the room
const ROOMS = [['office', 'Office'], ['war-room', 'War room'], ['race-track', 'Race track'], ['superman', 'Universe']];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const DAY = 86400000;

function agentsOf(body, people) {
  const projects = (body?.projects ?? []).slice().sort((a, b) => (b.docs ?? 0) - (a.docs ?? 0)).slice(0, people);
  return projects.map((p, i) => {
    const name = String(p.project ?? '').split('/').pop() || `project-${i}`;
    const age = Date.now() - (p.last_indexed ?? 0);
    const status = age < DAY ? 'busy' : age < 7 * DAY ? 'ready' : 'idle';
    return { target: `arra:${i}`, name, project: p.project, status, docs: p.docs ?? 0 };
  });
}

function mount(ctx) {
  const { host, el } = ctx;
  let people = Number(ctx.options?.people) || 24, room = String(ctx.options?.app || 'office');
  let agents = [], timer = 0, frame = null, disposed = false;
  const card = document.createElement('div');
  card.style.cssText = 'position:absolute;z-index:3;display:none;min-width:220px;padding:12px 14px;border-radius:10px;background:rgba(16,18,26,.94);border:1px solid rgba(255,255,255,.12);color:#e8e6df;font:13px/1.5 -apple-system,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.5)';
  el.append(card);

  // the bridge the game reads (bridge.rs: "target|name|session|status|preview" per line)
  window.__officeAgents = () => agents.length ? agents.map((a) => `${a.target}|${a.name}|arra|${a.status}|${a.docs} docs`).join('\n') : null;
  window.__officePopup = (target, x, y) => {
    const a = target && agents.find((g) => g.target === target);
    if (!a) { card.style.display = 'none'; return; }
    card.innerHTML = `<div style="font-weight:600">${esc(a.name)}</div><div style="color:#8a8a93;font-size:12px;margin:2px 0 10px">${esc(a.project)} · ${a.docs.toLocaleString()} docs · ${a.status}</div><button class="btn btn-sm btn-primary" data-go>Open in Search</button>`;
    card.querySelector('[data-go]').onclick = () => host.navigate(`/search?q=${encodeURIComponent(a.name)}`);
    const r = frame.getBoundingClientRect(), box = el.getBoundingClientRect();
    card.style.left = `${Math.min(box.width - 240, Math.max(8, r.left - box.left + x + 12))}px`;
    card.style.top = `${Math.min(box.height - 110, Math.max(8, r.top - box.top + y + 12))}px`;
    card.style.display = 'block';
  };

  async function refresh() {
    try {
      agents = agentsOf(await host.fetchJson('/api/oracles'), people);
      host.title({ title: 'office', meta: `${agents.length} of arra's projects on the floor · ${ROOMS.find((r) => r[0] === room)?.[1] ?? room}` });
    } catch (err) { host.title({ title: 'office', meta: `could not read projects: ${err.message}` }); }
  }

  function start() {
    frame?.remove();
    card.style.display = 'none';
    frame = document.createElement('iframe');
    frame.title = 'office 8-bit';
    frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#0a0a0f';
    const glue = JSON.stringify(host.ui('oracle-8bit.js')), wasm = JSON.stringify(host.ui('oracle-8bit_bg.wasm'));
    frame.srcdoc = `<!doctype html><style>html,body{margin:0;height:100%;background:#0a0a0f;overflow:hidden}canvas{width:100%;height:100%;display:block;outline:none}</style>
<canvas id="office-canvas"></canvas>
<script type="module">
// every window.__oracle_* the game imports (office-8bit web/bridge.js); a missing one stops the game loop
window.__oracle_app_mode = ${JSON.stringify(room)};
window.__oracle_agents = () => parent.__officeAgents?.() ?? null;
window.__oracle_show_popup = (t, x, y) => parent.__officePopup?.(t, x, y);
window.__oracle_hide_popup = () => parent.__officePopup?.(null);
let zoom = 0;
window.__oracle_zoom = (dir) => { zoom = dir; };
window.__oracle_get_zoom = () => { const d = zoom; zoom = 0; return d; };
window.__oracle_set_zoom_level = (level) => parent.__officeZoom?.(level);
window.__oracle_set_bg = () => {};
window.addEventListener('error', (e) => parent.__officeError?.(e.message));
const { default: init } = await import(${glue});
// Bevy's web loop exits init() with a control-flow exception on purpose; the game keeps running
try { await init({ module_or_path: ${wasm} }); } catch (e) { if (!String(e).includes('Using exceptions for control flow')) parent.__officeError?.(String(e)); }
</script>`;
    el.append(frame);
  }

  // zoom: the game reads a delta each frame (__oracle_get_zoom) and reports its level back (__oracle_set_zoom_level)
  const zoomBox = document.createElement('div');
  zoomBox.className = 'join';
  zoomBox.innerHTML = '<button class="btn btn-sm join-item" data-z="-1" aria-label="Zoom out">−</button><span class="btn btn-sm join-item pointer-events-none font-mono" data-level>1.0x</span><button class="btn btn-sm join-item" data-z="1" aria-label="Zoom in">+</button>';
  zoomBox.onclick = (e) => { const d = Number(e.target.closest('[data-z]')?.dataset.z); if (d) frame?.contentWindow?.__oracle_zoom?.(d); };
  window.__officeZoom = (level) => { zoomBox.querySelector('[data-level]').textContent = `${Number(level).toFixed(1)}x`; };
  window.__officeError = (message) => host.title({ title: 'office', meta: `the game stopped: ${message}` });
  host.controls?.append(zoomBox);

  // the room picker: a plugin setting saved on the server, then the room reloads
  const pick = document.createElement('select');
  pick.className = 'select select-sm border-border bg-bg-card text-text-primary';
  pick.setAttribute('aria-label', 'Room');
  pick.innerHTML = ROOMS.map(([v, label]) => `<option value="${v}"${v === room ? ' selected' : ''}>${label}</option>`).join('');
  pick.onchange = async () => {
    room = pick.value;
    try { await host.config.set({ app: room }); } catch (err) { host.title({ title: 'office', meta: `could not save the room: ${err.message}` }); }
    start(); refresh();
  };
  host.controls?.append(pick);

  refresh().then(() => { if (!disposed) start(); });
  timer = setInterval(refresh, 15000);
  return {
    dispose() {
      disposed = true; clearInterval(timer); frame?.remove(); card.remove(); pick.remove(); zoomBox.remove();
      delete window.__officeAgents; delete window.__officePopup; delete window.__officeZoom; delete window.__officeError;
    },
  };
}

export default { name: 'office-8bit', mount };
