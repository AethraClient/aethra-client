// Site do Aethra Client: download do instalador e comunidade (Supabase).
const C = window.AETHRA;
const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey);
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const PAGE = 30, MAX = 39 * 1024 * 1024;
const PACK_EXT = /\.(png|mcmeta|json|ogg|txt|lang|properties|fsh|vsh|jem|jpm|cfg|ini|md)$/i;
const SKIP_MC = new Set(['lastServer', 'resourcePacks', 'incompatibleResourcePacks']);
const pub = p => sb.storage.from('community').getPublicUrl(p).data.publicUrl;

function toast(msg, ms = 3200) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); }

// ---------- download do client ----------
const REL = `https://github.com/${C.repo}/releases`;
$('#dl').href = REL + '/latest/download/AethraClientSetup.exe';
$('#dlLinux').href = REL + '/latest/download/AethraClient-linux-x64.tar.gz';
$('#repoLink').href = REL;
const ANDROID = REL + '/latest/download/AethraClient-Android.jar';
$('#dlAndroid2').href = $('#dlAndroid').href = ANDROID;
const isAndroid = /Android/.test(navigator.userAgent);
// o botão Android só baixa o arquivo (o passo a passo fica aberto mais abaixo)
$('#dlAndroid').onclick = () => { $('#android').open = true; };
if (isAndroid) {
  $('#dlInfo').innerHTML = 'Android (Beta) · funciona dentro de um launcher Java para Android · veja o passo a passo abaixo'; }
const isLinux = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
if (isLinux) {
  $('#dlInfo').innerHTML = 'Linux x64 · extraia e rode <code>./AethraClient/instalar.sh</code> · Java 8 incluso'; }
fetch(`https://api.github.com/repos/${C.repo}/releases/latest`).then(r => r.ok ? r.json() : null).then(j => {
  if (!j) { // ainda sem versão publicada: aponta para a página de versões em vez de dar 404
    $('#dl').href = $('#dlLinux').href = $('#dlAndroid2').href = $('#dlAndroid').href = REL; return; }
  $('#ver').textContent = String(j.tag_name || '').replace(/^v/, '') || '1.0.0';
  const as = j.assets || [], w = as.find(a => /^AethraClientSetup.*\.exe$/i.test(a.name)), l = as.find(a => /^AethraClient-linux-x64.*\.tar\.gz$/i.test(a.name)), an = as.find(a => /^AethraClient-Android.*\.jar$/i.test(a.name));
  if (w) $('#dl').href = w.browser_download_url; if (l) $('#dlLinux').href = l.browser_download_url; if (an) $('#dlAndroid2').href = $('#dlAndroid').href = an.browser_download_url;
  if (!w) $('#dl').href = REL; if (!l) $('#dlLinux').href = REL;
  if (!an) $('#dlAndroid2').href = $('#dlAndroid').href = REL;
  const total = as.reduce((n, a) => n + (a.download_count || 0), 0);
  const cur = isLinux ? l : w;
  if (cur && !isAndroid) $('#dlInfo').innerHTML = (isLinux ? 'Linux x64 · ' : 'Windows 10/11 · ') + fmtSize(cur.size) + ' · ' + total.toLocaleString('pt-BR') + ' downloads · Java 8 incluso' + (isLinux ? ' · <code>./AethraClient/instalar.sh</code>' : ' · sem administrador');
}).catch(() => {});

// ---------- números da comunidade ----------
const nf = n => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',') + ' mil' : String(n);
sb.from('items').select('downloads').limit(1000).then(({ data }) => {
  if (!data) return;
  $('#statItems').textContent = nf(data.length);
  $('#statDl').textContent = nf(data.reduce((n, r) => n + (r.downloads || 0), 0));
}, () => {});

