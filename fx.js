/* Visual do site: botão de download, carrosséis, mods, gráficos e animações.
   Não mexe em login, upload nem Supabase (isso fica no app.js). */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };

  // ---------- botão de download com menu ----------
  var ua = navigator.userAgent, os = /Android/.test(ua) ? 'android' : /Linux/.test(ua) ? 'linux' : 'win';
  var LBL = { win: 'Baixar para Windows (x64)', linux: 'Baixar para Linux (x64)', android: 'Baixar para Android (Beta)' };
  var LINK = { win: '#dl', linux: '#dlLinux', android: '#dlAndroid' };
  $('#dlLabel').textContent = LBL[os];
  var menu = $('#dlMenu'), caret = $('#dlCaret');
  function setMenu(open) { menu.hidden = !open; caret.setAttribute('aria-expanded', open); }
  $('#dlMain').onclick = function () { $(LINK[os]).click(); };
  caret.onclick = function (e) { e.stopPropagation(); setMenu(menu.hidden); };
  document.addEventListener('click', function (e) { if (!e.target.closest('#dlSplit')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  [].forEach.call(document.querySelectorAll('[data-pick]'), function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); $(LINK[a.dataset.pick]).click(); });
  });

  // ---------- imagem do topo endireita ao rolar ----------
  var hs = $('.hero-shot');
  function hero() { if (hs) hs.classList.toggle('flat', window.scrollY > 120); }

  // ---------- carrossel de recursos (prints do client) ----------
  var IC = {
    ui: 'M5 4h14v12H5zM9 20h6M12 16v4',
    menu: 'M4 6h16M4 12h16M4 18h10',
    bg: 'M3 5h18v14H3zM3 15l5-5 4 4 3-3 6 6',
    hud: 'M4 5h16v14H4zM7 9h4M7 12h2M15 15h2',
    opt: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6',
    vid: 'M3 6h13v12H3zM16 10l5-3v10l-5-3',
    color: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-1-.8-1.4-.8-2.3 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.6-9-7.6z'
  };
  var SLIDES = [
    { tab: 'Interface', ic: IC.ui, img: 'img/mods.jpg', t: 'Bonito', d: 'O menu de mods (RSHIFT) mostra os 59 mods em cards, com busca, favoritos e categorias. Um clique liga, a engrenagem abre as opções.' },
    { tab: 'Menu inicial', ic: IC.menu, img: 'img/menu.jpg', t: 'Organizado', d: 'Tela inicial com jogo rápido nos seus servidores salvos, o seu boneco ao lado e uma central com tudo do client: mods, HUD, skin, configs e texturas.' },
    { tab: 'Fundos', ic: IC.bg, img: 'img/fundos.jpg', t: 'Seu fundo', d: 'Panorama animado, imagem parada ou em movimento, com efeito de profundidade que segue o mouse. Coloque suas imagens na pasta Fundos_png e escolha.' },
    { tab: 'HUD', ic: IC.hud, img: 'img/hud.jpg', t: 'Na medida', d: 'FPS, CPS, Keystrokes, armadura, poções e mais 19 módulos de HUD. Arraste e redimensione no editor e veja na hora como fica.' },
    { tab: 'Opções dos mods', ic: IC.opt, img: 'img/opcoes.jpg', t: 'Detalhado', d: 'Cada mod tem a sua tela de opções com prévia ao vivo. Na mira, por exemplo: formato, cor, contorno, miras salvas com nome e código para copiar e colar.' },
    { tab: 'Vídeo', ic: IC.vid, img: 'img/video.jpg', t: 'Claro', d: 'Configurações de vídeo reorganizadas em Geral, Qualidade, Desempenho e Avançado, com explicação de cada opção ao passar o mouse.' },
    { tab: 'Cores', ic: IC.color, img: 'img/cores.jpg', t: 'Com clima', d: 'Filtros de cor para o jogo inteiro: preto e branco, noturno, roxo, vívido, cinemático e ajustes de gama e matiz.' }
  ];
  var track = $('#scTrack'), tabs = $('#scTabs'), cur = 0, timer;
  SLIDES.forEach(function (s, i) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab');
    b.innerHTML = svg(s.ic) + s.tab; b.onclick = function () { go(i, true); }; tabs.appendChild(b);
    var el = document.createElement('div'); el.className = 'sc-slide hide';
    el.innerHTML = '<img src="' + s.img + '" alt="' + s.tab + ' do Aethra Client" loading="lazy" width="1600" height="900">';
    el.onclick = function () { if (i !== cur) go(i, true); }; track.appendChild(el);
  });
  function go(i, user) {
    var n = SLIDES.length; cur = (i + n) % n;
    [].forEach.call(track.children, function (el, j) {
      el.className = 'sc-slide ' + (j === cur ? 'cur' : j === (cur + n - 1) % n ? 'prev' : j === (cur + 1) % n ? 'next' : 'hide');
    });
    [].forEach.call(tabs.children, function (b, j) { b.classList.toggle('on', j === cur); b.setAttribute('aria-selected', j === cur); });
    $('#scTitle').textContent = SLIDES[cur].t; $('#scDesc').textContent = SLIDES[cur].d;
    if (user) restart();
  }
  function restart() { clearInterval(timer); if (!reduce) timer = setInterval(function () { go(cur + 1); }, 7000); }
  $('#scPrev').onclick = function () { go(cur - 1, true); };
  $('#scNext').onclick = function () { go(cur + 1, true); };
  go(0); restart();

  // ---------- mods de verdade (lista do client) ----------
  var CAT = {
    COMBATE: { n: 'Combate', g: 'linear-gradient(135deg,#ff6b8b,#e0335c)', s: 'rgba(224,51,92,.7)', ic: 'M13 2 4 14h7l-1 8 9-12h-7z' },
    HUD: { n: 'HUD', g: 'linear-gradient(135deg,#a78bfa,#7c3aed)', s: 'rgba(124,58,237,.7)', ic: 'M4 5h16v11H4zM8 20h8M12 16v4' },
    VISUAL: { n: 'Visual', g: 'linear-gradient(135deg,#5ed1ff,#2b7fff)', s: 'rgba(43,127,255,.7)', ic: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' },
    UTILIDADE: { n: 'Utilidade', g: 'linear-gradient(135deg,#ffc16b,#f0862e)', s: 'rgba(240,134,46,.7)', ic: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.3-.6-.6-2.3z' },
    DESEMPENHO: { n: 'Desempenho', g: 'linear-gradient(135deg,#5eead4,#10b981)', s: 'rgba(16,185,129,.7)', ic: 'M12 3a9 9 0 1 0 9 9M12 12l5-5' }
  };
  var MODS = {
    COMBATE: ['No Hit Delay', 'Bug Mouse Fix', 'Smart Drag', 'Toggle Sprint', 'Hit Color', 'No Damage Shake', 'Snap Tap', 'Scroll Lock'],
    HUD: ['FPS', 'CPS', 'Ping', 'Keystrokes', 'Armor HUD', 'Potion HUD', 'Coordinates', 'Compass', 'Time Clock', 'Server Info', 'Memória', 'BPS', 'Reach Display', 'Combo Counter', 'Target HUD', 'Item Counter', 'Watermark', 'Dia', 'Bioma', 'Nível de Luz', 'Jogadores Online', 'Pack Display', 'Pot Counter', 'Chat (posição)'],
    VISUAL: ['Animações 1.7', 'Crosshair', 'Zoom', 'Freelook', 'FullBright', 'Block Overlay', 'Contorno na Mão', 'Hitboxes', 'Colors', 'Item Size', 'Nametags', 'Partículas de Golpe', 'Cor do Encantamento', 'Scoreboard', 'Time Changer', 'Sem Chuva', 'Fog Control', 'FOV Estático', 'Ping no Tab'],
    UTILIDADE: ['Fast Place', 'Chat', 'Auto GG', 'Auto Text', 'Auto Login'],
    DESEMPENHO: ['Entity Culling', 'Limitar Partículas', 'FPS em 2º plano']
  };
  var all = [];
  Object.keys(MODS).forEach(function (c) { MODS[c].forEach(function (m) { all.push([m, c]); }); });
  // mistura as categorias para o carrossel não ficar em blocos
  var mixed = []; for (var k = 0; k < 24; k++) Object.keys(MODS).forEach(function (c) { if (MODS[c][k]) mixed.push([MODS[c][k], c]); });
  function card(m) { var c = CAT[m[1]]; return '<div class="mc" style="--g:' + c.g + ';--gs:' + c.s + '"><div class="ic"><i>' + svg(c.ic) + '</i></div><b>' + m[0] + '</b></div>'; }
  var half = Math.ceil(mixed.length / 2), r1 = mixed.slice(0, half), r2 = mixed.slice(half);
  $('#mq1').innerHTML = r1.concat(r1).map(card).join('');
  $('#mq2').innerHTML = r2.concat(r2).map(card).join('');
  $('#catRow').innerHTML = Object.keys(MODS).map(function (c) { return '<span>' + CAT[c].n + '<b>' + MODS[c].length + '</b></span>'; }).join('') + '<span>Total<b>' + all.length + '</b></span>';

  // ---------- teste de FPS por mod (medições reais do AutoTest) ----------
  var BENCH = [ // [mod, categoria, FPS desligado, FPS ligado] — média de duas medições
    ['No Hit Delay', 'COMBATE', 1750, 1851], ['Fast Place', 'UTILIDADE', 1710, 1614], ['Smart Drag', 'COMBATE', 1591, 1582],
    ['Bug Mouse Fix', 'COMBATE', 1499, 1468], ['Toggle Sprint', 'COMBATE', 1469, 1394], ['FPS', 'HUD', 1845, 1770],
    ['CPS', 'HUD', 1724, 1641], ['Ping', 'HUD', 1640, 1625], ['FullBright', 'VISUAL', 1607, 1582],
    ['Zoom', 'VISUAL', 1555, 1508], ['Contorno na Mão', 'VISUAL', 1408, 1464], ['Scoreboard', 'VISUAL', 1541, 1508]
  ];
  var MAX = 1900, fmt = function (n) { return n.toLocaleString('pt-BR'); };
  $('#bench').innerHTML = BENCH.map(function (b) {
    var c = CAT[b[1]], d = Math.round((b[3] - b[2]) / b[2] * 100);
    return '<div class="bc"><h4><i style="--g:' + c.g + '">' + svg(c.ic) + '</i>' + b[0] + '</h4>' +
      '<div class="bb"><span>Desligado</span><div class="tr"><i data-w="' + (b[2] / MAX * 100) + '"></i></div><em>' + fmt(b[2]) + ' FPS</em></div>' +
      '<div class="bb on"><span>Ligado</span><div class="tr"><i data-w="' + (b[3] / MAX * 100) + '"></i></div><em>' + fmt(b[3]) + ' FPS</em></div>' +
      '<div class="dif">' + (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d) + '% (dentro da variação normal)</div></div>';
  }).join('');

  // ---------- launcher ----------
  var LS = [
    ['Início', 'img/l-inicio.jpg', 'Tela inicial: escolha a conta, confira as novidades e aperte Iniciar jogo.'],
    ['Explorar', 'img/l-explorar.jpg', 'Mods do Modrinth que funcionam no 1.8.9 com Fabric, com busca, categorias e instalação em um clique.'],
    ['Skins', 'img/l-skins.jpg', 'Suas skins salvas, prévia 3D com cosméticos e busca de skins pelo nick.'],
    ['Mods', 'img/l-mods.jpg', 'Os mods instalados: ligue, desligue ou remova sem abrir pastas.'],
    ['Comunidade', 'img/l-comunidade.jpg', 'Configs e texturas enviadas pelos jogadores, prontas para baixar.'],
    ['Configurações', 'img/l-config.jpg', 'Idioma, memória, comportamento do launcher, Discord e voltar para uma versão anterior.']
  ];
  var lt = $('#lTabs'), li = $('#lImg');
  LS.forEach(function (s, i) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = s[0];
    b.onclick = function () { lshow(i); }; lt.appendChild(b);
    new Image().src = s[1];
  });
  function lshow(i) {
    li.style.opacity = 0;
    setTimeout(function () { li.src = LS[i][1]; li.alt = 'Launcher do Aethra Client: ' + LS[i][0]; li.style.opacity = 1; }, 160);
    $('#lName').textContent = 'Aethra Client — ' + LS[i][0]; $('#lCap').textContent = LS[i][2];
    [].forEach.call(lt.children, function (b, j) { b.classList.toggle('on', j === i); });
  }
  lshow(0);

  // ---------- animações ao rolar ----------
  var targets = document.querySelectorAll('.sec-title, .trio article, .duo article, .bc, .vs3, .perf-stats, .l-frame, .cos-grid figure, .cos-count, .codecta2, .sec-head, .steps > div, .faq details');
  function count(el) {
    var to = +el.dataset.count, t0 = performance.now();
    (function f(t) { var p = Math.min(1, (t - t0) / 1200); el.textContent = '~' + fmt(Math.round(to * (1 - Math.pow(1 - p, 3)))) + ' FPS'; if (p < 1) requestAnimationFrame(f); })(t0);
  }
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in'); io.unobserve(e.target);
        [].forEach.call(e.target.querySelectorAll('.tr i'), function (i) { i.style.width = i.dataset.w + '%'; });
        [].forEach.call(e.target.querySelectorAll('[data-count]'), count);
      });
    }, { threshold: 0.15 });
    [].forEach.call(targets, function (el, i) { el.classList.add('rv'); el.style.setProperty('--d', (i % 3) * 80 + 'ms'); io.observe(el); });
  } else {
    [].forEach.call(document.querySelectorAll('.tr i'), function (i) { i.style.width = i.dataset.w + '%'; });
  }

  // brilho que segue o mouse nos cards da comunidade
  document.addEventListener('pointermove', function (e) {
    var c = e.target.closest && e.target.closest('.card, .steps > div');
    if (!c) return; var r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  var top = $('.top');
  function onScroll() { if (top) top.classList.toggle('scrolled', window.scrollY > 8); hero(); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
