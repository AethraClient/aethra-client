// Visualizador 3D do jogador (aba Skins): WebGL puro, sem bibliotecas.
// Arraste para girar 360°, roda do mouse para aproximar, duplo clique para voltar à frente.
// Desenha a skin (as duas camadas, modelo clássico ou fino, skins 64x64 e 64x32), a capa, a bandana,
// as asas e os efeitos (partículas) do Aethra. As contas da bandana, das asas e dos efeitos são as mesmas do
// mod (render/CosmeticsFeature.java e render/Effects.java), então o preview mostra o que aparece no jogo.
// Unidades: pixels da skin; pés em y=0, cabeça em y=32, frente do jogador para +z, direita do jogador em -x.
(function () {
  'use strict';

  // ---------- matrizes 4x4 (coluna maior, como no OpenGL) ----------
  const M = {
    id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
      return o;
    },
    t: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
    s: (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]),
    rx(d) { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
    ry(d) { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
    rz(d) { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    pt: (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]],
    dir: (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z],
  };
  const chain = (...ms) => ms.reduce((a, b) => M.mul(a, b));
  // espaço do modelo do Minecraft (y para baixo, frente em -z) -> nosso espaço
  const MC = M.s(1, -1, -1);

  // ---------- efeitos (iguais ao render/Effects.java) ----------
  const h = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const fr = v => v - Math.floor(v);
  // Devolve [x, y, z, tamanho, r, g, b, alpha, sprite] ou null quando acabou.
  function fxParticle(fx, i, t) {
    const PI = Math.PI;
    switch (fx) {
      case 'effect_chamas': {
        if (i >= 48) return null;
        const a = fr(t / 1.1 + h(i, 1)), ang = h(i, 2) * 2 * PI + a * 1.8, r = (4.5 + h(i, 3) * 3) * (1 - a * 0.5);
        return [Math.cos(ang) * r, a * 22 + h(i, 4) * 2, Math.sin(ang) * r, (1 - a) * 3.6 + 0.8, 0.75 + 0.25 * a, 0.35 - 0.05 * a, 1 - 0.2 * a, Math.sin(a * PI) * 0.9, 0];
      }
      case 'effect_aura': {
        if (i >= 30) return null;
        const orb = Math.floor(i / 10), k = i % 10, tt = t - k * 0.045, ph = tt * 1.6 + orb * 2 * PI / 3;
        const c = [[0.70, 0.40, 1.0], [0.45, 0.55, 1.0], [0.95, 0.45, 1.0]][orb];
        return [Math.cos(ph) * 10, 14 + Math.sin(tt * 2 + orb * 2.1) * 6, Math.sin(ph) * 10, (1 - k / 10) * 3.2 + 0.4, c[0], c[1], c[2], (1 - k / 10) * 0.95, 0];
      }
      case 'effect_hidra': {
        if (i >= 42) return null;
        const hx = Math.floor(i / 14), k = i % 14, a = fr(t * 0.45 + k / 14), ang = a * 2 * PI * 1.5 + hx * 2 * PI / 3 + t * 1.2, r = 9 - a * 3;
        const c = [[0.66, 0.33, 1.0], [0.2, 0.85, 1.0], [1.0, 0.25, 0.4]][hx];
        return [Math.cos(ang) * r, a * 30, Math.sin(ang) * r, 2.4 * (1 - a) + 0.8, c[0], c[1], c[2], Math.sin(a * PI), 0];
      }
      case 'effect_brasas': {
        if (i >= 36) return null;
        const a = fr(t / 2.2 + h(i, 1)), fl = 0.6 + 0.4 * Math.sin(t * 20 + i * 3);
        return [(h(i, 2) - 0.5) * 12 + Math.sin(t * 3 + i) * 1.2, h(i, 4) * 8 + a * 26, (h(i, 3) - 0.5) * 8 + Math.cos(t * 2.5 + i) * 1.2, 1.2 + h(i, 5) * 1.2, 1, 0.55 + 0.35 * h(i, 5), 0.15, Math.sin(a * PI) * fl, 0];
      }
      case 'effect_neve': {
        if (i >= 44) return null;
        const a = fr(t / 3 + h(i, 1)), ang = h(i, 2) * 2 * PI, r = 3 + h(i, 3) * 10;
        return [Math.cos(ang) * r + Math.sin(t * 1.5 + i) * 1.5, 36 - a * 38, Math.sin(ang) * r + Math.cos(t * 1.3 + i) * 1.5, 1 + h(i, 4) * 1.4, 0.9, 0.95, 1, Math.min(1, (1 - a) * 4) * Math.min(1, a * 6) * 0.9, 0];
      }
      case 'effect_estrelas': {
        if (i >= 30) return null;
        const u = t / 1.6 + h(i, 1), a = fr(u), s = i + Math.floor(u) * 31, gold = i % 2 === 0;
        return [(h(s, 2) - 0.5) * 20, h(s, 3) * 32, (h(s, 4) - 0.5) * 14, Math.sin(a * PI) * 3.4, gold ? 1 : 0.85, gold ? 0.92 : 0.7, gold ? 0.6 : 1, Math.sin(a * PI), 1];
      }
      case 'effect_bubble': {
        if (i >= 36) return null;
        const a = fr(t / 2.6 + h(i, 1)), ang = h(i, 2) * 2 * PI + t * 0.4, r = 5 + h(i, 3) * 7, pop = a > 0.9 ? (a - 0.9) * 10 : 0;
        return [Math.cos(ang) * r + Math.sin(t * 2.2 + i) * 1.2, a * 34, Math.sin(ang) * r + Math.cos(t * 1.9 + i) * 1.2, (1.4 + h(i, 4) * 1.8) * (1 + pop * 0.6), 0.45 + 0.2 * h(i, 5), 0.78, 1, Math.min(1, a * 8) * (1 - pop) * 0.95, 4];
      }
      case 'effect_blossom': {
        if (i >= 40) return null;
        const a = fr(t / 4.5 + h(i, 1)), ang = h(i, 2) * 2 * PI + t * 0.35 + a * 2.2, r = 7 + h(i, 3) * 6;
        const c = [[1, 0.62, 0.82], [0.62, 0.85, 1], [0.88, 0.88, 0.92]][i % 3];
        return [Math.cos(ang) * r + Math.sin(t * 2.3 + i * 1.7) * 1.6, 34 - a * 36 + Math.sin(t * 1.7 + i), Math.sin(ang) * r, 3.0 + h(i, 4) * 1.8, c[0], c[1], c[2], Math.min(1, (1 - a) * 4) * Math.min(1, a * 5) * 0.95, 5];
      }
      case 'effect_dragon': {
        // no jogo o corpo é sólido (render/Dragon.java); aqui ele é feito de pontos com o mesmo caminho
        const R = s => 13 + Math.sin(s * 1.5) * 1.5, Y = s => 17 + Math.sin(s * 2) * 4.5, s0 = t * 1.1;
        if (i < 18) {
          const a = fr(t * 0.9 + h(i, 1)), sp = s0 - 0.3 - h(i, 2) * 3.4;
          return [Math.cos(sp) * R(sp) + (h(i, 3) - 0.5) * 2, Y(sp) + a * 3, Math.sin(sp) * R(sp) + (h(i, 4) - 0.5) * 2, (1 - a) * 1.7 + 0.2, 1, 0.8, 0.3, Math.sin(a * PI), i % 3 === 0 ? 1 : 0];
        }
        const j = i - 18;
        if (j < 24) { const sp = s0 + 0.05 - j * 0.17, w = j === 0 ? 4.2 : j < 4 ? 2.4 : 2.9 * (1 - (j - 4) / 20 * 0.78);
          return [Math.cos(sp) * R(sp), Y(sp), Math.sin(sp) * R(sp), w * 1.25, 0.9, 0.12, 0.08, 1, 3]; }
        if (j < 46) { const k = j - 23, sp = s0 - k * 0.17, w = k < 4 ? 2.4 : 2.9 * (1 - (k - 4) / 20 * 0.78);
          return [Math.cos(sp) * R(sp), Y(sp) + w * 0.55 + 0.6, Math.sin(sp) * R(sp), 1.1, 1, 0.8, 0.2, 0.9, 1]; }
        return null;
      }
    }
    return null;
  }

  // ---------- texturas geradas ----------
  function canvas(w, hh, draw) { const c = document.createElement('canvas'); c.width = w; c.height = hh; draw(c.getContext('2d')); return c; }
  // Manequim (quando não há skin): cinza-arroxeado com rosto simples.
  const MANNEQUIN = canvas(64, 64, g => {
    const box = (u, v, w, hh, d, top, side, front) => {
      g.fillStyle = top; g.fillRect(u + d, v, w * 2, d);
      g.fillStyle = side; g.fillRect(u, v + d, d, hh); g.fillRect(u + d + w, v + d, d, hh);
      g.fillStyle = front; g.fillRect(u + d, v + d, w, hh); g.fillRect(u + d * 2 + w, v + d, w, hh);
    };
    box(0, 0, 8, 8, 8, '#8f86a6', '#7b7392', '#9a91b1');
    g.fillStyle = '#2c2540'; g.fillRect(10, 11, 1, 2); g.fillRect(13, 11, 1, 2); // olhos
    box(16, 16, 8, 12, 4, '#6f6688', '#5f5778', '#776e92');
    box(40, 16, 4, 12, 4, '#857c9e', '#6f6688', '#8a81a3');
    box(32, 48, 4, 12, 4, '#857c9e', '#6f6688', '#8a81a3');
    box(0, 16, 4, 12, 4, '#4d4566', '#433c5a', '#544b70');
    box(16, 48, 4, 12, 4, '#4d4566', '#433c5a', '#544b70');
  });
  // Plataforma: círculo de runas com brilho roxo debaixo dos pés.
  const PEDESTAL = canvas(256, 256, g => {
    const c = 128;
    let z = g.createRadialGradient(c, c, 0, c, c, 128);
    z.addColorStop(0, 'rgba(150,70,255,.55)'); z.addColorStop(0.45, 'rgba(110,40,220,.22)'); z.addColorStop(1, 'rgba(80,20,180,0)');
    g.fillStyle = z; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(200,160,255,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(c, c, 92, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(200,160,255,.45)'; g.lineWidth = 1; g.beginPath(); g.arc(c, c, 80, 0, 7); g.stroke();
    g.fillStyle = 'rgba(220,190,255,.75)';
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; g.save(); g.translate(c + Math.cos(a) * 86, c + Math.sin(a) * 86); g.rotate(a); g.fillRect(-1, -3, 2, 6); if (i % 3 === 0) g.fillRect(-3, -1, 6, 2); g.restore(); }
    g.strokeStyle = 'rgba(200,160,255,.35)'; g.beginPath();
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; g.lineTo(c + Math.cos(a) * 80, c + Math.sin(a) * 80); }
    g.closePath(); g.stroke();
    z = g.createRadialGradient(c, c, 0, c, c, 40); z.addColorStop(0, 'rgba(0,0,0,.45)'); z.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = z; g.fillRect(0, 0, 256, 256);
  });
  const SPRITES = canvas(256, 32, g => {
    auraSprites(g);
    let z = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    [[0, 'rgba(255,255,255,1)'], [0.33, 'rgba(255,255,255,.55)'], [0.66, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']].forEach(([o, c]) => z.addColorStop(o, c));
    g.fillStyle = z; g.fillRect(0, 0, 32, 32);
    z = g.createRadialGradient(48, 16, 0, 48, 16, 14); z.addColorStop(0, 'rgba(255,255,255,.55)'); z.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = z; g.fillRect(32, 0, 32, 32);
    g.save(); g.translate(48, 16); g.fillStyle = '#fff'; g.beginPath();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); g.lineTo(Math.cos(a + Math.PI / 4) * 2.6, Math.sin(a + Math.PI / 4) * 2.6); }
    g.closePath(); g.fill(); g.restore();
    g.save(); g.translate(80, 17); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 4; g.beginPath();
    g.moveTo(0, 10); g.bezierCurveTo(-14, 1, -11, -11, 0, -4); g.bezierCurveTo(11, -11, 14, 1, 0, 10); g.fill(); g.restore();
    z = g.createRadialGradient(112, 16, 0, 112, 16, 9); [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']].forEach(([o, c]) => z.addColorStop(o, c));
    g.fillStyle = z; g.fillRect(96, 0, 32, 32);
  });

  // bolha (sprite 4) e pena (sprite 5) das auras: mesmo desenho do tools/make-cosmetics.js
  function auraSprites(g) {
      // bolha em pixel art: anel com brilho no canto
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16), hl = Math.hypot(x + 0.5 - 11, y + 0.5 - 10);
        const a = hl < 2.6 ? 1 : d > 10.5 && d < 13.5 ? 1 : d <= 10.5 ? 0.16 : 0;
        if (a) { g.fillStyle = 'rgba(255,255,255,' + a + ')'; g.fillRect(128 + x, y, 1, 1); }
      }
      // pena: elipse inclinada com a haste vazada
      g.save(); g.translate(176, 16); g.rotate(-Math.PI / 4);
      const z = g.createLinearGradient(-14, 0, 14, 0); z.addColorStop(0, 'rgba(255,255,255,.35)'); z.addColorStop(0.35, '#fff'); z.addColorStop(1, 'rgba(255,255,255,.9)');
      g.fillStyle = z; g.beginPath(); g.ellipse(0, 0, 14, 5.5, 0, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'destination-out';
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-14, 0); g.lineTo(13, 0); g.stroke();
      for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 3.2, 0); g.lineTo(i * 3.2 + 3, 5.5); g.moveTo(i * 3.2, 0); g.lineTo(i * 3.2 + 3, -5.5); g.lineWidth = 0.6; g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); }
      g.restore();
    }

  // ---------- efeitos de kill (mesma fórmula do render/KillFx.java) ----------
  // Partícula i do emissor e no tempo t (s) desde a kill: [x, y, z (blocos, y para cima), tamanho, r, g, b, alpha, sprite] ou null.
  function killParticle(e, i, t) {
    const L = e.life, sp = e.spread || 0, d = h(i, 7) * sp, u = t - (e.t0 || 0) - d, a = u / Math.max(0.05, L - sp);
    if (u < 0 || a >= 1) return null;
    const c = e.c[i % e.c.length], S = e.s || 0.3, R = e.r || 1, Y = e.y || 0, eo = 1 - (1 - a) * (1 - a), PI = Math.PI;
    let x = 0, y = Y, z = 0, size = S, al = 1;
    switch (e.p) {
      case 'burst': {
        const th = h(i, 1) * 2 * PI, ph = Math.acos(2 * h(i, 2) - 1), dist = R * (0.55 + 0.45 * h(i, 3)) * (e.inward ? 1 - eo : eo);
        x = Math.sin(ph) * Math.cos(th) * dist; y = Y + Math.cos(ph) * dist - (e.g || 0) * a * a; z = Math.sin(ph) * Math.sin(th) * dist;
        size = S * (1 - a * 0.6) * (0.7 + 0.6 * h(i, 4)); al = Math.pow(1 - a, 1.5); break;
      }
      case 'ring': { const an = 2 * PI * i / e.n + (e.ph || 0), rr = R * eo; x = Math.cos(an) * rr; z = Math.sin(an) * rr; y = Y + (e.h || 0) * a; size = S * (1 - a * 0.5); al = 1 - a; break; }
      case 'rise': {
        const an = 2 * PI * i / e.n + a * (e.turns === undefined ? 1 : e.turns) * 2 * PI + (e.ph || 0), rr = R * (1 - a * (e.taper === undefined ? 0.5 : e.taper));
        x = Math.cos(an) * rr; z = Math.sin(an) * rr; y = Y + a * (e.h || 2); size = S * (1 - a * 0.6); al = Math.sin(PI * a); break;
      }
      case 'fall': {
        const th = h(i, 1) * 2 * PI, v = (e.v || 3) * (0.4 + 0.6 * h(i, 2)), vy = (e.v || 3) * (0.6 + 0.8 * h(i, 3)), tt = a * L;
        x = Math.cos(th) * v * tt * 0.5; z = Math.sin(th) * v * tt * 0.5; y = Math.max(0.02, Y + vy * tt - 0.5 * (e.g || 10) * tt * tt);
        size = S * (0.7 + 0.6 * h(i, 4)); al = 1 - a; break;
      }
      case 'column': {
        const an = h(i, 2) * 2 * PI, rr = R * h(i, 3);
        x = Math.cos(an) * rr; z = Math.sin(an) * rr; y = Y + h(i, 1) * (e.h || 3) + a * (e.v || 0);
        size = S * (0.6 + 0.8 * h(i, 4)); al = Math.sin(PI * a) * (0.5 + 0.5 * h(i, 5)); break;
      }
      case 'flash': size = S * (0.35 + eo * 0.65); al = (1 - a) * (1 - a); break;
      case 'bolt': {
        const seg = 8, f = i / Math.max(1, e.n - 1), kf = f * seg, k = Math.floor(kf), fr = kf - k, sd = (e.seed || 0) * 13, W = e.w || 1.2;
        const J = (q, m) => (q <= 0 || q >= seg) ? 0 : (h(q + sd, m) - 0.5) * W;
        x = J(k, 3) + (J(k + 1, 3) - J(k, 3)) * fr; z = J(k, 5) + (J(k + 1, 5) - J(k, 5)) * fr; y = (e.h || 8) * (1 - f);
        size = S * (f > 0.92 ? 1.6 : 1); al = a < 0.12 ? 1 : a < 0.5 ? (0.5 + 0.5 * Math.sin(a * 60)) * (1 - a) : (1 - a) * 0.6; break;
      }
      default: return null;
    }
    return [x + (e.ox || 0), y, z + (e.oz || 0), size, c[0], c[1], c[2], al, e.sp || 0];
  }

  // ---------- geometria ----------
  // Lote de triângulos: posição(3) uv(2) normal(3) cor(4) = 12 floats por vértice.
  class Batch {
    constructor() { this.v = []; }
    clear() { this.v.length = 0; }
    vert(p, u, v, n, c) { this.v.push(p[0], p[1], p[2], u, v, n[0], n[1], n[2], c[0], c[1], c[2], c[3]); }
    // quad de 4 cantos já transformados (cima-esq, cima-dir, baixo-dir, baixo-esq, vistos de fora)
    quad(a, b, c, d, uv, n, col) {
      const [u0, v0, u1, v1] = uv;
      this.vert(a, u0, v0, n, col); this.vert(d, u0, v1, n, col); this.vert(c, u1, v1, n, col);
      this.vert(a, u0, v0, n, col); this.vert(c, u1, v1, n, col); this.vert(b, u1, v0, n, col);
    }
  }
  const WHITE = [1, 1, 1, 1];

  // Caixa com UV no padrão do Minecraft: (u,v) = canto da caixa na textura, w/h/d em pixels.
  function box(batch, m, x0, y0, z0, w, hh, d, u, v, tw, th, inflate, mirror) {
    const g = inflate || 0;
    const X0 = x0 - g, X1 = x0 + w + g, Y0 = y0 - g, Y1 = y0 + hh + g, Z0 = z0 - g, Z1 = z0 + d + g;
    const P = (x, y, z) => M.pt(m, x, y, z), N = (x, y, z) => M.dir(m, x, y, z);
    const r = (a, b, c, e) => mirror ? [c / tw, b / th, a / tw, e / th] : [a / tw, b / th, c / tw, e / th]; // espelhado: troca o u
    const right = [u, v + d, u + d, v + d + hh], left = [u + d + w, v + d, u + 2 * d + w, v + d + hh];
    const sides = mirror ? [left, right] : [right, left];
    // frente (+z)
    batch.quad(P(X0, Y1, Z1), P(X1, Y1, Z1), P(X1, Y0, Z1), P(X0, Y0, Z1), r(u + d, v + d, u + d + w, v + d + hh), N(0, 0, 1), WHITE);
    // costas (-z)
    batch.quad(P(X1, Y1, Z0), P(X0, Y1, Z0), P(X0, Y0, Z0), P(X1, Y0, Z0), r(u + 2 * d + w, v + d, u + 2 * d + 2 * w, v + d + hh), N(0, 0, -1), WHITE);
    // lado direito do jogador (-x)
    batch.quad(P(X0, Y1, Z0), P(X0, Y1, Z1), P(X0, Y0, Z1), P(X0, Y0, Z0), r(...sides[0]), N(-1, 0, 0), WHITE);
    // lado esquerdo do jogador (+x)
    batch.quad(P(X1, Y1, Z1), P(X1, Y1, Z0), P(X1, Y0, Z0), P(X1, Y0, Z1), r(...sides[1]), N(1, 0, 0), WHITE);
    // topo e base
    batch.quad(P(X0, Y1, Z0), P(X1, Y1, Z0), P(X1, Y1, Z1), P(X0, Y1, Z1), r(u + d, v, u + d + w, v + d), N(0, 1, 0), WHITE);
    batch.quad(P(X0, Y0, Z1), P(X1, Y0, Z1), P(X1, Y0, Z0), P(X0, Y0, Z0), r(u + d + w, v, u + d + 2 * w, v + d), N(0, -1, 0), WHITE);
  }

  // Retângulo vertical igual ao quad() do CosmeticsFeature.java (no espaço do Minecraft, já com a matriz m).
  function mcQuad(batch, m, x1, y1, z1, x2, y2, z2, u1, u2, v1, v2) {
    let nx = z2 - z1, nz = x1 - x2; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const n = M.dir(m, nx, 0, nz);
    batch.quad(M.pt(m, x1, y1, z1), M.pt(m, x2, y1, z2), M.pt(m, x2, y2, z2), M.pt(m, x1, y2, z1), [u1, v1, u2, v2], n, WHITE);
  }

  // ---------- WebGL ----------
  const VS = `attribute vec3 aP; attribute vec2 aT; attribute vec3 aN; attribute vec4 aC;
    uniform mat4 uMVP; uniform mat4 uV; varying vec2 vT; varying vec4 vC; varying float vL;
    void main() { gl_Position = uMVP * vec4(aP, 1.0); vT = aT; vC = aC;
      vec3 n = normalize((uV * vec4(aN, 0.0)).xyz);
      float key = max(dot(n, normalize(vec3(0.35, 0.6, 0.75))), 0.0), fill = max(dot(n, normalize(vec3(-0.7, 0.15, 0.4))), 0.0);
      float rim = pow(1.0 - max(n.z, 0.0), 2.5) * 0.18;
      vL = 0.5 + 0.48 * key + 0.14 * fill + rim; }`;
  const FS = `precision mediump float; uniform sampler2D uTex; uniform int uMode; varying vec2 vT; varying vec4 vC; varying float vL;
    void main() { vec4 c = texture2D(uTex, vT) * vC;
      if (uMode == 0 && c.a < 0.1) discard;
      if (uMode == 2) { gl_FragColor = vec4(c.rgb * c.a, c.a); return; }
      gl_FragColor = vec4(c.rgb * min(vL, 1.05), c.a); }`;

  function create(cv, opts = {}) {
    const gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: !!opts.preserve });
    if (!gl) throw new Error('WebGL indisponível');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    gl.useProgram(prog);
    const loc = n => gl.getAttribLocation(prog, n), uni = n => gl.getUniformLocation(prog, n);
    const A = { p: loc('aP'), t: loc('aT'), n: loc('aN'), c: loc('aC') }, U = { mvp: uni('uMVP'), v: uni('uV'), tex: uni('uTex'), mode: uni('uMode') };
    const buf = gl.createBuffer();

    const texCache = new Map();
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    function tex(img, pixel) {
      if (!img) return null;
      let t = texCache.get(img);
      if (t) return t;
      t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      const pot = n => (n & (n - 1)) === 0, mip = !pixel && pot(img.width) && pot(img.height);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, pixel ? gl.NEAREST : mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, pixel ? gl.NEAREST : gl.LINEAR);
      if (mip && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      texCache.set(img, t);
      return t;
    }

    const st = { skin: null, slim: false, cape: null, bandana: null, wings: null, effect: null, kill: null, killT0: 0, anim: 'idle', auto: true,
      yaw: 0.45, pitch: 0.12, vel: 0, zoom: 1, dragging: false, t0: performance.now(), raf: 0, last: 0 };
    const B = { base: new Batch(), over: new Batch(), cape: new Batch(), band: new Batch(), wings: new Batch(), fx: new Batch(), floor: new Batch() };

    function build(t) {
      for (const b of Object.values(B)) b.clear();
      const skin = st.skin || MANNEQUIN, legacy = skin.height === 32, slim = st.slim && !legacy;
      const tw = 64, th = legacy ? 32 : 64, aw = slim ? 3 : 4;
      const ticks = t * 20, walk = st.anim === 'walk';
      const ls = t * 6.5, amt = walk ? 0.75 : 0;
      const armSwing = walk ? Math.cos(ls * 0.6662) * 1.4 * amt * 0.5 : 0;
      const legSwing = walk ? Math.cos(ls * 0.6662) * 1.4 * amt : 0;
      const idleZ = Math.cos(ticks * 0.09) * 0.05 + 0.05, idleX = Math.sin(ticks * 0.067) * 0.05;
      const deg = r => r * 180 / Math.PI;
      const bob = walk ? Math.abs(Math.cos(ls * 0.6662)) * 0.6 : 0;
      const root = M.t(0, bob, 0);
      const part = (px, py, pz, rx, rz) => chain(root, M.t(px, py, pz), M.rx(rx), M.rz(rz));
      const head = chain(root, M.t(0, 24, 0), M.rx(walk ? -3 : Math.sin(t * 0.8) * 2));
      // cabeça
      box(B.base, head, -4, 0, -4, 8, 8, 8, 0, 0, tw, th, 0, false);
      box(B.over, head, -4, 0, -4, 8, 8, 8, 32, 0, tw, th, 0.5, false);
      // corpo
      const body = chain(root, M.t(0, 12, 0));
      box(B.base, body, -4, 0, -2, 8, 12, 4, 16, 16, tw, th, 0, false);
      if (!legacy) box(B.over, body, -4, 0, -2, 8, 12, 4, 16, 32, tw, th, 0.25, false);
      // braços (direito = -x)
      const ra = part(-5, 22, 0, -deg(armSwing) + deg(idleX), -deg(idleZ));
      const la = part(5, 22, 0, deg(armSwing) - deg(idleX), deg(idleZ));
      box(B.base, ra, -aw + 1, -10, -2, aw, 12, 4, 40, 16, tw, th, 0, false);
      if (!legacy) box(B.over, ra, -aw + 1, -10, -2, aw, 12, 4, 40, 32, tw, th, 0.25, false);
      if (legacy) box(B.base, la, -1, -10, -2, aw, 12, 4, 40, 16, tw, th, 0, true);
      else { box(B.base, la, -1, -10, -2, aw, 12, 4, 32, 48, tw, th, 0, false); box(B.over, la, -1, -10, -2, aw, 12, 4, 48, 48, tw, th, 0.25, false); }
      // pernas
      const rl = part(-1.9, 12, 0, deg(legSwing), 0), ll = part(1.9, 12, 0, -deg(legSwing), 0);
      box(B.base, rl, -2, -12, -2, 4, 12, 4, 0, 16, tw, th, 0, false);
      if (!legacy) box(B.over, rl, -2, -12, -2, 4, 12, 4, 0, 32, tw, th, 0.25, false);
      if (legacy) box(B.base, ll, -2, -12, -2, 4, 12, 4, 0, 16, tw, th, 0, true);
      else { box(B.base, ll, -2, -12, -2, 4, 12, 4, 16, 48, tw, th, 0, false); box(B.over, ll, -2, -12, -2, 4, 12, 4, 0, 48, tw, th, 0.25, false); }

      // capa: presa no alto das costas, balança mais andando (lado de fora = face "frente" virada para trás)
      if (st.cape) {
        const ang = 6 + (walk ? 18 + Math.sin(ls * 0.6662 * 2) * 4 : Math.sin(t * 1.3) * 1.5);
        const cm = chain(root, M.t(0, 24, -2), M.rx(ang), M.ry(180));
        box(B.cape, cm, -5, -16, 0, 10, 16, 1, 0, 0, 64, 32, 0, false);
      }
      // bandana (no espaço da cabeça do Minecraft)
      if (st.bandana) {
        const hm = chain(head, MC);
        const d = 4.6, y1 = -7.3, y2 = -5.1;
        mcQuad(B.band, hm, -d, y1, -d, d, y2, -d, 0, 0.25, 0, 0.5);
        mcQuad(B.band, hm, -d, y1, d, -d, y2, -d, 0.25, 0.5, 0, 0.5);
        mcQuad(B.band, hm, d, y1, d, -d, y2, d, 0.5, 0.75, 0, 0.5);
        mcQuad(B.band, hm, d, y1, -d, d, y2, d, 0.75, 1, 0, 0.5);
        mcQuad(B.band, hm, -1.2, y1 - 0.3, d + 0.15, 1.2, y2 + 0.3, d + 0.15, 0, 0.1, 0.5, 1);
        const stride = walk ? 0.25 : 0, lift = 18 + Math.min(stride * 140, 55) + Math.sin(ticks * 0.35) * 5;
        for (let s = -1; s <= 1; s += 2) {
          const tm = chain(hm, M.t(s * 0.5, (y1 + y2) / 2, d + 0.2), M.rx(lift + s * 4), M.rz(s * 14));
          mcQuad(B.band, tm, -0.9, 0, 0, 0.9, 6.5, 0, s < 0 ? 0.1 : 0.5, s < 0 ? 0.5 : 0.9, 0.5, 1);
        }
      }
      // asas (no espaço do corpo do Minecraft: o pescoço é a origem)
      if (st.wings) {
        const bm = chain(root, M.t(0, 24, 0), MC);
        const flap = walk ? Math.sin(ticks * 0.2) * 12 : Math.sin(ticks * 0.09) * 7, open = 30 + flap;
        const W = 18, H = 18, ru = 8 / 128, rv = 30 / 128;
        for (let s = -1; s <= 1; s += 2) {
          const wm = chain(bm, M.t(s * 1.2, 2.2, 2.4), M.ry(-s * open), M.rz(s * -8));
          mcQuad(B.wings, wm, -s * ru * W, -rv * H, 0, s * (1 - ru) * W, (1 - rv) * H, 0, 0, 1, 0, 1);
        }
      }
      // plataforma
      const F = 15;
      B.floor.quad([-F, 0.05, -F], [F, 0.05, -F], [F, 0.05, F], [-F, 0.05, F], [0, 0, 1, 1], [0, 1, 0], [1, 1, 1, 0.9]);
    }

    function particles(view, t) {
      const rx = [view[0], view[4], view[8]], ux = [view[1], view[5], view[9]];
      if (st.kill && st.kill.fx) {
        // prévia do efeito de kill: repete em volta do pedestal, em escala menor (as de kill final são bem grandes)
        const k = 16 * (st.kill.type === 'finalkill' ? 0.4 : 0.6), period = (st.kill.dur || 2) + 0.9, tk = st.killAt != null ? st.killAt : (t - st.killT0) % period;
        for (const e of st.kill.fx) for (let i = 0; i < e.n; i++) {
          const p = killParticle(e, i, tk);
          if (!p || p[7] <= 0.01) continue;
          const s = p[3] * k / 2, c = [p[4], p[5], p[6], Math.min(1, p[7])], X = p[0] * k, Y = p[1] * k, Z = p[2] * k;
          const at = (a, b) => [X + rx[0] * a * s + ux[0] * b * s, Y + rx[1] * a * s + ux[1] * b * s, Z + rx[2] * a * s + ux[2] * b * s];
          const u0 = p[8] * 0.125;
          B.fx.quad(at(-1, 1), at(1, 1), at(1, -1), at(-1, -1), [u0, 0, u0 + 0.125, 1], [0, 0, 1], c);
        }
      }
      if (!st.effect) return;
      for (let i = 0; ; i++) {
        const p = fxParticle(st.effect, i, t);
        if (!p) break;
        if (p[7] <= 0.01 || p[3] <= 0.05) continue;
        const s = p[3] / 2, c = [p[4], p[5], p[6], Math.min(1, p[7])];
        const at = (a, b) => [p[0] + rx[0] * a * s + ux[0] * b * s, p[1] + rx[1] * a * s + ux[1] * b * s, p[2] + rx[2] * a * s + ux[2] * b * s];
        const u0 = p[8] * 0.125, u1 = u0 + 0.125;
        B.fx.quad(at(-1, 1), at(1, 1), at(1, -1), at(-1, -1), [u0, 0, u1, 1], [0, 0, 1], c);
      }
    }

    function draw(batch, texture, mode) {
      if (!batch.v.length || !texture) return;
      const data = new Float32Array(batch.v);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      const S = 48;
      gl.enableVertexAttribArray(A.p); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, S, 0);
      gl.enableVertexAttribArray(A.t); gl.vertexAttribPointer(A.t, 2, gl.FLOAT, false, S, 12);
      gl.enableVertexAttribArray(A.n); gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, S, 20);
      gl.enableVertexAttribArray(A.c); gl.vertexAttribPointer(A.c, 4, gl.FLOAT, false, S, 32);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(U.tex, 0);
      gl.uniform1i(U.mode, mode);
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 12);
    }

    function frame(now) {
      const dpr = window.devicePixelRatio || 1;
      const W = Math.max(1, Math.round(cv.clientWidth * dpr)), H = Math.max(1, Math.round(cv.clientHeight * dpr));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const dt = Math.min(0.05, (now - (st.last || now)) / 1000); st.last = now;
      if (!st.dragging) {
        if (Math.abs(st.vel) > 0.0005) { st.yaw += st.vel; st.vel *= 0.93; }
        else if (st.auto) st.yaw += dt * 0.55;
      }
      const t = (now - st.t0) / 1000;
      build(t);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const proj = M.persp(30 * Math.PI / 180, W / H, 1, 400);
      const dist = 92 / st.zoom;
      const view = chain(M.t(0, 0, -dist), M.rx(st.pitch * 180 / Math.PI), M.ry(st.yaw * 180 / Math.PI), M.t(0, -16.5, 0));
      particles(view, t);
      gl.uniformMatrix4fv(U.mvp, false, M.mul(proj, view));
      gl.uniformMatrix4fv(U.v, false, view);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      gl.disable(gl.BLEND);
      // chão (sem escrever profundidade)
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      draw(B.floor, tex(PEDESTAL, false), 1);
      gl.depthMask(true); gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
      const skinTex = tex(st.skin || MANNEQUIN, true);
      draw(B.base, skinTex, 0);
      draw(B.cape, tex(st.cape && st.cape.frames ? st.cape.frames[Math.floor(t * st.cape.fps) % st.cape.frames.length] : st.cape, false), 0);
      gl.disable(gl.CULL_FACE);
      draw(B.over, skinTex, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      draw(B.band, tex(st.bandana, false), 1);
      gl.depthMask(false);
      draw(B.wings, tex(st.wings, false), 1);
      gl.blendFunc(gl.ONE, gl.ONE);
      draw(B.fx, tex(SPRITES, false), 2);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }

    function loop(now) {
      st.raf = requestAnimationFrame(loop);
      if (!cv.isConnected || cv.offsetParent === null) return; // aba escondida: não gasta CPU
      frame(now);
    }
    st.raf = requestAnimationFrame(loop);

    // ---------- mouse ----------
    let lx = 0, ly = 0;
    cv.addEventListener('pointerdown', e => { st.dragging = true; st.vel = 0; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); cv.classList.add('grabbing'); });
    cv.addEventListener('pointermove', e => {
      if (!st.dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      st.yaw += dx * 0.012; st.vel = dx * 0.012;
      st.pitch = Math.max(-0.7, Math.min(0.7, st.pitch + dy * 0.008));
    });
    const up = () => { st.dragging = false; cv.classList.remove('grabbing'); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); st.zoom = Math.max(0.7, Math.min(2.2, st.zoom * (e.deltaY > 0 ? 0.9 : 1.1))); }, { passive: false });
    cv.addEventListener('dblclick', () => api.face('front'));

    const api = {
      set(o) {
        for (const k of ['skin', 'slim', 'cape', 'bandana', 'wings', 'effect']) if (k in o) st[k] = o[k];
        if ('kill' in o && (o.kill !== st.kill || o.replay)) { st.kill = o.kill; st.killT0 = (performance.now() - st.t0) / 1000; }
        frame(performance.now());
      },
      anim(a) { st.anim = a; },
      auto(on) { st.auto = !!on; st.vel = 0; },
      get autoOn() { return st.auto; },
      face(which) { st.vel = 0; st.yaw = which === 'back' ? Math.PI : 0; st.pitch = 0.1; st.zoom = 1; frame(performance.now()); },
      render() { frame(performance.now()); },
      killAt(sec) { st.killAt = sec; frame(performance.now()); }, // só para os prints de teste: congela o kill neste instante
      destroy() { cancelAnimationFrame(st.raf); },
    };
    return api;
  }

  window.Skin3D = { create, fxParticle, killParticle };
})();