// ---------- login (Google) ----------
let user = null;
const GOOGLE = '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
function renderAuth() {
  const el = $('#auth');
  if (user) {
    const m = user.user_metadata || {};
    el.innerHTML = `${m.avatar_url ? `<img src="${esc(m.avatar_url)}" alt="" referrerpolicy="no-referrer">` : ''}<span>${esc(m.full_name || m.name || 'Conectado')}</span><button class="btn" id="out">Sair</button>`;
    $('#out').onclick = () => sb.auth.signOut();
  } else {
    el.innerHTML = `<button class="btn google" id="in">${GOOGLE}Entrar com Google</button>`;
    $('#in').onclick = login;
  }
  $('#mineTab').hidden = !user;
  if (!user && type === 'mine') setType('config');
}
function login() { sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }); }
sb.auth.onAuthStateChange((_e, s) => { const changed = (s && s.user && s.user.id) !== (user && user.id); user = s ? s.user : null; renderAuth(); if (changed) reload(); });

// ---------- lista ----------
let type = 'config', page = 0, loading = false, qTimer;
function setType(t) { type = t; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.type === t)); reload(); }
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => setType(b.dataset.type));
$('#q').oninput = () => { clearTimeout(qTimer); qTimer = setTimeout(reload, 300); };
$('#sort').onchange = reload;
$('#more').onclick = () => load(false);
function reload() { page = 0; load(true); }

async function load(reset) {
  if (loading) return; loading = true;
  try {
    let q = sb.from('items').select('id,type,name,description,author,user_id,file_path,icon_path,size,downloads,created_at');
    if (type === 'mine') { if (!user) return; q = q.eq('user_id', user.id); } else q = q.eq('type', type);
    const term = $('#q').value.trim().replace(/[%_,()]/g, ' ');
    if (term) q = q.or(`name.ilike.%${term}%,author.ilike.%${term}%`);
    q = $('#sort').value === 'top' ? q.order('downloads', { ascending: false }).order('created_at', { ascending: false }) : q.order('created_at', { ascending: false });
    const { data, error } = await q.range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw error;
    const grid = $('#grid');
    if (reset) grid.innerHTML = '';
    data.forEach(it => grid.appendChild(card(it)));
    page++;
    $('#more').hidden = data.length < PAGE;
    $('#empty').hidden = grid.children.length > 0;
  } catch (e) {
    toast('Não deu para carregar a comunidade: ' + (e.message || e));
  } finally { loading = false; }
}

const GEAR = '<svg viewBox="0 0 24 24"><path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
const GRID = '<svg viewBox="0 0 24 24"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>';
const DL = '<svg viewBox="0 0 24 24"><path d="M12 4v12M6 10l6 6 6-6M5 20h14"/></svg>';
function card(it) {
  const el = document.createElement('div');
  el.className = 'card';
  const mine = user && it.user_id === user.id;
  const ic = it.icon_path ? esc(pub(it.icon_path)) : null;
  const cover = ic ? `<div class="bg" style="background-image:url('${ic}')"></div><img class="ph" src="${ic}" alt="" loading="lazy">`
    : `<div class="glyph">${it.type === 'config' ? GEAR : GRID}</div>`;
  el.innerHTML = `<div class="cover">${cover}<span class="tag">${it.type === 'config' ? 'Config' : 'Textura'}</span></div>
    <div class="body"><b title="${esc(it.name)}">${esc(it.name)}</b>
    <div class="by">por ${esc(it.author)}</div>
    <div class="meta"><span>${DL}${it.downloads}</span><span>${fmtSize(it.size)}</span><span>${new Date(it.created_at).toLocaleDateString('pt-BR')}</span></div>
    ${it.description ? `<div class="desc">${esc(it.description)}</div>` : ''}
    <div class="act"><button class="btn primary dl">${DL}Baixar</button>${mine ? '<button class="btn danger del">Apagar</button>' : ''}</div></div>`;
  el.querySelector('.dl').onclick = () => download(it);
  const del = el.querySelector('.del');
  if (del) del.onclick = () => remove(it, el);
  return el;
}

