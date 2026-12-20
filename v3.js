/* Visual do site v3: botão de download com menu, launcher, barras de FPS, fotos dos cosméticos e números.
   Login, comunidade e links de download continuam no app.js. */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var C = window.AETHRA;

  // ---------- Baixar grátis: o botão já escolhe o sistema; a setinha abre Windows / Linux / Android ----------
  var ua = navigator.userAgent, os = /Android/.test(ua) ? 'android' : /Linux/.test(ua) ? 'linux' : 'win';
  var LINK = { win: '#dl', linux: '#dlLinux', android: '#dlAndroid' };
  var NAME = { win: 'Windows', linux: 'Linux', android: 'Android' };
  $('#dlLabel').textContent = 'Baixar grátis';
  $('#dlMain').title = 'Baixar para ' + NAME[os] + ' (clique na setinha para outro sistema)';
  var menu = $('#dlMenu'), caret = $('#dlCaret');
  function setMenu(open) { menu.hidden = !open; caret.setAttribute('aria-expanded', open); }
  $('#dlMain').onclick = function () { $(LINK[os]).click(); };
  caret.onclick = function (e) { e.stopPropagation(); setMenu(menu.hidden); };
  document.addEventListener('click', function (e) { if (!e.target.closest('#dlSplit')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setMenu(false); closeZoom(); } });
  $$('[data-pick]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); $(LINK[a.dataset.pick]).click(); });
  });

  // ---------- por dentro do launcher ----------
  var LS = [
    ['Início', 'img/l-inicio.jpg', 'Tela inicial: escolha a conta, confira as novidades e aperte Iniciar jogo.'],
    ['Explorar', 'img/l-explorar.jpg', 'Mods do Modrinth que funcionam no 1.8.9, com busca, categorias e instalação em um clique.'],
    ['Skins', 'img/l-skins.jpg', 'Suas skins salvas, prévia 3D com cosméticos e busca de skins pelo nick.'],
    ['Mods', 'img/l-mods.jpg', 'Os mods instalados: ligue, desligue ou remova sem abrir pastas.'],
    ['Comunidade', 'img/l-comunidade.jpg', 'Configs e texturas enviadas pelos jogadores, prontas para baixar.'],
    ['Configurações', 'img/l-config.jpg', 'Idioma, memória, Discord e voltar para uma versão anterior.']
  ];
  var lt = $('#lTabs'), li = $('#lImg'), lcur = 0, ltimer;
  LS.forEach(function (s, i) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = s[0];
    b.onclick = function () { lshow(i); clearInterval(ltimer); }; lt.appendChild(b);
    new Image().src = s[1];
  });
  function lshow(i) {
    lcur = i; li.style.opacity = .35;
    setTimeout(function () { li.src = LS[i][1]; li.alt = 'Launcher do Aethra Client — ' + LS[i][0]; li.style.opacity = 1; }, 160);
    $('#lCap').textContent = LS[i][2];
    [].forEach.call(lt.children, function (b, j) { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', j === i); });
  }
  lshow(0);
  ltimer = setInterval(function () { lshow((lcur + 1) % LS.length); }, 5000);

  // ---------- fotos dos cosméticos em tela cheia ----------
  var zoom;
  function closeZoom() { if (zoom) { zoom.remove(); zoom = null; } }
  $$('.cos-tiles figure').forEach(function (f) {
    f.onclick = function () {
      zoom = document.createElement('div'); zoom.className = 'zoom3';
      zoom.innerHTML = '<img src="' + f.querySelector('img').src + '" alt=""><span>' + f.querySelector('figcaption').textContent + '</span>';
      zoom.onclick = closeZoom; document.body.appendChild(zoom);
    };
  });

  // ---------- números: online agora, downloads, cosméticos ----------
  var fmt = function (n) { return n.toLocaleString('pt-BR'); };
  function online() {
    if (!window.supabase || !C) return;
    var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey);
    // o jogo avisa a cada minuto; quem avisou nos últimos 3 minutos está jogando
    sb.from('players').select('name', { count: 'exact', head: true }).gt('updated_at', new Date(Date.now() - 180000).toISOString())
      .then(function (r) { if (r.error || r.count == null) return; $$('.js-online').forEach(function (e) { e.textContent = fmt(r.count); }); }, function () {});
  }
  online(); setInterval(online, 60000);
  if (C) fetch('https://api.github.com/repos/' + C.repo + '/releases?per_page=100').then(function (r) { return r.ok ? r.json() : null; }).then(function (rs) {
    if (!rs) return;
    var n = 0; rs.forEach(function (r) { (r.assets || []).forEach(function (a) { n += a.download_count || 0; }); });
    $('#numDl').textContent = fmt(n) + '+';
  }).catch(function () {});
  fetch('painel/cosmetics.json').then(function (r) { return r.json(); }).then(function (l) { $('#numCos').textContent = l.length + '+'; }).catch(function () {});

  // ---------- aparecer ao rolar + barras de FPS ----------
  var targets = $$('.sec3 > *, .duo3 > *, .nums3 > div, .end3 > *, .faq details, .cos-tiles figure');
  targets.forEach(function (el) { el.classList.add('rv'); });
  function bars() { $$('.fbar i').forEach(function (i) { i.style.width = i.dataset.w + '%'; }); }
  if (!('IntersectionObserver' in window)) { targets.forEach(function (el) { el.classList.add('in'); }); bars(); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in'); io.unobserve(e.target);
      if (e.target.classList.contains('fpscard')) setTimeout(bars, 250);
    });
  }, { threshold: .12 });
  targets.forEach(function (el, i) { el.style.transitionDelay = (i % 3) * 70 + 'ms'; io.observe(el); });
})();
