// Aethra Painel: entra com o nick + código gerado no jogo, troca skin e cosméticos e compra na loja com moedas.
// Tudo passa pelas funções do Supabase (aethra-painel.sql); a sessão fica neste navegador por 30 dias.
(function () {
  'use strict';
  const C = window.AETHRA || {};
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const TYPES = [['cape', 'Capas'], ['capeanim', 'Capas Animadas'], ['bandana', 'Bandanas'], ['wings', 'Asas'], ['effect', 'Efeitos'],
    ['kill', 'Kill'], ['finalkill', 'Kill final'], ['bedbreak', 'Cama'], ['nickfont', 'Fonte do Nick']];
  const SLOT = { cape: 'Capa', bandana: 'Bandana', wings: 'Asas', effect: 'Efeito', kill: 'Kill', finalkill: 'Kill final', bedbreak: 'Cama', nickfont: 'Fonte do nick' };
  const NICK_CSS = { nickfont_bloco: '900 20px "Arial Black"', nickfont_titanio: '700 20px Bahnschrift', nickfont_caligrafia: '400 26px Gabriola',
    nickfont_antiga: '400 20px "Palatino Linotype"', nickfont_caneta: '400 22px "Ink Free"', nickfont_manuscrita: '400 19px "Segoe Script"',
    nickfont_divertida: '400 20px "Comic Sans MS"', nickfont_gotica: '900 21px "Segoe UI Black"', nickfont_impacto: '400 23px Impact',
    nickfont_romana: '700 21px "Times New Roman"', nickfont_jornal: '400 20px Georgia', nickfont_maquina: '700 21px "Courier New"',
    nickfont_consola: '400 20px Consolas', nickfont_italica: 'italic 400 20px "Segoe UI"', nickfont_negrito: '700 20px "Segoe UI"' };

  let S = null;            // { name, token }
  let ME = null;           // resposta do servidor
  let CAT = [], PRICES = {}, tab = 'cape', mode = 'cos', filter = 'all', pick = null, viewer = null, skinViewer = null, skinImg = null, newSkin = null;

  // ---------- servidor ----------
  async function rpc(fn, args) {
    const r = await fetch(C.supabaseUrl + '/rest/v1/rpc/' + fn, {
      method: 'POST', headers: { apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + C.supabaseAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify(args)
    });
    const txt = await r.text();
    let j = null; try { j = txt ? JSON.parse(txt) : null; } catch { }
    if (!r.ok) throw new Error(friendly((j && j.message) || ('erro ' + r.status)));
    return j;
  }
  async function get(path) {
    const r = await fetch(C.supabaseUrl + '/rest/v1/' + path, { headers: { apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + C.supabaseAnonKey } });
    if (!r.ok) throw new Error('erro ' + r.status);
    return r.json();
  }
  function friendly(m) {
    if (/código de verificação errado/.test(m)) return 'Código do app autenticador errado.';
    if (/muitas tentativas/.test(m)) return 'Muitas tentativas erradas. Espere 10 minutos.';
    if (/código errado/.test(m)) return 'Código errado. Confira os 6 números do jogo.';
    if (/inválido ou vencido/.test(m)) return 'Código inválido para esse nick ou já vencido. O nick precisa ser o mesmo que gerou o código no jogo.';
    if (/não autorizado/.test(m)) return 'Sessão expirada. Entre de novo.';
    if (/moedas insuficientes/.test(m)) return 'Moedas insuficientes.';
    if (/não comprado/.test(m)) return 'Você ainda não tem esse item.';
    if (/Could not find the function|erro 404/.test(m)) return 'O Aethra Painel ainda não foi ativado no servidor.';
    return m;
  }
  const toast = (m, bad) => { const t = $('#toast'); t.textContent = m; t.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(toast.h); toast.h = setTimeout(() => t.className = 'toast', 2600); };

  // ---------- sessão ----------
  function saveS() { if (S) localStorage.setItem('aethraPainel', JSON.stringify(S)); else localStorage.removeItem('aethraPainel'); }
  function loadS() { try { S = JSON.parse(localStorage.getItem('aethraPainel')); } catch { S = null; } }

  async function login(e) {
    e.preventDefault();
    const nick = $('#lgNick').value.trim(), code = $('#lgCode').value.replace(/\D/g, '');
    const err = $('#lgErr');
    err.hidden = true;
    if (!/^[A-Za-z0-9_]{1,16}$/.test(nick)) { err.textContent = 'Nick inválido.'; err.hidden = false; return; }
    if (code.length !== 6) { err.textContent = 'O código tem 6 números.'; err.hidden = false; return; }
    $('#lgBtn').disabled = true;
    try {
      const totp = $('#lgTotp').value.replace(/\D/g, '');
      const tok = await rpc('aethra_link_finish', { p_name: nick, p_code: code, p_totp: totp || null });
      if (tok === '') throw new Error('Código do app autenticador errado.');
      S = { name: nick, token: tok }; saveS();
      await start();
    } catch (ex) {
      if (/precisa do código de verificação/.test(ex.message)) { $('#lgTotpBox').hidden = false; $('#lgTotp').focus(); err.textContent = 'Esta conta tem verificação em 2 etapas: digite o código do app autenticador.'; }
      else err.textContent = ex.message;
      err.hidden = false;
    }
    $('#lgBtn').disabled = false;
  }

  async function logout() {
    if (S) try { await rpc('aethra_logout', { p_name: S.name, p_token: S.token }); } catch { }
    S = null; ME = null; saveS(); location.reload();
  }

  function showLogin() {
    $('#app').hidden = true; $('#login').hidden = false;
    const q = new URLSearchParams(location.search).get('nick');
    if (q && /^[A-Za-z0-9_]{1,16}$/.test(q)) { $('#lgNick').value = q; $('#lgCode').focus(); }
  }

  // ---------- dados ----------
  async function refresh() {
    ME = await rpc('aethra_me', { p_name: S.name, p_key: S.token });
    skinImg = ME.skin ? await loadImg('data:image/png;base64,' + ME.skin).catch(() => null) : null;
  }
  const owned = id => !id || !(id in PRICES) || (ME && ME.owned.includes(id));
  const wornId = type => ME && ME.cosmetics ? ME.cosmetics[type] || null : null;
  const slotOf = t => t === 'capeanim' ? 'cape' : t;
  const inTab = (c, t) => c.type === slotOf(t) && (t === 'cape' ? !/^cape_anim_/.test(c.id) : t === 'capeanim' ? /^cape_anim_/.test(c.id) : true);
  const nameOf = id => (CAT.find(c => c.id === id) || {}).name || id;

  async function start() {
    $('#login').hidden = true;
    try {
      const [cat, pr] = await Promise.all([fetch('painel/cosmetics.json').then(r => r.json()), get('prices?select=item,price').catch(() => [])]);
      CAT = cat; PRICES = {}; for (const p of pr) PRICES[p.item] = p.price;
      await refresh();
    } catch (e) {
      if (/expirada/.test(e.message)) { S = null; saveS(); showLogin(); toast(e.message, true); return; }
      toast(e.message, true); showLogin(); return;
    }
    $('#app').hidden = false;
    render();
  }

  // ---------- telas ----------
  function go(page) {
    $$('#nav a[data-page]').forEach(a => a.classList.toggle('on', a.dataset.page === page));
    $$('.page').forEach(p => p.hidden = true);
    if (page === 'shop') page = 'cos';
    const names = { home: 'Painel', cos: 'Cosméticos', skin: 'Skin', log: 'Atividades', acc: 'Conta' };
    $('#title').textContent = names[page]; $('#crumb').textContent = 'Páginas / ' + names[page];
    if (page === 'cos' || page === 'shop') {
      mode = page; $('#p-cos').hidden = false;
      if (mode === 'shop' && !CAT.some(c => inTab(c, tab) && c.id in PRICES)) tab = (TYPES.find(([t]) => CAT.some(c => inTab(c, t) && c.id in PRICES)) || ['kill'])[0];
      ensureViewer(); renderCos();
    } else $('#p-' + page).hidden = false;
    if (page === 'skin') renderSkin();
    if (page === 'acc') renderTwofa();
    history.replaceState(null, '', '#' + page);
  }

  function render() {
    $('#meName').textContent = ME.name; $('#stName').textContent = ME.name;
    stats();
    $('#stSince').textContent = new Date(ME.since).toLocaleDateString('pt-BR');
    drawHead($('#meHead'), skinImg);
    const w = $('#worn'); w.innerHTML = '';
    for (const [k, label] of Object.entries(SLOT)) {
      const d = document.createElement('div'); const id = wornId(k);
      d.innerHTML = '<small></small><b></b>'; d.querySelector('small').textContent = label; d.querySelector('b').textContent = id ? nameOf(id) : '—';
      w.append(d);
    }
    renderLog($('#logShort'), 5, true); renderLog($('#logFull'), 30);
    const page = (location.hash || '#home').slice(1);
    go(['home', 'cos', 'shop', 'skin', 'log', 'acc'].includes(page) ? page : 'home');
  }

  function stats() {
    const ll = ME.last_login ? new Date(ME.last_login) : null;
    $('#stLast').textContent = ll ? ll.toLocaleDateString('pt-BR') : 'Ainda não';
    $('#stLastH').textContent = ll ? 'às ' + ll.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Abra o Aethra Client';
    $('#stWorn').textContent = Object.values(ME.cosmetics || {}).filter(Boolean).length;
    homeView();
  }
  let homeViewer = null;
  async function homeView() {
    if (!window.Skin3D) return;
    if (!homeViewer) try { homeViewer = Skin3D.create($('#home3d')); } catch { return; }
    const [cape, bandana, wings] = await Promise.all([cosImg(wornId('cape')), cosImg(wornId('bandana')), cosImg(wornId('wings'))]);
    homeViewer.set({ skin: skinImg, slim: !!ME.slim, cape, bandana, wings, effect: wornId('effect'), kill: null });
  }

  function renderLog(ul, n, onlyLogins) {
    ul.innerHTML = '';
    for (const l of (ME.log || []).filter(l => !onlyLogins || /^Entrou/.test(l.what)).slice(0, n)) {
      const li = document.createElement('li');
      const what = l.what.replace(/^Comprou (\S+)/, (m, id) => 'Comprou ' + nameOf(id));
      li.innerHTML = '<b></b><small></small>';
      li.querySelector('b').textContent = what;
      if (l.coins) { const s = document.createElement('span'); s.className = l.coins > 0 ? 'plus' : 'minus'; s.textContent = '  ' + (l.coins > 0 ? '+' : '') + l.coins + ' moedas'; li.querySelector('b').append(s); }
      li.querySelector('small').textContent = new Date(l.at).toLocaleString('pt-BR');
      ul.append(li);
    }
    if (!ul.children.length) ul.innerHTML = '<li><b>Nada por aqui ainda.</b></li>';
  }

  // ---------- cosméticos / loja ----------
  function renderCos() {
    const tabs = $('#tabs'); tabs.innerHTML = '';
    for (const [t, label] of TYPES) {
      const list = CAT.filter(c => inTab(c, t) && (mode === 'cos' || c.id in PRICES));
      if (!list.length) continue;
      const b = document.createElement('button'); b.className = t === tab ? 'on' : '';
      b.innerHTML = label + '<span>' + list.length + '</span>';
      b.onclick = () => { tab = t; pick = null; renderCos(); };
      tabs.append(b);
    }
    $('#seg').hidden = true;
    const q = $('#q').value.trim().toLowerCase();
    let items = CAT.filter(c => inTab(c, tab) && (mode === 'cos' || c.id in PRICES));
    if (q) items = items.filter(c => c.name.toLowerCase().includes(q));
    if (mode === 'cos' && filter === 'mine') items = items.filter(c => owned(c.id));
    if (mode === 'cos' && filter === 'locked') items = items.filter(c => !owned(c.id));
    if (mode === 'cos' && !q && filter !== 'locked') items = [{ id: null, type: slotOf(tab), name: 'Nenhum', desc: 'Tirar o que está equipado.' }, ...items];
    const grid = $('#grid'); grid.innerHTML = '';
    for (const it of items) {
      const el = document.createElement('div');
      const worn = it.id ? wornId(it.type) === it.id : !wornId(slotOf(tab)) || (tab === 'capeanim') !== /^cape_anim_/.test(wornId('cape') || '');
      el.className = 'card' + (pick && pick.id === it.id ? ' sel' : '');
      el.innerHTML = '<canvas width="336" height="220"></canvas><div class="info"><b></b></div>';
      el.querySelector('b').textContent = it.name;
      const info = el.querySelector('.info');
      if (it.id && !owned(it.id)) {
        const p = document.createElement('div'); p.className = 'price'; p.innerHTML = '<img src="painel/coin.png" alt=""><span></span>'; p.querySelector('span').textContent = PRICES[it.id];
        info.append(p); el.insertAdjacentHTML('beforeend', '<div class="lock">🔒</div>');
      } else if (it.id) info.insertAdjacentHTML('beforeend', it.id in PRICES ? '<span class="free">Comprado</span>' : '<span class="free">Grátis</span>');
      if (it.id && worn) el.insertAdjacentHTML('beforeend', '<div class="tag worn">Equipado</div>');
      else if (it.id && it.id in PRICES && owned(it.id)) el.insertAdjacentHTML('beforeend', '<div class="tag mine">Seu</div>');
      el.onclick = () => select(it);
      grid.append(el);
      thumb(el.querySelector('canvas'), it);
    }
    if (!items.length) grid.innerHTML = '<div class="empty">Nada encontrado.</div>';
    updateViewer();
  }

  function select(it) { pick = it; $$('#grid .card').forEach(c => c.classList.remove('sel')); renderCos(); }

  function actions() {
    const box = $('#vAct'); box.innerHTML = '';
    const it = pick;
    $('#vName').textContent = it ? it.name : 'Você agora';
    $('#vDesc').textContent = it ? (it.desc || '') : 'O que você está usando. Clique num cosmético para ver aqui.';
    if (!it) return;
    const slot = it.type || slotOf(tab), worn = it.id ? wornId(slot) === it.id : !wornId(slot);
    if (it.id && !owned(it.id)) {
      const pr = PRICES[it.id], can = ME.coins >= pr;
      const b = document.createElement('button'); b.className = 'btn gold'; b.disabled = !can;
      b.innerHTML = '<img src="painel/coin.png" alt="" style="width:18px;image-rendering:pixelated"> Comprar por ' + pr;
      b.onclick = () => buy(it);
      box.append(b);
      if (!can) box.insertAdjacentHTML('beforeend', '<span class="hint">Faltam ' + (pr - ME.coins) + ' moedas — faça as missões diárias no jogo.</span>');
      return;
    }
    const b = document.createElement('button');
    b.className = worn ? 'btn ghost' : 'btn primary';
    b.textContent = it.id ? (worn ? 'Tirar' : 'Equipar') : 'Tirar o atual';
    b.disabled = !it.id && !wornId(slot);
    b.onclick = () => equip(slot, worn ? null : it.id);
    box.append(b);
  }

  async function buy(it) {
    try { ME = Object.assign(ME, await rpc('aethra_buy', { p_name: S.name, p_key: S.token, p_item: it.id })); toast(it.name + ' agora é seu!'); render0(); }
    catch (e) { toast(e.message, true); }
  }
  async function equip(slot, id) {
    try { ME = Object.assign(ME, await rpc('aethra_equip', { p_name: S.name, p_token: S.token, p_type: slot, p_item: id })); toast(id ? 'Equipado! No jogo aparece em até 1 minuto.' : 'Tirado.'); render0(); }
    catch (e) { toast(e.message, true); }
  }
  function render0() {
    stats();
    renderLog($('#logShort'), 5, true); renderLog($('#logFull'), 30);
    const w = $('#worn').children; Object.keys(SLOT).forEach((k, i) => { const id = wornId(k); if (w[i]) w[i].querySelector('b').textContent = id ? nameOf(id) : '—'; });
    renderCos();
  }

  // ---------- 3D ----------
  const imgs = {};
  const loadImg = src => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
  const hasImg = id => id && !/^(effect|kill|finalkill|bedbreak|nickfont)_/.test(id);
  function splitFrames(img, id) {
    const it = CAT.find(c => c.id === id);
    if (!img || !(it && it.frames > 1 || /^cape_anim_/.test(id || '')) || img.height < img.width) return img;
    const fw = img.width, fh = img.width / 2, n = Math.floor(img.height / fh), frames = [];
    for (let i = 0; i < n; i++) { const c = document.createElement('canvas'); c.width = fw; c.height = fh; c.getContext('2d').drawImage(img, 0, i * fh, fw, fh, 0, 0, fw, fh); frames.push(c); }
    return { frames, fps: (it && it.fps) || 12, width: fw, height: fh };
  }
  const cosImg = id => hasImg(id) ? (imgs[id] = imgs[id] || loadImg('painel/cosmetics/' + id + '.png').then(i => splitFrames(i, id)).catch(() => null)) : Promise.resolve(null);

  function ensureViewer() {
    if (viewer || !window.Skin3D) return;
    try { viewer = Skin3D.create($('#view3d')); } catch (e) { $('#view3d').replaceWith(Object.assign(document.createElement('p'), { className: 'hint', textContent: 'Prévia 3D indisponível neste navegador.' })); }
  }

  async function updateViewer() {
    actions();
    if (!viewer) return;
    const slots = { cape: wornId('cape'), bandana: wornId('bandana'), wings: wornId('wings'), effect: wornId('effect') };
    let kill = null;
    if (pick) {
      const s = pick.type || slotOf(tab);
      if (s in slots) slots[s] = pick.id;
      if (/kill$|bedbreak/.test(s) && pick.id) kill = CAT.find(c => c.id === pick.id) || null;
    }
    const [cape, bandana, wings] = await Promise.all([cosImg(slots.cape), cosImg(slots.bandana), cosImg(slots.wings)]);
    viewer.set({ skin: skinImg, slim: !!ME.slim, cape, bandana, wings, effect: slots.effect, kill, replay: !!kill });
  }

  // ---------- miniaturas ----------
  async function thumb(canvas, it) {
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    g.clearRect(0, 0, W, H);
    if (!it.id) { g.fillStyle = 'rgba(255,255,255,.25)'; g.font = '600 60px Poppins'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✕', W / 2, H / 2); return; }
    if (it.type === 'nickfont') {
      const f = NICK_CSS[it.id] || '600 20px Segoe UI', st = it.id === 'nickfont_gotica' ? 0.68 : 1;
      g.fillStyle = '#f1e9ff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.translate(W / 2, H * 0.38); g.scale(st, 1); g.font = f.replace(/\d+px/, '64px'); g.fillText('Aa', 0, 0); g.restore();
      g.save(); g.font = f.replace(/\d+px/, '26px'); const nw = g.measureText(ME.name).width * st;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.roundRect(W / 2 - nw / 2 - 12, H * 0.68, nw + 24, 40, 6); g.fill();
      g.fillStyle = '#fff'; g.translate(W / 2, H * 0.68 + 20); g.scale(st, 1); g.fillText(ME.name, 0, 0); g.restore();
      return;
    }
    if (/kill$|bedbreak/.test(it.type) && it.fx && window.Skin3D) {
      // junta as partículas de alguns instantes e ajusta o zoom para caber no card
      const fin = it.type === 'finalkill', dur = it.dur || (fin ? 4 : 1.6), pts = [];
      for (const f of [0.12, 0.25, 0.4, 0.55, 0.7, 0.85]) for (const e of it.fx) for (let i = 0; i < e.n; i++) {
        const p = Skin3D.killParticle(e, i, f * dur);
        if (p && p[7] > 0.02 && p[3] > 0.02) pts.push(p);
      }
      if (!pts.length) return;
      // zoom pelo miolo (8% a 92%): poucas partículas longe não deixam o efeito minúsculo
      const xs = pts.map(p => p[0] + p[2] * 0.35).sort((m, n) => m - n), ys = pts.map(p => p[1]).sort((m, n) => m - n), q = (v, f) => v[Math.floor((v.length - 1) * f)];
      const x0 = q(xs, 0.08), x1 = q(xs, 0.92), y1 = q(ys, 0.92);
      const k = Math.min((W - 60) / Math.max(0.6, x1 - x0), (H - 50) / Math.max(0.6, y1), 70), ox = W / 2 - (x0 + x1) / 2 * k, oy = H - 16;
      g.fillStyle = 'rgba(157,92,255,.18)'; g.beginPath(); g.ellipse(W / 2, oy, W * 0.38, 7, 0, 0, 7); g.fill();
      g.globalCompositeOperation = 'lighter';
      for (const p of pts) {
        const x = ox + (p[0] + p[2] * 0.35) * k, y = oy - p[1] * k, r = Math.max(2.5, Math.min(40, p[3] * k * 0.9));
        const z = g.createRadialGradient(x, y, 0, x, y, r), col = q => 'rgba(' + (p[4] * 255 | 0) + ',' + (p[5] * 255 | 0) + ',' + (p[6] * 255 | 0) + ',' + q + ')';
        z.addColorStop(0, col(Math.min(1, p[7]) * 0.7)); z.addColorStop(1, col(0));
        g.fillStyle = z; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      return;
    }
    if (it.type === 'effect' && window.Skin3D) {
      const k = 3.2, ox = W / 2, oy = H - 12;
      g.fillStyle = '#2a2236';
      g.fillRect(ox - 4 * k, oy - 32 * k, 8 * k, 8 * k); g.fillRect(ox - 4 * k, oy - 24 * k, 8 * k, 12 * k);
      g.fillRect(ox - 8 * k, oy - 24 * k, 4 * k, 12 * k); g.fillRect(ox + 4 * k, oy - 24 * k, 4 * k, 12 * k); g.fillRect(ox - 4 * k, oy - 12 * k, 8 * k, 12 * k);
      g.globalCompositeOperation = 'lighter';
      for (const t of [1.3, 1.45]) for (let i = 0; ; i++) {
        const p = Skin3D.fxParticle(it.id, i, t);
        if (!p) break;
        if (p[7] <= 0.02) continue;
        const x = ox + p[0] * k, y = oy - p[1] * k, r = Math.max(1.5, p[3] * k * 0.9);
        const z = g.createRadialGradient(x, y, 0, x, y, r), col = a => 'rgba(' + (p[4] * 255 | 0) + ',' + (p[5] * 255 | 0) + ',' + (p[6] * 255 | 0) + ',' + a + ')';
        z.addColorStop(0, col(Math.min(1, p[7]) * 0.9)); z.addColorStop(1, col(0));
        g.fillStyle = z; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      return;
    }
    let img = await cosImg(it.id);
    if (!img) return;
    if (img.frames) img = img.frames[0];
    g.imageSmoothingQuality = 'high';
    const q = img.width / (it.type === 'cape' ? 64 : 128);
    if (it.type === 'cape') g.drawImage(img, q, q, 10 * q, 16 * q, W / 2 - 50, 22, 100, 160);
    else if (it.type === 'wings') for (const s of [-1, 1]) { g.save(); g.translate(W / 2 + s * 4, 60); g.scale(s, 1); g.drawImage(img, -8, -30, 130, 130); g.restore(); }
    else {
      g.fillStyle = '#a59cbb'; g.fillRect(W / 2 - 52, 40, 104, 104);
      g.fillStyle = '#2b2440'; g.fillRect(W / 2 - 32, 96, 15, 13); g.fillRect(W / 2 + 17, 96, 15, 13);
      g.drawImage(img, 0, 0, 32 * q, 16 * q, W / 2 - 58, 52, 116, 30);
    }
  }

  function drawHead(canvas, img) {
    const c = canvas.getContext('2d'), W = canvas.width;
    c.imageSmoothingEnabled = false; c.clearRect(0, 0, W, W);
    if (!img) { c.fillStyle = '#6f6688'; c.fillRect(4, 4, W - 8, W - 8); c.fillStyle = '#2c2540'; c.fillRect(12, 18, 5, 6); c.fillRect(W - 17, 18, 5, 6); return; }
    c.drawImage(img, 8, 8, 8, 8, W * 0.06, W * 0.06, W * 0.88, W * 0.88);
    c.drawImage(img, 40, 8, 8, 8, 0, 0, W, W);
  }

  // ---------- skin ----------
  function renderSkin() {
    if (!skinViewer && window.Skin3D) try { skinViewer = Skin3D.create($('#skin3d')); } catch { }
    $('#slim').checked = newSkin ? newSkin.slim : !!ME.slim;
    showSkin();
  }
  function showSkin() {
    if (!skinViewer) return;
    skinViewer.set({ skin: newSkin ? newSkin.img : skinImg, slim: $('#slim').checked, cape: null, bandana: null, wings: null, effect: null, kill: null });
  }
  async function readSkin(file) {
    const msg = $('#skinMsg');
    if (!file || !/png$/i.test(file.type || file.name)) { msg.textContent = 'Escolha um arquivo PNG.'; return; }
    if (file.size > 24 * 1024) { msg.textContent = 'Arquivo grande demais (máx. 24 KB).'; return; }
    const b64 = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(file); });
    const img = await loadImg('data:image/png;base64,' + b64).catch(() => null);
    if (!img || img.width !== 64 || (img.height !== 64 && img.height !== 32)) { msg.textContent = 'A skin precisa ter 64x64 ou 64x32.'; return; }
    const slim = img.height === 64 && (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(54, 20, 2, 12).data.every((v, i) => i % 4 !== 3 || v === 0); })();
    newSkin = { b64, img, slim }; $('#slim').checked = slim;
    msg.textContent = file.name + ' pronta. Confira na prévia e clique em Salvar.';
    $('#skinSave').disabled = false; showSkin();
  }
  async function saveSkin(reset) {
    try {
      ME = Object.assign(ME, await rpc('aethra_set_skin', { p_name: S.name, p_token: S.token, p_skin: reset ? null : newSkin.b64, p_slim: $('#slim').checked }));
      skinImg = reset ? null : newSkin.img; newSkin = null; $('#skinSave').disabled = true;
      $('#skinMsg').textContent = reset ? 'Voltou para a skin da conta.' : 'Skin salva! No jogo troca em até 1 minuto.';
      drawHead($('#meHead'), skinImg); showSkin(); render0();
    } catch (e) { toast(e.message, true); }
  }

  // ---------- verificação em 2 etapas ----------
  function renderTwofa() {
    const on = !!ME.twofa;
    $('#tfState').textContent = on ? 'Ligada' : 'Desligada'; $('#tfState').className = 'pill' + (on ? ' on' : '');
    $('#tfOn').hidden = !on; $('#tfOff').hidden = on || !$('#tfSetup').hidden;
  }
  const codeOf = el => el.value.replace(/\D/g, '');
  $('#tfStart').onclick = async () => {
    try {
      const r = await rpc('aethra_2fa_setup', { p_name: S.name, p_token: S.token });
      const url = 'otpauth://totp/Aethra:' + encodeURIComponent(r.label) + '?secret=' + r.secret + '&issuer=Aethra'; // 6 dígitos e 30 s são o padrão
      AethraQR.draw($('#tfQr'), url);
      $('#tfKey').textContent = r.secret.replace(/(.{4})/g, '$1 ').trim();
      $('#tfSetup').hidden = false; $('#tfOff').hidden = true; $('#tfMsg').textContent = ''; $('#tfCode').focus();
    } catch (e) { toast(e.message, true); }
  };
  $('#tfCancel').onclick = () => { $('#tfSetup').hidden = true; renderTwofa(); };
  $('#tfConfirm').onclick = async () => {
    try {
      const r = await rpc('aethra_2fa_enable', { p_name: S.name, p_token: S.token, p_code: codeOf($('#tfCode')) });
      if (r && r.error) throw new Error(friendly(r.error));
      ME = Object.assign(ME, r); $('#tfSetup').hidden = true; $('#tfCode').value = '';
      $('#tfMsg').textContent = 'Pronto! Na próxima vez que jogar, o launcher vai pedir o código.'; renderTwofa(); render0();
    } catch (e) { $('#tfMsg').textContent = e.message; }
  };
  $('#tfDisable').onclick = async () => {
    try {
      const r = await rpc('aethra_2fa_disable', { p_name: S.name, p_token: S.token, p_code: codeOf($('#tfOffCode')) });
      if (r && r.error) throw new Error(friendly(r.error));
      ME = Object.assign(ME, r); $('#tfOffCode').value = ''; $('#tfMsg').textContent = 'Verificação desligada.'; renderTwofa(); render0();
    } catch (e) { $('#tfMsg').textContent = e.message; }
  };
  for (const id of ['#lgTotp', '#tfCode', '#tfOffCode']) $(id).addEventListener('input', e => { const d = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.value = d.length > 3 ? d.slice(0, 3) + ' ' + d.slice(3) : d; });

  // ---------- ligar ----------
  $('#loginForm').addEventListener('submit', login);
  $('#lgCode').addEventListener('input', e => { const d = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.value = d.length > 3 ? d.slice(0, 3) + ' ' + d.slice(3) : d; });
  $$('#nav a[data-page]').forEach(a => a.onclick = () => go(a.dataset.page));
  $$('[data-go]').forEach(a => a.onclick = () => go(a.dataset.go));
  $('#logout').onclick = logout; $('#logout2').onclick = logout;
  $('#q').addEventListener('input', () => renderCos());
  $$('#seg button').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('#seg button').forEach(x => x.classList.toggle('on', x === b)); renderCos(); });
  $('#skinFile').onchange = e => readSkin(e.target.files[0]);
  const drop = $('#drop');
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); readSkin(e.dataTransfer.files[0]); });
  $('#slim').onchange = showSkin;
  $('#skinSave').onclick = () => newSkin && saveSkin(false);
  $('#skinReset').onclick = () => saveSkin(true);
  $('#release').onclick = async () => {
    if (!confirm('Liberar a conta para outro PC? O PC atual deixa de mexer nas moedas até abrir o Aethra de novo e registrar.')) return;
    try { ME = Object.assign(ME, await rpc('aethra_release_device', { p_name: S.name, p_token: S.token })); $('#relMsg').textContent = 'Pronto: abra o Aethra no PC novo com o seu nick.'; render0(); }
    catch (e) { toast(e.message, true); }
  };

  window.addEventListener('hashchange', () => { const p = location.hash.slice(1); if (ME && ['home', 'cos', 'shop', 'skin', 'log', 'acc'].includes(p) && !$('#p-' + (p === 'shop' ? 'cos' : p)).hidden === false) go(p); });
  loadS();
  if (S && S.name && S.token) start(); else showLogin();
  window.__painelTest = { get ME() { return ME; }, go };
})();