async function download(it) {
  sb.rpc('count_download', { item: it.id }).then(() => {}, () => {});
  const name = it.name.replace(/[^\p{L}\p{N} _.-]/gu, '').trim() || 'item';
  const a = document.createElement('a');
  a.href = pub(it.file_path) + '?download=' + encodeURIComponent(it.type === 'config' ? name + '.json' : 'Aethra - ' + name + '.zip');
  document.body.appendChild(a); a.click(); a.remove();
  toast(it.type === 'config' ? 'Config baixada. No launcher ou no jogo ela aparece direto na aba Comunidade.' : 'Textura baixada. Coloque o .zip na pasta resourcepacks (ou baixe pelo launcher, que já coloca).', 5000);
}

async function remove(it, el) {
  if (!confirm(`Apagar "${it.name}" da comunidade? Não dá para desfazer.`)) return;
  const { error } = await sb.from('items').delete().eq('id', it.id);
  if (error) return toast('Não deu para apagar: ' + error.message);
  await sb.storage.from('community').remove([it.file_path, it.icon_path].filter(Boolean));
  el.remove(); toast('Apagado.');
}

// ---------- publicar ----------
let pubType = 'config';
function setPubType(t) {
  pubType = t;
  document.querySelectorAll('#pubType button').forEach(b => b.classList.toggle('on', b.dataset.type === t));
  $('#pubFile').value = ''; $('#pubFile').accept = t === 'config' ? '.json' : '.zip';
  $('#pubHint').innerHTML = t === 'config'
    ? 'Exporte o .json no jogo (Configs → Minhas → botão de documento) ou no launcher (Comunidade → Publicar). Ele vai para a pasta Downloads.'
    : 'Resource pack .zip de até 39 MB, com <code>pack.mcmeta</code> na raiz. O <code>pack.png</code> vira a capa.';
}
document.querySelectorAll('#pubType button').forEach(b => b.onclick = () => setPubType(b.dataset.type));
$('#pubBtn').onclick = () => {
  if (!user) { toast('Entre com o Google para publicar.'); return login(); }
  $('#pubErr').textContent = ''; $('#pub').showModal();
};
$('#pubCancel').onclick = () => $('#pub').close();
$('#pubFile').onchange = () => { const f = $('#pubFile').files[0]; if (f && !$('#pubName').value) $('#pubName').value = f.name.replace(/\.(json|zip)$/i, '').slice(0, 40); };

$('#pubForm').onsubmit = async ev => {
  ev.preventDefault();
  const btn = $('#pubSend'), err = $('#pubErr');
  err.textContent = ''; btn.disabled = true; btn.textContent = 'Enviando...';
  try {
    const f = $('#pubFile').files[0];
    const name = clean($('#pubName').value, 40), desc = clean($('#pubDesc').value, 300), author = $('#pubAuthor').value.trim();
    if (!f) throw new Error('Escolha o arquivo.');
    if (!name) throw new Error('Dê um nome.');
    if (!/^[A-Za-z0-9_]{1,16}$/.test(author)) throw new Error('Nick inválido (letras, números e _, até 16).');
    if (f.size > MAX) throw new Error('O arquivo passa de 39 MB.');
    const id = crypto.randomUUID(), dir = user.id + '/';
    let blob, size, icon = null, file_path, icon_path = null;
    if (pubType === 'config') {
      const data = checkConfig(JSON.parse(await f.text()));
      blob = new Blob([JSON.stringify({ name, desc, author, ...data })], { type: 'application/json' });
      file_path = dir + id + '.json';
    } else {
      const buf = new Uint8Array(await f.arrayBuffer());
      icon = await checkPack(buf);
      blob = new Blob([buf], { type: 'application/zip' });
      file_path = dir + id + '.zip';
    }
    size = blob.size;
    const up = await sb.storage.from('community').upload(file_path, blob, { contentType: blob.type, upsert: false });
    if (up.error) throw up.error;
    if (icon) {
      icon_path = dir + id + '.png';
      const ui = await sb.storage.from('community').upload(icon_path, new Blob([icon], { type: 'image/png' }), { contentType: 'image/png' });
      if (ui.error) icon_path = null;
    }
    const ins = await sb.from('items').insert({ id, type: pubType, name, description: desc, author, file_path, icon_path, size });
    if (ins.error) { await sb.storage.from('community').remove([file_path, icon_path].filter(Boolean)); throw ins.error; }
    $('#pub').close(); $('#pubForm').reset(); setPubType(pubType);
    toast('Publicado! Já aparece no site, no launcher e no jogo.');
    setType(pubType);
  } catch (e) {
    err.textContent = e instanceof SyntaxError ? 'Esse arquivo não é um JSON válido.' : (e.message || String(e));
  } finally { btn.disabled = false; btn.textContent = 'Publicar'; }
};

