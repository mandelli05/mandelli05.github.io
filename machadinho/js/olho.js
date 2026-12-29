/* O olho: a íris tem 3.072 pontos, um para cada neurônio do modelo (4 camadas de 768, do centro para fora).
   O tamanho de cada ponto é a ativação daquele neurônio na última ficha. As linhas em volta são a ressaca. */

const RAIOS = 96, ANEIS = 32;

export function criarOlho(tela) {
  const c = tela.getContext('2d');
  const N = RAIOS * ANEIS, alvo = new Float32Array(N), valor = new Float32Array(N), fibra = new Float32Array(RAIOS);
  for (let i = 0; i < RAIOS; i++) fibra[i] = .5 + .5 * Math.sin(i * 2.399) * Math.cos(i * .71);
  const e = { L: 0, A: 0, olhar: [0, 0], alvoOlhar: [0, .25], pisca: 0, fechado: false, proxima: 3, pupila: .36, alvoPupila: .36, onda: [], t: 0, parado: false };
  let tinta = '#111', papel = '#fff', vivo = '#e2231a', ultimo = 0, pedido = 0, visivel = true;

  function cores() {
    const s = getComputedStyle(tela);
    tinta = s.getPropertyValue('--tinta').trim() || tinta; papel = s.getPropertyValue('--papel').trim() || papel; vivo = s.getPropertyValue('--vivo').trim() || vivo;
  }
  function medir() {
    const r = tela.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    e.L = r.width; e.A = r.height; tela.width = Math.round(r.width * d); tela.height = Math.round(r.height * d);
    c.setTransform(d, 0, 0, d, 0, 0); cores(); desenhar();
  }
  function medidas() {
    const h = Math.min(e.A * .33, e.L * .235), a = h * 2.05;
    return { cx: e.L / 2, cy: e.A * .5, h, a, R: h * 1.04 };
  }
  /* contorno das pálpebras, medido a partir do centro */
  function cima(u, m) { const f = Math.max(0, 1 - u * u); return -m.h * Math.pow(f, .72) * (1 - .1 * u) * (1 - e.pisca) + m.h * .7 * Math.pow(f, .8) * e.pisca; }
  function baixo(u, m) { const f = Math.max(0, 1 - u * u); return m.h * .7 * Math.pow(f, .8); }

  function linha(m, d, lado) {   /* uma linha da gravura: grossa perto do olho, fina longe */
    const passo = Math.max(6, e.L / 150), cimaP = [], baixoP = [], soma = 1.28 * m.h;
    const some = Math.min(1, Math.max(0, (e.A * .5 - d) / (e.A * .2)));
    for (let x = -passo; x <= e.L + passo; x += passo) {
      const dx = x - m.cx, u = dx / m.a, macio = Math.min(1, d / (m.h * .42)), morro = Math.exp(-1.75 * u * u) * m.h * (lado < 0 ? -(1 - e.pisca) * .96 + .5 * e.pisca : .7);
      const base = (lado < 0 ? cima(u, m) : baixo(u, m)) * (1 - macio) + morro * macio;   /* perto, segue a pálpebra; longe, vira morro suave */
      let y = m.cy + base * Math.exp(-d / soma) + lado * d;
      const longe = Math.min(1, Math.abs(u) * .5 + d / (m.h * 2.2));
      y += Math.sin(dx * .016 * (lado < 0 ? .7 : 1) + e.t * (lado < 0 ? .5 : .95) + d * .09) * (lado < 0 ? 2.6 : 5.2) * longe;
      y += Math.sin(dx * .041 - e.t * .7 + d * .21) * 1.5 * longe;
      for (const o of e.onda) { const q = (Math.hypot(dx, (y - m.cy) * 1.3) - o.r) / 34; if (q > -3 && q < 3) y += lado * o.f * Math.exp(-q * q) * 9; }
      const g = (.55 + 1.75 * Math.exp(-d / (m.h * .55)) * (Math.abs(u) < 1.25 ? 1 : .55)) * (.62 + .38 * Math.sin(dx * .022 + d * .31 + e.t * .25)) * some;
      cimaP.push(x, y - g / 2); baixoP.push(x, y + g / 2);
    }
    c.moveTo(cimaP[0], cimaP[1]);
    for (let i = 2; i < cimaP.length; i += 2) c.lineTo(cimaP[i], cimaP[i + 1]);
    for (let i = baixoP.length - 2; i >= 0; i -= 2) c.lineTo(baixoP[i], baixoP[i + 1]);
    c.closePath();
  }
  function amendoa(m) {
    c.beginPath();
    for (let i = 0; i <= 60; i++) { const u = -1 + i / 30; c.lineTo(m.cx + u * m.a, m.cy + cima(u, m)); }
    for (let i = 60; i >= 0; i--) { const u = -1 + i / 30; c.lineTo(m.cx + u * m.a, m.cy + baixo(u, m)); }
    c.closePath();
  }
  function centro(m) { return [m.cx + e.olhar[0] * m.a * .4, m.cy + (e.olhar[1] * .3 - .02) * m.h]; }

  function desenhar() {
    const m = medidas(); c.clearRect(0, 0, e.L, e.A); c.fillStyle = tinta;
    c.beginPath();
    const vao = Math.max(6.2, m.h * .058);
    for (let d = vao * .9; d < e.A * .52; d += vao * (1 + d / (m.h * 5))) { linha(m, d, -1); linha(m, d, 1); }
    c.fill();

    c.save(); amendoa(m); c.fillStyle = papel; c.fill(); c.clip();
    const [x0, y0] = centro(m), pup = m.R * e.pupila, vaoR = (m.R - pup) / ANEIS;
    /* íris: preto para o neurônio quieto, vermelho para o que disparou */
    for (const quente of [false, true]) {
      c.beginPath(); c.fillStyle = quente ? vivo : tinta;
      for (let an = 0; an < ANEIS; an++) {
        const r = pup + vaoR * (an + .6), arco = 2 * Math.PI * r / RAIOS, cabe = Math.min(arco, vaoR * 1.5) * .5;
        const borda = Math.pow(an / (ANEIS - 1), 3) * .42 + Math.pow(1 - an / (ANEIS - 1), 4) * .3;
        for (let s = 0; s < RAIOS; s++) {
          const v = valor[an * RAIOS + s]; if ((v > .5) !== quente) continue;
          const g = (s + (an % 2) * .5) / RAIOS * 2 * Math.PI, q = cabe * Math.min(1.5, .3 + borda + .22 * fibra[s] + 1.05 * v);
          const x = x0 + Math.cos(g) * r, y = y0 + Math.sin(g) * r; c.moveTo(x + q, y); c.arc(x, y, q, 0, 6.2832);
        }
      }
      c.fill();
    }
    c.fillStyle = tinta; c.beginPath(); c.arc(x0, y0, pup, 0, 6.2832); c.fill();
    c.lineWidth = Math.max(1.6, m.R * .03); c.strokeStyle = tinta; c.beginPath(); c.arc(x0, y0, m.R, 0, 6.2832); c.stroke();
    /* a janela refletida */
    c.fillStyle = papel; const j = m.R * .1; for (const [i, k] of [[0, 0], [1, 0], [0, 1], [1, 1]]) c.fillRect(x0 - m.R * .3 + i * j * 1.14, y0 - m.R * .34 + k * j * 1.14, j, j);
    /* sombra da pálpebra de cima */
    c.fillStyle = tinta;
    for (let k = 1; k <= 4; k++) { c.beginPath(); for (let i = 0; i <= 60; i++) { const u = -1 + i / 30; c.lineTo(m.cx + u * m.a, m.cy + cima(u, m) + k * m.h * .05); } for (let i = 60; i >= 0; i--) { const u = -1 + i / 30; c.lineTo(m.cx + u * m.a, m.cy + cima(u, m) + k * m.h * .05 + (1.9 - k * .38) * (1 - u * u)); } c.fill(); }
    c.restore();

    /* pálpebras e cílios */
    c.fillStyle = tinta; c.beginPath();
    for (let i = 0; i <= 60; i++) { const u = -1 + i / 30; c.lineTo(m.cx + u * m.a, m.cy + cima(u, m) - m.h * .078 * Math.pow(Math.max(0, 1 - u * u), .5) * (1 + .22 * u)); }
    for (let i = 60; i >= 0; i--) { const u = -1 + i / 30; c.lineTo(m.cx + u * m.a, m.cy + cima(u, m) + Math.max(0, 1 - u * u)); }
    c.fill();
    c.beginPath();
    for (let i = 0; i < 30; i++) {
      const u = -.86 + i * 1.8 / 29, x = m.cx + u * m.a, y = m.cy + cima(u, m) - m.h * .03, t = m.h * (.13 + .2 * Math.pow((u + 1) / 2, 1.4)) * (.82 + .18 * fibra[i * 3]);
      const g = -Math.PI / 2 + u * .82 + .12, sobe = 1 - 1.75 * e.pisca, xf = x + Math.cos(g) * t * 1.05, yf = y + Math.sin(g) * t * sobe, mx = x + Math.cos(g) * t * .35, my = y + Math.sin(g) * t * .72 * sobe, l = m.h * .015;
      c.moveTo(x - l, y); c.quadraticCurveTo(mx - l, my, xf, yf); c.quadraticCurveTo(mx + l, my, x + l, y);
    }
    c.fill();
    c.lineWidth = Math.max(1.2, m.h * .016); c.beginPath(); for (let i = 0; i <= 60; i++) { const u = -1 + i / 30; c.lineTo(m.cx + u * m.a, m.cy + baixo(u, m)); } c.strokeStyle = tinta; c.stroke();
  }

  function quadro(agora) {
    pedido = 0; const dt = Math.min(.05, (agora - ultimo) / 1000 || .016); ultimo = agora; e.t += dt;
    const k = 1 - Math.exp(-dt * 13), lento = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < N; i++) valor[i] += (alvo[i] - valor[i]) * k;
    e.olhar[0] += (e.alvoOlhar[0] - e.olhar[0]) * lento; e.olhar[1] += (e.alvoOlhar[1] - e.olhar[1]) * lento; e.pupila += (e.alvoPupila - e.pupila) * lento;
    e.proxima -= dt; const quer = e.fechado || e.proxima < 0 ? 1 : 0; e.pisca += (quer - e.pisca) * (1 - Math.exp(-dt * 24)); if (e.proxima < -.13) e.proxima = 3 + Math.random() * 4;
    e.onda = e.onda.filter((o) => (o.r += dt * 330, o.f *= Math.exp(-dt * 1.7), o.r < e.L * .8));
    desenhar(); seguir();
  }
  function seguir() { if (!pedido && visivel && !e.parado && !document.hidden) pedido = requestAnimationFrame(quadro); }

  new ResizeObserver(medir).observe(tela);
  if ('IntersectionObserver' in window) new IntersectionObserver((it) => { visivel = it[0].isIntersecting; seguir(); }).observe(tela);
  document.addEventListener('visibilitychange', seguir);
  medir(); seguir();

  return {
    /* ativações já em 0..1, na ordem camada × neurônio */
    acender(v) { alvo.set(v); if (e.parado) { valor.set(v); desenhar(); } },
    olharPara(x, y) {   /* ponto da página */
      const r = tela.getBoundingClientRect(), m = medidas(), dx = (x - r.left - m.cx) / (e.L * .5), dy = (y - r.top - m.cy) / (e.A * .9);
      e.alvoOlhar = [Math.max(-1, Math.min(1, dx)), Math.max(-.6, Math.min(1, dy))]; if (e.parado) { e.olhar = e.alvoOlhar; desenhar(); }
    },
    pupilaNaPagina() { const r = tela.getBoundingClientRect(), [x, y] = centro(medidas()); return [x + r.left, y + r.top]; },
    susto(f) { if (f > .45) e.onda.push({ r: 0, f }); e.alvoPupila = .3 + .16 * Math.min(1, f); },
    fechar(sim) { e.fechado = sim; },
    parar(sim) { e.parado = sim; if (!sim) { ultimo = performance.now(); seguir(); } },
  };
}
