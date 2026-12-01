// =====================================================================
//  TENDENCIAS DEL MERCADO EN INICIO (igual que en precio-cartas, extras.js)
//  Las que más suben, las que más bajan, las más caras y las últimas expansiones.
//  data/top/<juego>.json lo prepara cada día la GitHub Action de precio-cartas
//  (la página usa <base> de precio-cartas, así que se lee de allí).
//  Usa las variables de la página (game, GAMES, view, setView, T, esc, $…)
// =====================================================================
(() => {
  if (window.PC_BG) return;
  const topCache = {}, trendCache = {};
  const loadTop = key => topCache[key] ||= fetch(`data/top/${key}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
  const pctTxt = x => { if (!x.e || !x.e30) return ''; const p = (x.e - x.e30) / x.e30 * 100;
    return `<small class="${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'}${Math.abs(p).toFixed(0)}%</small>`; };

  async function trendsOf(key){
    const g = GAMES[key];
    let tabs = [], sets = [], note = '';
    if (g.type === 'local' || key === 'yugioh') {
      const t = await loadTop(key);
      if (t) {
        const map = arr => (arr || []).map(x => ({ ...x, img: `https://tcgplayer-cdn.tcgplayer.com/product/${x.id}_200w.jpg`, price: eur(x.e) || usd(x.u), pct: pctTxt(x) }));
        tabs = [['up', '📈 Las que más suben', map(t.up)], ['down', '📉 Las que más bajan', map(t.down)], ['top', '💎 Las más caras', map(t.top)]].filter(x => x[2].length);
        sets = (t.sets || []).map(s => ({ ...s, open: async () => {
          const d = await loadLocal(key);
          const list = d.cards.filter(x => String(x.g) === String(s.g)).sort((a, b) => String(a.c).localeCompare(String(b.c), 'en', { numeric: true }));
          gridLocal(`${esc(s.n)} · ${T('{0} cartas', list.length)}`, list, { sort: true });
        } }));
        note = T('Precios de Cardmarket del {0}. «Suben» y «bajan» comparan el precio de hoy con la media de los últimos 30 días (cartas de 2 € o más).', fecha(t.updated));
      }
    } else if (key === 'magic') {
      const since = new Date(Date.now() - 75 * 864e5).toISOString().slice(0, 10);
      const [r, ss] = await Promise.all([
        getJSON(`${MTG}/cards/search?order=eur&dir=desc&q=${encodeURIComponent(`date>=${since} -is:digital eur>0`)}`, 1).catch(() => null),
        getJSON(`${MTG}/sets`, 1).catch(() => null)]);
      const cards = (r?.data || []).filter(c => Number(c.prices?.eur) > 0).slice(0, 12).map(c => ({ n: c.name, c: `${c.set.toUpperCase()} ${c.collector_number}`, r: c.rarity, s: c.set_name,
        img: mtgImg(c, 'small'), price: eur(c.prices?.eur) || usd(c.prices?.usd), open: () => openMagic(c), q: `${c.set} ${c.collector_number}` }));
      if (cards.length) tabs = [['top', '💎 Las más caras de las últimas expansiones', cards]];
      const today = new Date().toISOString().slice(0, 10);
      sets = (ss?.data || []).filter(s => ['expansion', 'core', 'masters', 'draft_innovation'].includes(s.set_type) && s.released_at <= today && !s.digital)
        .slice(0, 8).map(s => ({ n: s.name, d: s.released_at, open: () => openMagicSet(s.code, s.name) }));
      note = T('Precios de Cardmarket a través de Scryfall.');
    } else if (key === 'pokemon') {
      const ss = (await getJSON(`${PKM}/sets`, 1).catch(() => null)) || [];
      // fuera promos y los sets de la app Pokémon TCG Pocket (A1, A2a, P-A…)
      sets = ss.filter(s => !/promo|trainer kit|mcdonald/i.test(s.name) && !/^(A\d|B\d|P-[AB])/i.test(s.id)).slice(-8).reverse().map(s => ({ n: s.name, open: () => openPokemonSet(s.id) }));
    }
    return { tabs, sets, note };
  }

  let trendTab = 'up';
  async function drawTrends(){
    const box = $('gx'); if (!box) return;
    const key = game;
    const t = await (trendCache[key] ||= trendsOf(key).catch(() => ({ tabs: [], sets: [] })));
    if (key !== game || view !== 'home' || !box.querySelector('.hgreet')) return;
    box.querySelector('.trends')?.remove();
    if (!t.tabs.length && !t.sets.length) return;
    if (!t.tabs.some(x => x[0] === trendTab)) trendTab = t.tabs[0]?.[0];
    const cur = t.tabs.find(x => x[0] === trendTab);
    box.insertAdjacentHTML('beforeend', `<div class="gxsec trends">
      ${cur ? `<h3>🔥 ${T('Tendencias de {0}', esc(GAMES[key].label))} <small>${T('todo el mercado')}</small></h3>
        <div class="chips">${t.tabs.map(([k, n]) => `<button class="chip${k === trendTab ? ' on' : ''}" data-tab="${k}">${T(n)}</button>`).join('')}</div>
        <div class="top5">${cur[2].map((x, k) => `<button data-k="${k}" title="${esc([x.n, x.c, x.r, x.s].filter(Boolean).join(' · '))}">
          ${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : '<span class="noimg">🃏</span>'}<span class="nm2">${esc(x.n)}</span>
          <b>${x.price || ''} ${x.pct || ''}</b></button>`).join('')}</div>
        ${t.note ? `<p class="note">${t.note}</p>` : ''}` : ''}
      ${t.sets.length ? `<h3 style="margin-top:14px">🆕 ${T('Últimas expansiones')}</h3>
        <div class="chips">${t.sets.map((s, k) => `<button class="chip" data-set="${k}">${esc(s.n)}${s.d ? ` <small>${fecha(s.d)}</small>` : ''}</button>`).join('')}</div>` : ''}
    </div>`);
    const sec = box.querySelector('.trends');
    sec.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { trendTab = b.dataset.tab; drawTrends(); });
    sec.querySelectorAll('.top5 [data-k]').forEach(b => b.onclick = () => {
      const x = cur[2][b.dataset.k];
      $('q').value = x.q || x.n; setView('search'); window.scrollTo({ top: 0 });
      if (x.open) { backStack = []; current = null; loading(T('Cargando…')); x.open(); }
      else search();
    });
    sec.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
      setView('search'); window.scrollTo({ top: 0 }); backStack = []; current = null; loading(T('Cargando la expansión…'));
      Promise.resolve().then(t.sets[b.dataset.set].open).catch(() => error(T('No se pudo cargar la expansión.')));
    });
  }

  // cada vez que se vuelve a dibujar Inicio, se añaden las tendencias al final
  const start = () => {
    const box = $('gx'); if (!box) return;
    new MutationObserver(() => { if (view === 'home' && box.querySelector('.hgreet') && !box.querySelector('.trends')) drawTrends(); })
      .observe(box, { childList: true });
    drawTrends();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