const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max);

function checkConfig(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Config inválida.');
  const out = {};
  if (d.hud != null) { if (typeof d.hud !== 'object' || Array.isArray(d.hud)) throw new Error('Config inválida (hud).'); out.hud = d.hud; }
  if (d.mods != null) { if (typeof d.mods !== 'object') throw new Error('Config inválida (mods).'); out.mods = d.mods; }
  if (d.minecraft != null) {
    if (typeof d.minecraft !== 'object' || Array.isArray(d.minecraft)) throw new Error('Config inválida (minecraft).');
    out.minecraft = {};
    for (const [k, v] of Object.entries(d.minecraft)) if (/^[A-Za-z0-9_.]{1,64}$/.test(k) && !SKIP_MC.has(k)) out.minecraft[k] = clean(v, 200);
  }
  if (!out.hud && !out.mods && !out.minecraft) throw new Error('Esse .json não é uma config do Aethra (falta hud, mods ou minecraft).');
  return out;
}

// Lê o diretório central do zip (sem descompactar tudo) e confere o pack; devolve o pack.png se houver.
async function checkPack(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), dec = new TextDecoder();
  if (b.length < 22 || v.getUint32(0, true) !== 0x04034b50) throw new Error('O arquivo não é um .zip.');
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Zip inválido ou corrompido.');
  const count = v.getUint16(eocd + 10, true); let p = v.getUint32(eocd + 16, true), total = 0;
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new Error('Zip inválido ou corrompido.');
    const e = { method: v.getUint16(p + 10, true), csize: v.getUint32(p + 20, true), usize: v.getUint32(p + 24, true), off: v.getUint32(p + 42, true) };
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
    e.name = dec.decode(b.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/');
    p += 46 + nl + xl + cl;
    if (!e.name || e.name.includes('..') || e.name.startsWith('/') || /^[a-z]:/i.test(e.name) || /[\x00-\x1f]/.test(e.name)) throw new Error('O zip tem um caminho inválido: ' + e.name);
    if (!e.name.endsWith('/') && !PACK_EXT.test(e.name)) throw new Error('Arquivo não permitido num resource pack: ' + e.name);
    total += e.usize; entries.push(e);
  }
  if (total > 200 * 1024 * 1024) throw new Error('O pack descompactado passa de 200 MB.');
  const meta = entries.find(e => e.name === 'pack.mcmeta');
  if (!meta) throw new Error('Não é um resource pack: falta o pack.mcmeta na raiz do zip.');
  try { if (!JSON.parse(dec.decode(await read(b, v, meta)).replace(/^﻿/, '')).pack) throw 0; } catch { throw new Error('O pack.mcmeta está inválido.'); }
  const ic = entries.find(e => e.name === 'pack.png' && e.usize < 512 * 1024);
  const png = ic ? await read(b, v, ic).catch(() => null) : null;
  return png && png[0] === 0x89 && png[1] === 0x50 ? png : null;
}
async function read(b, v, e) {
  const h = e.off, start = h + 30 + v.getUint16(h + 26, true) + v.getUint16(h + 28, true), data = b.subarray(start, start + e.csize);
  if (e.method === 0) return data;
  if (e.method !== 8) throw new Error('compressão não suportada');
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}

setPubType('config');
renderAuth();
sb.auth.getSession().then(({ data }) => { user = data.session ? data.session.user : null; renderAuth(); reload(); });
