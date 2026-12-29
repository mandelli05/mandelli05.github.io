/* Portfólio Matheus Mandelli · Escritório dos Agentes
   Uma sala em 3D desenhada em canvas 2D, sem biblioteca. Cada pessoa é um agente da loja e repete
   os passos da tarefa dele. A cena é ilustrativa: os passos são os de verdade, os horários não.
   Primeiro vem o palco (câmera, balões e botões); depois a tabela em inglês e o motor da cena. */
(function () {
  'use strict';

  var raiz = document.documentElement;
  var EN = raiz.lang === 'en';
  var W = 1280, H = 820;
  var $ = function (id) { return document.getElementById(id); };
  function pausado() { return raiz.classList.contains('pausado'); }
  var CALMO = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- palco: câmera, balões e botões ---------- */

  function iniciar() {
    var palco = $('esc-palco'), canvas = $('esc-canvas'), fala = $('esc-agora'), limite = $('esc-limite');
    if (!palco || !canvas || !canvas.getContext) return;
    var botoes = Array.prototype.slice.call(document.querySelectorAll('[data-agente]'));
    var toque = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    var motor = null, baloes = [], textos = [], nomes = [], foco = -1, passeio = false, proxima = 0;
    var cam = null, visivel = false, raf = 0, antes = 0, ultimoTexto = 0, padraoFala = fala ? fala.textContent : '';

    function montar() {
      if (motor) return true;
      try {
        var cena = new Cena();
        motor = cena.makeEngine({ dpr: Math.min(toque ? 1.5 : 2, Math.max(1, window.devicePixelRatio || 1)) });
        motor.init(canvas);
        cena.agentData().forEach(function (a) {
          var b = document.createElement('div'), caixa = document.createElement('div'), n = document.createElement('b'), t = document.createElement('span');
          b.className = 'esc__balao'; b.style.setProperty('--cor', a.color); b.setAttribute('aria-hidden', 'true');
          n.textContent = a.name; t.textContent = a.steps[0];
          caixa.appendChild(n); caixa.appendChild(t); b.appendChild(caixa); palco.appendChild(b);
          baloes.push({ el: b, txt: t }); nomes.push(a.name); textos.push(a.steps[0]);
        });
        palco.classList.add('vivo');
        return true;
      } catch (e) { motor = null; return false; }
    }

    /* o que a câmera mostra: a sala inteira ou um agente de perto */
    function destino(b) {
      var pw = palco.clientWidth, ph = palco.clientHeight, cabe = Math.min(pw / W, ph / H);
      var s = foco < 0 ? cabe : (pw < 700 ? .92 : Math.max(cabe * 1.75, 1.2));
      var x = foco < 0 ? W / 2 : b[foco].x, y = foco < 0 ? H / 2 : b[foco].y + 62;
      function prender(t, lado, tam) { return tam <= lado ? (lado - tam) / 2 : Math.min(0, Math.max(lado - tam, t)); }
      return { s: s, x: prender(pw / 2 - x * s, pw, W * s), y: prender(ph * .56 - y * s, ph, H * s) };
    }

    function mostrar() {
      botoes.forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-agente')) === foco ? 'true' : 'false'); });
      palco.classList.toggle('perto', foco > -1);
      if (limite) {
        var b = botoes.filter(function (x) { return Number(x.getAttribute('data-agente')) === foco; })[0];
        limite.textContent = b ? (b.getAttribute('data-limite') || '') : '';
        /* a fila de botões acompanha o agente da vez, sem mexer na rolagem da página */
        var fila = b && b.parentNode;
        if (fila && fila.scrollWidth > fila.clientWidth + 4) fila.scrollTo({ left: b.offsetLeft - fila.offsetLeft - 16, behavior: 'smooth' });
      }
      escrever();
    }
    function escrever() {
      if (!fala) return;
      if (foco < 0) { fala.textContent = padraoFala; return; }
      fala.textContent = '';
      var n = document.createElement('b'); n.textContent = nomes[foco] + ': ';
      fala.appendChild(n); fala.appendChild(document.createTextNode(textos[foco]));
    }

    function quadro(agora) {
      raf = 0;
      if (!visivel) return;
      raf = requestAnimationFrame(quadro);
      if (toque && agora - antes < 30) return;
      var dt = Math.min(.1, (agora - antes) / 1000 || .016); antes = agora;
      if (pausado() && cam) return;
      if (passeio && agora > proxima) { foco = foco + 1 >= nomes.length ? -1 : foco + 1; proxima = agora + (foco < 0 ? 3200 : 5200); mostrar(); }

      var saida = motor.frame(Date.now()), d = destino(saida.bubbles);
      if (!cam || CALMO) cam = d;
      else { var k = 1 - Math.exp(-dt * 3.2); cam = { s: cam.s + (d.s - cam.s) * k, x: cam.x + (d.x - cam.x) * k, y: cam.y + (d.y - cam.y) * k }; }
      canvas.style.transform = 'translate(' + cam.x.toFixed(2) + 'px,' + cam.y.toFixed(2) + 'px) scale(' + cam.s.toFixed(4) + ')';

      var todos = foco < 0 && palco.clientWidth >= 820;
      baloes.forEach(function (b, i) {
        var liga = todos || foco === i;
        b.el.classList.toggle('on', liga);
        if (!liga) return;
        var q = saida.bubbles[i];
        b.el.style.transform = 'translate3d(' + (q.x * cam.s + cam.x).toFixed(1) + 'px,' + (q.y * cam.s + cam.y).toFixed(1) + 'px,0)';
        b.el.style.zIndex = q.z;
      });
      if (agora - ultimoTexto > 250) {
        ultimoTexto = agora;
        saida.texts.forEach(function (t, i) { if (t !== textos[i]) { textos[i] = t; baloes[i].txt.textContent = t; if (i === foco) escrever(); } });
      }
    }
    function ligar() { if (visivel && !raf && montar()) raf = requestAnimationFrame(quadro); }

    botoes.forEach(function (b) {
      b.addEventListener('click', function () {
        var n = Number(b.getAttribute('data-agente'));
        passeio = false; foco = foco === n ? -1 : n;
        if (montar()) mostrar();
      });
    });

    /* em tela pequena a câmera passeia de mesa em mesa até alguém escolher */
    passeio = !CALMO && palco.clientWidth < 820;
    proxima = 0;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (it) {
        visivel = it[0].isIntersecting;
        if (visivel) { if (!proxima) proxima = performance.now() + 2600; ligar(); }
        else if (raf) { cancelAnimationFrame(raf); raf = 0; }
      }, { rootMargin: '80px 0px' }).observe(palco);
    } else { visivel = true; ligar(); }
    window.addEventListener('resize', function () { cam = null; });
  }

  /* ---------- textos em inglês (só a página /en usa) ---------- */

  var INGLES = {
    'Atendente do WhatsApp': 'WhatsApp agent',
    'Fiscal de notas': 'Invoice checker',
    'Vigia de prazos': 'Delivery watcher',
    'Lembrete de carrinhos': 'Cart reminder',
    'Reengajamento': 'Win-back emails',
    'Cadastrador de anúncios': 'Listing agent',
    'Agente de SAC': 'Support agent',
    'Balcão do WhatsApp': 'WhatsApp desk',
    'Arquivo de notas': 'Invoice files',
    'Expedição': 'Shipping',
    'Mural de avisos': 'Notice board',
    'Correio de e-mails': 'Email room',
    'Mesa de fotos': 'Photo table',
    'Quadro de casos do SAC': 'Support cases',
    'Para o lojista': 'For the team',
    'Café': 'Coffee',
    'Abrindo o WhatsApp Web': 'Opening WhatsApp Web',
    'Lendo as mensagens não lidas': 'Reading unread messages',
    'É pergunta de produto?': 'Is it a product question?',
    'Buscando o produto no site': 'Searching the store',
    'Escrevendo a resposta': 'Writing the reply',
    'Enviando o link do produto': 'Sending the product link',
    'Abrindo o Tiny': 'Opening the Tiny ERP',
    'Listando pedidos cancelados': 'Listing canceled orders',
    'Conferindo cliente e valor': 'Checking customer and amount',
    'Prazo de 24 h ok?': 'Within 24 hours?',
    'Separando a nota no arquivo': 'Pulling the invoice',
    'Cancelando a NF-e no Consinco': 'Canceling it in the Consinco ERP',
    'Abrindo os pedidos na Tray': 'Opening orders on Tray',
    'Lendo status e previsão': 'Reading status and due date',
    'Separando os atrasados': 'Sorting out the late ones',
    'Conferindo as caixas': 'Checking the boxes',
    'Marcando o que está no prazo': 'Ticking what is on time',
    'Chegou o horário': 'It is time',
    'Separando os carrinhos de maior valor': 'Picking the biggest carts',
    'Escrevendo o lembrete': 'Writing the reminder',
    'Prendendo o aviso no mural': 'Pinning the note',
    'Lembrete dos carrinhos deixado': 'Cart reminder left',
    'Montando o e-mail de ofertas': 'Building the offers email',
    'Colocando a lista em cópia oculta': 'Adding the list as BCC',
    'Revisando o texto': 'Proofreading',
    'Imprimindo o resumo do envio': 'Printing the summary',
    'Disparando o e-mail de ofertas': 'Sending the email',
    'Recebendo o produto': 'Receiving the product',
    'Escrevendo título e descrição': 'Writing title and description',
    'Montando a ficha técnica': 'Filling in the specs',
    'Separando as fotos': 'Sorting the photos',
    'Fotografando o produto': 'Shooting the product',
    'Cadastrando o anúncio na Magalu': 'Publishing the listing on Magalu',
    'Abrindo as perguntas do Mercado Livre': 'Opening Mercado Livre questions',
    'Lendo a conversa inteira': 'Reading the whole thread',
    'Conferindo anúncio e pedido no Tiny': 'Checking listing and order',
    'Respondendo o cliente': 'Replying to the customer',
    'Vendo as perguntas da Shopee': 'Going through Shopee questions',
    'Pós-venda: reclamações e devoluções': 'After-sales: claims and returns',
    'Atualizando o quadro de casos': 'Updating the case board',
    'Separando casos para o lojista': 'Setting cases aside for the team',
    'Anotando o resultado': 'Writing down the result',
    'Indo até: ': 'Walking to: ',
    'Voltando para a mesa': 'Back to the desk'
  };
  function tr(s) { return (EN && INGLES[s]) || s; }

  /* ---------- a cena: quem trabalha, onde e fazendo o quê; depois o motor que desenha ---------- */

  class Cena {
  agentData() {
    const PI = Math.PI;
    const lista = [
      { name: 'Atendente do WhatsApp', color: '#2A9D8F', pod: 1, row: -1, side: -1, station: 'balcao', face: PI,
        way: [[-1.35, -2.05], [-2.45, -2.75]], dest: 'Balcão do WhatsApp',
        skin: '#F1C7A5', hair: '#2B1D14', style: 'coque', pants: '#2E3854', shoes: '#24262E', longSleeve: false,
        steps: ['Abrindo o WhatsApp Web', 'Lendo as mensagens não lidas', 'É pergunta de produto?', 'Buscando o produto no site'],
        acts: ['Escrevendo a resposta', 'Enviando o link do produto'] },
      { name: 'Fiscal de notas', color: '#D64550', pod: 2, row: 1, side: -1, station: 'arquivo', face: PI,
        way: [[1.5, 1.15], [1.45, 0], [1.45, -1.55], [1.02, -2.4]], dest: 'Arquivo de notas',
        skin: '#8D5A3C', hair: '#141010', style: 'curto', pants: '#3A3F4F', shoes: '#1B1B1F', longSleeve: true,
        steps: ['Abrindo o Tiny', 'Listando pedidos cancelados', 'Conferindo cliente e valor', 'Prazo de 24 h ok?'],
        acts: ['Separando a nota no arquivo', 'Cancelando a NF-e no Consinco'] },
      { name: 'Vigia de prazos', color: '#5DA9E9', pod: 0, row: -1, side: -1, station: 'caixas', face: PI,
        way: [[-3.55, -1.95], [-3.8, -2.5]], dest: 'Expedição',
        skin: '#E0AC8A', hair: '#6B4423', style: 'cacheado', pants: '#5B5040', shoes: '#ECE8E1', longSleeve: false,
        steps: ['Abrindo os pedidos na Tray', 'Lendo status e previsão', 'Separando os atrasados'],
        acts: ['Conferindo as caixas', 'Marcando o que está no prazo'] },
      { name: 'Lembrete de carrinhos', color: '#F28FAD', pod: 0, row: 1, side: -1, station: 'mural', face: -PI / 2,
        way: [[-4.1, 1.15], [-4.35, 0.35], [-4.5, -0.3]], dest: 'Mural de avisos',
        skin: '#C68863', hair: '#3B2316', style: 'longo', pants: '#2E3854', shoes: '#5A3A22', longSleeve: false,
        steps: ['Chegou o horário', 'Separando os carrinhos de maior valor', 'Escrevendo o lembrete'],
        acts: ['Prendendo o aviso no mural', 'Lembrete dos carrinhos deixado'] },
      { name: 'Reengajamento', color: '#9D8DF1', pod: 1, row: 1, side: -1, station: 'impressora', face: -PI / 2,
        way: [[-1.25, 2.1], [-3.3, 2.45], [-3.95, 2.8]], dest: 'Correio de e-mails',
        skin: '#F5D2B8', hair: '#C9A045', style: 'curto', pants: '#4A5568', shoes: '#22252C', longSleeve: true,
        steps: ['Montando o e-mail de ofertas', 'Colocando a lista em cópia oculta', 'Revisando o texto'],
        acts: ['Imprimindo o resumo do envio', 'Disparando o e-mail de ofertas'] },
      { name: 'Cadastrador de anúncios', color: '#E8B23A', pod: 2, row: -1, side: 1, station: 'fotos', face: PI,
        way: [[3.9, -1.9], [4.35, -2.45]], dest: 'Mesa de fotos',
        skin: '#D9A27E', hair: '#5A3A22', style: 'longo', pants: '#2B2F3A', shoes: '#ECE8E1', longSleeve: false,
        steps: ['Recebendo o produto', 'Escrevendo título e descrição', 'Montando a ficha técnica', 'Separando as fotos'],
        acts: ['Fotografando o produto', 'Cadastrando o anúncio na Magalu'] },
      { name: 'Agente de SAC', color: '#6BBF59', pod: -1, px: 3.9, oz: 1.975, row: 1, side: -1, station: 'quadro', face: PI, headset: true,
        way: [[1.5, 2.3], [1.45, 0.9], [1.45, -1.6], [-0.3, -2.25], [-0.95, -3.2]], dest: 'Quadro de casos do SAC',
        skin: '#B9805B', hair: '#1C1412', style: 'curto', pants: '#3A3F4F', shoes: '#24262E', longSleeve: true,
        steps: ['Abrindo as perguntas do Mercado Livre', 'Lendo a conversa inteira', 'Conferindo anúncio e pedido no Tiny', 'Respondendo o cliente', 'Vendo as perguntas da Shopee', 'Pós-venda: reclamações e devoluções'],
        acts: ['Atualizando o quadro de casos', 'Separando casos para o lojista'] }
    ];
    return lista.map((a) => Object.assign({}, a, { name: tr(a.name), dest: tr(a.dest), steps: a.steps.map(tr), acts: a.acts.map(tr) }));
  }

  makeEngine(OPC) {
    const AG = this.agentData();
    const FIX = null;
    const ZOOM = null;
    const PI = Math.PI, TAU = PI * 2;
    const W = 1280, H = 820;
    const TH = PI / 4, PH = (32 * PI) / 180;
    const cT = Math.cos(TH), sT = Math.sin(TH), cP = Math.cos(PH), sP = Math.sin(PH);
    const S = 88, CX = 640, CY = 507;
    const X0 = -5, X1 = 5, Z0 = -3.75, Z1 = 3.75, WH = 2.6, WT = 0.12;
    const PODX = [-2.9, 0, 2.9];
    const V = 1.15, TA = 0.55, STEP = 0.62;
    const RED = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- math ----------
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const ss = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
    const lerp = (a, b, t) => a + (b - a) * t;
    const angLerp = (a, b, t) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return a + d * t; };
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const mulv = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const rotY = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
    const rotX = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };

    // ---------- projection & light ----------
    const pr = (v) => [CX + S * (v[0] * cT - v[2] * sT), CY - S * (-v[0] * sT * sP + v[1] * cP - v[2] * cT * sP)];
    const dep = (v) => -(v[0] * sT * cP + v[1] * sP + v[2] * cT * cP);
    const TOCAM = [sT * cP, sP, cT * cP];
    const LV = nrm([0.38, 0.88, 0.28]);
    const LS = (() => {
      const x = LV[0] * cT - LV[2] * sT, y = -(-LV[0] * sT * sP + LV[1] * cP - LV[2] * cT * sP);
      const l = Math.hypot(x, y);
      return [x / l, y / l];
    })();
    const toFloor = (v) => [v[0] - (v[1] * LV[0]) / LV[1], 0, v[2] - (v[1] * LV[2]) / LV[1]];

    // ---------- color ----------
    const hx = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const C = (c) => (typeof c === 'string' ? hx(c) : c);
    const cs = (c, a) => (a == null
      ? 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'
      : 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')');
    const mul = (c, f) => [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)];
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const WHITE = [255, 255, 255];
    const NX = [1, 0, 0], NZ = [0, 0, 1], NY = [0, 1, 0];
    const lit = (n) => 0.5 + 0.56 * Math.max(0, dot(n, LV));
    const face = (c, n) => cs(mul(C(c), lit(n)));
    const rng = (seed) => {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };

    // ---------- drawing helpers ----------
    const reset = (g) => g.c.setTransform(g.d, 0, 0, g.d, -g.ox * g.d, -g.oy * g.d);
    const plane = (g, o, ua, va) => {
      const p0 = pr(o), p1 = pr(add(o, ua)), p2 = pr(add(o, va)), d = g.d;
      g.c.setTransform(d * (p1[0] - p0[0]), d * (p1[1] - p0[1]), d * (p2[0] - p0[0]), d * (p2[1] - p0[1]), d * (p0[0] - g.ox), d * (p0[1] - g.oy));
    };
    const CM = 0.01;
    const onBack = (g, x, y, z) => plane(g, [x, y, z], [CM, 0, 0], [0, -CM, 0]);
    const onLeft = (g, x, y, z) => plane(g, [x, y, z], [0, 0, -CM], [0, -CM, 0]);
    const onTop = (g, x, y, z) => plane(g, [x, y, z], [CM, 0, 0], [0, 0, CM]);
    const path3 = (g, pts) => {
      const c = g.c;
      c.beginPath();
      for (let i = 0; i < pts.length; i++) { const q = pr(pts[i]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }
      c.closePath();
    };
    const fill3 = (g, pts, st) => {
      path3(g, pts);
      const c = g.c;
      c.fillStyle = st; c.fill();
      c.strokeStyle = st; c.lineWidth = 0.7; c.lineJoin = 'round'; c.stroke();
    };
    const box = (g, xa, xb, ya, yb, za, zb, col, o) => {
      o = o || {};
      const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), y0 = Math.min(ya, yb), y1 = Math.max(ya, yb), z0 = Math.min(za, zb), z1 = Math.max(za, zb);
      const c = C(col);
      fill3(g, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], face(o.side || c, NX));
      fill3(g, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], face(o.front || c, NZ));
      fill3(g, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], face(o.top || c, NY));
      if (o.edge !== false) {
        const a = pr([x0, y1, z1]), b = pr([x1, y1, z1]), e = pr([x1, y1, z0]);
        const ctx = g.c;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(e[0], e[1]);
        ctx.strokeStyle = 'rgba(255,255,255,' + (o.edgeA == null ? 0.16 : o.edgeA) + ')';
        ctx.lineWidth = 0.8; ctx.stroke();
      }
    };
    const boxR = (g, cx, cz, yaw, hx2, hz2, y0, y1, col, o) => {
      o = o || {};
      const c = C(col);
      const Wp = (p) => { const r = rotY([p[0], 0, p[2]], yaw); return [cx + r[0], p[1], cz + r[2]]; };
      const F = [
        ['1,0,0', [1, 0, 0], [[hx2, y0, hz2], [hx2, y0, -hz2], [hx2, y1, -hz2], [hx2, y1, hz2]]],
        ['-1,0,0', [-1, 0, 0], [[-hx2, y0, -hz2], [-hx2, y0, hz2], [-hx2, y1, hz2], [-hx2, y1, -hz2]]],
        ['0,0,1', [0, 0, 1], [[-hx2, y0, hz2], [hx2, y0, hz2], [hx2, y1, hz2], [-hx2, y1, hz2]]],
        ['0,0,-1', [0, 0, -1], [[hx2, y0, -hz2], [-hx2, y0, -hz2], [-hx2, y1, -hz2], [hx2, y1, -hz2]]],
        ['0,1,0', [0, 1, 0], [[-hx2, y1, -hz2], [hx2, y1, -hz2], [hx2, y1, hz2], [-hx2, y1, hz2]]]
      ];
      for (let i = 0; i < F.length; i++) {
        const f = F[i];
        const nw = rotY(f[1], yaw);
        if (dot(nw, TOCAM) <= 0.002) continue;
        const st = o.emit && o.emit[f[0]] ? o.emit[f[0]] : face((o.faces && o.faces[f[0]]) || c, nw);
        fill3(g, f[2].map(Wp), st);
      }
    };
    const cylStops = (c) => {
      const rH = [cT, 0, -sT], cH = [sT, 0, cT], out = [];
      for (let i = 0; i <= 6; i++) {
        const al = PI - (PI * i) / 6;
        const n = add(mulv(rH, Math.cos(al)), mulv(cH, Math.sin(al)));
        out.push([(1 + Math.cos(al)) / 2, cs(mul(c, lit(n)))]);
      }
      return out;
    };
    const cyl = (g, x, z, y0, y1, r, col, topCol, alpha) => {
      const c = C(col), ctx = g.c, b = pr([x, y0, z]), t = pr([x, y1, z]), rx = S * r, ry = S * r * sP;
      const gr = ctx.createLinearGradient(b[0] - rx, 0, b[0] + rx, 0);
      const stops = cylStops(c);
      for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
      if (alpha != null) ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(t[0] - rx, t[1]); ctx.lineTo(b[0] - rx, b[1]);
      ctx.ellipse(b[0], b[1], rx, ry, 0, PI, 0, true);
      ctx.lineTo(t[0] + rx, t[1]); ctx.closePath();
      ctx.fillStyle = gr; ctx.fill();
      ctx.beginPath(); ctx.ellipse(t[0], t[1], rx, ry, 0, 0, TAU);
      ctx.fillStyle = face(topCol ? C(topCol) : mix(c, WHITE, 0.08), NY); ctx.fill();
      if (alpha != null) ctx.globalAlpha = 1;
    };
    const sphere = (ctx, x, y, R, c) => {
      const gr = ctx.createRadialGradient(x + LS[0] * R * 0.42, y + LS[1] * R * 0.42, R * 0.05, x, y, R);
      gr.addColorStop(0, cs(mix(c, WHITE, 0.25)));
      gr.addColorStop(0.5, cs(c));
      gr.addColorStop(1, cs(mul(c, 0.66)));
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    };
    const capsule = (ctx, a, b, R, c) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      if (L < 0.5) { sphere(ctx, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, R, c); return; }
      let nx = -dy / L, ny = dx / L;
      if (nx * LS[0] + ny * LS[1] < 0) { nx = -nx; ny = -ny; }
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const gr = ctx.createLinearGradient(mx - nx * R, my - ny * R, mx + nx * R, my + ny * R);
      gr.addColorStop(0, cs(mul(c, 0.62)));
      gr.addColorStop(0.5, cs(c));
      gr.addColorStop(0.82, cs(mix(c, WHITE, 0.2)));
      gr.addColorStop(1, cs(mix(c, WHITE, 0.06)));
      ctx.strokeStyle = gr; ctx.lineWidth = 2 * R; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    };
    const rr = (c, x, y, w, h, r) => {
      c.beginPath();
      c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
    };
    const hull = (pts) => {
      const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      if (p.length < 3) return p;
      const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lo = [], up = [];
      for (let i = 0; i < p.length; i++) { const q = p[i]; while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
      for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
      up.pop(); lo.pop();
      return lo.concat(up);
    };
    const corners = (bb) => {
      const o = [];
      for (const x of [bb[0], bb[1]]) for (const y of [bb[2], bb[3]]) for (const z of [bb[4], bb[5]]) o.push([x, y, z]);
      return o;
    };
    const rectOf = (bb, pad) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const cs8 = corners(bb);
      for (let i = 0; i < 8; i++) {
        const q = pr(cs8[i]);
        if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0];
        if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1];
      }
      return { x: Math.floor(x0 - pad), y: Math.floor(y0 - pad), w: Math.ceil(x1 - x0 + 2 * pad) + 2, h: Math.ceil(y1 - y0 + 2 * pad) + 2 };
    };
    const center = (bb) => [(bb[0] + bb[1]) / 2, (bb[2] + bb[3]) / 2, (bb[4] + bb[5]) / 2];
    const floorPoly = [[X0, 0, Z0], [X1, 0, Z0], [X1, 0, Z1], [X0, 0, Z1]];
    const clipFloor = (g) => { path3(g, floorPoly); g.c.clip(); };
    const FONT = '"Plus Jakarta Sans", "Segoe UI", Roboto, sans-serif';
    const sign = (g, setPlane, w, h, text, n, o) => {
      o = o || {}; text = tr(text);
      setPlane();
      const c = g.c;
      c.fillStyle = 'rgba(0,0,0,0.22)'; rr(c, 1.2, 2.2, w, h, 4); c.fill();
      c.fillStyle = face(o.bg || '#1F2B45', n); rr(c, 0, 0, w, h, 4); c.fill();
      const fam = o.font || FONT, wt = o.weight || 700;
      let fs = o.fs || 15;
      c.font = wt + ' ' + fs + 'px ' + fam;
      const maxW = w - (o.icon ? 40 : 14);
      const tw = c.measureText(text).width;
      if (tw > maxW && tw > 0) { fs = (fs * maxW) / tw; c.font = wt + ' ' + fs.toFixed(2) + 'px ' + fam; }
      c.fillStyle = face(o.fg || '#F3E8D2', n);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, w / 2 + (o.icon ? 12 : 0), h / 2 + 0.6);
      if (o.icon) {
        const r = h * 0.3;
        c.fillStyle = face('#D64550', n); c.beginPath(); c.arc(r + 9, h / 2, r, 0, TAU); c.fill();
        c.fillStyle = face(o.bg || '#1F2B45', n);
        for (const d of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(r + 9 + d[0] * r * 0.32, h / 2 + d[1] * r * 0.32, r * 0.16, 0, TAU); c.fill(); }
      }
      reset(g);
    };

    // ---------- poses ----------
    const KEYS = ['hy', 'aL', 'kL', 'aR', 'kR', 'sp', 'lean', 'tw', 'py', 'hYaw', 'hPitch', 'sL', 'bL', 'eL', 'cL', 'sR', 'bR', 'eR', 'cR'];
    const STAND = { hy: -1, aL: 0, kL: 0.04, aR: 0, kR: 0.04, sp: 0.05, lean: 0.03, tw: 0, py: 0, hYaw: 0, hPitch: 0.05, sL: 0.06, bL: 0.1, eL: 0.22, cL: 0, sR: 0.06, bR: 0.1, eR: 0.22, cR: 0 };
    const SIT = { hy: 0.56, aL: 1.42, kL: 1.5, aR: 1.42, kR: 1.5, sp: 0.12, lean: 0.1, tw: 0, py: 0, hYaw: 0, hPitch: 0.2, sL: 0.55, bL: 0.22, eL: 1.0, cL: 0.35, sR: 0.55, bR: 0.22, eR: 1.0, cR: 0.35 };
    const ACT = {
      balcao: { lean: 0.08, hPitch: 0.32, sL: 0.75, bL: 0.15, eL: 0.85, cL: 0.3, sR: 0.75, bR: 0.15, eR: 0.85, cR: 0.3 },
      arquivo: { lean: 0.32, hPitch: 0.5, sL: 0.35, bL: 0.2, eL: 0.35, cL: 0, sR: 1.05, bR: 0.12, eR: 0.25, cR: 0.1 },
      caixas: { lean: 0.06, hPitch: 0.5, sL: 0.7, bL: 0.08, eL: 1.25, cL: 0.45, sR: 0.62, bR: 0.12, eR: 1.4, cR: 0.5 },
      mural: { lean: -0.02, hPitch: -0.2, sL: 0.1, bL: 0.1, eL: 0.25, cL: 0, sR: 2.0, bR: 0.14, eR: 0.3, cR: 0 },
      impressora: { lean: 0.2, hPitch: 0.4, sL: 0.55, bL: 0.12, eL: 0.6, cL: 0.25, sR: 0.55, bR: 0.12, eR: 0.6, cR: 0.25 },
      fotos: { lean: 0.02, hPitch: 0.05, sL: 1.2, bL: 0.3, eL: 1.75, cL: 0.65, sR: 1.2, bR: 0.3, eR: 1.75, cR: 0.65 },
      quadro: { lean: 0.04, hPitch: -0.08, sL: 0.15, bL: 0.1, eL: 0.3, cL: 0, sR: 1.75, bR: 0.12, eR: 0.45, cR: 0.05 }
    };
    const HOLD = { sL: 0.5, bL: 0.1, eL: 1.25, cL: 0.45, sR: 0.5, bR: 0.1, eR: 1.25, cR: 0.45 };
    const legReach = (al, kn) => 0.43 * Math.cos(al) + 0.43 * Math.cos(al - kn);
    const fin = (p) => { if (p.hy < 0) p.hy = Math.max(legReach(p.aL, p.kL), legReach(p.aR, p.kR)) + 0.07; return p; };
    const lerpPose = (a, b, w) => { const o = {}; for (let i = 0; i < KEYS.length; i++) { const k = KEYS[i]; o[k] = a[k] + (b[k] - a[k]) * w; } return o; };
    const walkPose = (phi, k) => {
      const p = Object.assign({}, STAND);
      const A = 0.36 * k, s = Math.sin(phi), c = Math.cos(phi);
      p.aL = A * s; p.aR = -A * s;
      p.kL = 0.06 + 0.8 * k * Math.pow(Math.max(0, c), 1.5);
      p.kR = 0.06 + 0.8 * k * Math.pow(Math.max(0, -c), 1.5);
      p.sL = 0.05 - 0.32 * k * s; p.sR = 0.05 + 0.32 * k * s;
      p.eL = 0.25 + 0.25 * k * Math.max(0, -s); p.eR = 0.25 + 0.25 * k * Math.max(0, s);
      p.py = -0.1 * k * s; p.tw = 0.08 * k * s; p.hYaw = -0.07 * k * s;
      p.lean = 0.04 + 0.03 * k;
      p.hy = -1;
      return p;
    };
    const seatedPose = (a, T) => {
      const p = Object.assign({}, SIT);
      const sd = a.seed;
      const cyc = (((T * 0.9 + sd * 5) % 8) + 8) % 8;
      const mw = ss(4.6, 5.1, cyc) * (1 - ss(6.9, 7.4, cyc));
      const amp = (1 - mw) * (0.65 + 0.35 * Math.sin(T * 1.3 + sd));
      p.eL += 0.08 * amp * Math.sin(T * 13 + sd);
      p.eR += 0.08 * amp * Math.sin(T * 13 + sd + 1.9);
      p.sL += 0.03 * amp * Math.sin(T * 11 + sd + 0.5);
      p.sR += 0.03 * amp * Math.sin(T * 11 + sd + 2.6);
      p.sR = lerp(p.sR, 0.5 + 0.03 * Math.sin(T * 2.2), mw);
      p.bR = lerp(p.bR, 0.42 + 0.04 * Math.sin(T * 3.1 + 1), mw);
      p.eR = lerp(p.eR, 0.95, mw);
      p.cR = lerp(p.cR, 0.02, mw);
      const look = ss(1.8, 2.3, cyc) * (1 - ss(3.0, 3.5, cyc));
      p.hPitch = 0.2 + 0.25 * look + 0.02 * Math.sin(T * 0.7 + sd);
      p.hYaw = 0.35 * look * (a.i % 2 ? 1 : -1) + 0.05 * Math.sin(T * 0.43 + sd);
      p.lean = 0.1 + 0.012 * Math.sin(T * 1.7 + sd);
      return p;
    };
    const actionPose = (a, t, T) => {
      const p = Object.assign({}, STAND, ACT[a.station]);
      const k = a.station;
      if (k === 'balcao') { p.eL += 0.07 * Math.sin(T * 12); p.eR += 0.07 * Math.sin(T * 12 + 2); }
      if (k === 'arquivo') { p.sR += 0.12 * Math.sin(T * 2.6); p.eR += 0.1 * Math.sin(T * 2.6 + 1); }
      if (k === 'caixas') {
        p.eR += 0.06 * Math.sin(T * 9); p.cR += 0.05 * Math.sin(T * 7);
        p.hYaw = 0.25 * Math.sin(T * 0.8) * ss(2, 3, t);
        p.hPitch = 0.5 - 0.35 * ss(2, 2.6, t) * (1 - ss(4.5, 5.1, t));
      }
      if (k === 'mural') p.sR += 0.06 * Math.sin(T * 5);
      if (k === 'impressora') {
        const take = ss(4.4, 5.2, t);
        for (const key of ['sL', 'bL', 'eL', 'cL', 'sR', 'bR', 'eR', 'cR']) p[key] = lerp(p[key], HOLD[key], take);
        p.lean = lerp(p.lean, 0.06, take); p.hPitch = lerp(p.hPitch, 0.45, take);
      }
      if (k === 'fotos') { p.lean += 0.03 * Math.sin(T * 1.3); p.hYaw = 0.05 * Math.sin(T * 0.9); }
      if (k === 'quadro') { p.bR += 0.08 * Math.sin(T * 3); p.eR += 0.06 * Math.sin(T * 5.3); p.hYaw = 0.12 * Math.sin(T * 0.7); }
      p.hy = -1;
      return p;
    };

    // ---------- paths ----------
    const makePath = (pts) => {
      const n = pts.length;
      const ext = [[2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]]].concat(pts, [[2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]]]);
      const dd = (p, q) => Math.max(1e-4, Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])));
      const samp = [];
      for (let sgi = 0; sgi < n - 1; sgi++) {
        const p0 = ext[sgi], p1 = ext[sgi + 1], p2 = ext[sgi + 2], p3 = ext[sgi + 3];
        const t0 = 0, t1 = t0 + dd(p0, p1), t2 = t1 + dd(p1, p2), t3 = t2 + dd(p2, p3);
        const N = 24;
        for (let k = 0; k < N; k++) {
          const tt = t1 + ((t2 - t1) * k) / N;
          const L = (pa, pb, ta, tb) => { const w = (tt - ta) / (tb - ta); return [pa[0] + (pb[0] - pa[0]) * w, pa[1] + (pb[1] - pa[1]) * w]; };
          const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
          const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
          samp.push(L(B1, B2, t1, t2));
        }
      }
      samp.push(pts[n - 1].slice());
      const cum = [0];
      for (let k = 1; k < samp.length; k++) cum.push(cum[k - 1] + Math.hypot(samp[k][0] - samp[k - 1][0], samp[k][1] - samp[k - 1][1]));
      const len = cum[cum.length - 1];
      const at = (s) => {
        s = clamp(s, 0, len);
        let lo = 0, hi = cum.length - 1;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
        const seg = cum[hi] - cum[lo] || 1e-6, w = (s - cum[lo]) / seg;
        return [samp[lo][0] + (samp[hi][0] - samp[lo][0]) * w, samp[lo][1] + (samp[hi][1] - samp[lo][1]) * w];
      };
      const yawAt = (s) => { const a = at(s - 0.08), b = at(s + 0.08); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
      return { len, at, yawAt, samp };
    };
    const walkS = (t, tw, len) => {
      const acc = V / TA;
      if (t <= 0) return [0, 0];
      if (t >= tw) return [len, 0];
      if (t < TA) return [0.5 * acc * t * t, acc * t];
      if (t > tw - TA) { const r = tw - t; return [len - 0.5 * acc * r * r, acc * r]; }
      return [0.5 * V * TA + V * (t - TA), V];
    };

    // ---------- agents ----------
    const agents = AG.map((a, i) => {
      const px = a.px != null ? a.px : PODX[a.pod], oz = a.oz || 0;
      const seat = [px, a.row * 1.075 + oz];
      const stand = [seat[0] + a.side * 0.55, seat[1] + a.row * 0.3];
      const path = makePath([stand].concat(a.way));
      const tw = path.len / V + TA;
      const durs = [13, 1.4, tw, 7.5, tw, 1.4, 2.6];
      return Object.assign({}, a, {
        i, px, oz, seat, stand, path, tw, durs,
        cycle: durs.reduce((s, d) => s + d, 0),
        offset: i * 5.9 + 0.8,
        seed: i * 1.37 + 0.4,
        deskYaw: a.row < 0 ? 0 : PI,
        yawStart: path.yawAt(0.25),
        yawEnd: path.yawAt(path.len),
        yawBackStart: path.yawAt(path.len - 0.25) + PI,
        yawBackEnd: path.yawAt(0) + PI,
        dLev: Math.abs(stand[0] - seat[0]) + Math.abs(stand[1] - seat[1]),
        shirtC: hx(a.color), skinC: hx(a.skin), hairC: hx(a.hair), pantsC: hx(a.pants), shoesC: hx(a.shoes)
      });
    });
    const byStation = {};
    agents.forEach((a) => { byStation[a.station] = a; });
    const PHN = ['mesa', 'levantando', 'indo', 'acao', 'voltando', 'sentando', 'anotando'];
    const levInfo = (a, t) => {
      const wx = ss(0.3, 0.95, t), wz = ss(0.7, 1.4, t);
      const dx = a.stand[0] - a.seat[0], dz = a.stand[1] - a.seat[1];
      return { x: a.seat[0] + dx * wx, z: a.seat[1] + dz * wz, m: Math.abs(dx) * wx + Math.abs(dz) * wz };
    };
    const agentState = (a, T) => {
      let u = (T + a.offset) % a.cycle;
      if (u < 0) u += a.cycle;
      let ph = 0;
      if (RED) { u = u % a.durs[0]; } else { while (ph < 6 && u >= a.durs[ph]) { u -= a.durs[ph]; ph++; } }
      const st = { ph, phase: PHN[ph], tp: u, x: a.seat[0], z: a.seat[1], yaw: a.deskYaw, pose: null, chair: 0, split: false, screen: 0, text: '', prop: null, actW: 0, actT: -1,
        blink: (((T + a.seed * 7.3) % 4.3) + 4.3) % 4.3 < 0.13 };
      if (ph === 0 || ph === 6) {
        st.pose = fin(seatedPose(a, T));
        st.split = true; st.screen = 1;
        st.text = ph === 0 ? a.steps[Math.min(a.steps.length - 1, Math.floor((u / a.durs[0]) * a.steps.length))] : tr('Anotando o resultado');
      } else if (ph === 1 || ph === 5) {
        const t = ph === 1 ? u : a.durs[5] - u;
        const lv = levInfo(a, t), lv2 = levInfo(a, t + 0.02);
        st.x = lv.x; st.z = lv.z;
        st.yaw = angLerp(a.deskYaw, ph === 1 ? a.yawStart : a.yawBackEnd, ss(0.55, 1.4, t));
        const w = ss(0, 0.95, t);
        const k = clamp(Math.abs(lv2.m - lv.m) / 0.02 / V, 0, 1);
        st.pose = lerpPose(fin(Object.assign({}, SIT)), fin(walkPose((lv.m / STEP) * PI, k)), w);
        st.chair = 0.22 * ss(0, 0.6, t);
        st.split = w < 0.35;
        st.screen = 1 - ss(0.2, 0.9, t);
        st.text = ph === 1 ? tr('Indo até: ') + a.dest : tr('Voltando para a mesa');
        if (ph === 5 && a.station === 'impressora') st.prop = 'papel';
      } else if (ph === 2 || ph === 4) {
        const ws = walkS(u, a.tw, a.path.len);
        const s = ph === 2 ? ws[0] : a.path.len - ws[0];
        const pt = a.path.at(s);
        st.x = pt[0]; st.z = pt[1];
        st.yaw = ph === 2 ? a.path.yawAt(Math.min(a.path.len, s + 0.25)) : a.path.yawAt(Math.max(0, s - 0.25)) + PI;
        const k = clamp(ws[1] / V, 0, 1);
        const dist = ph === 2 ? a.dLev + ws[0] : ws[0];
        st.pose = fin(walkPose((dist / STEP) * PI, k));
        st.chair = 0.22;
        st.text = ph === 2 ? tr('Indo até: ') + a.dest : tr('Voltando para a mesa');
        if (ph === 4 && a.station === 'impressora') st.prop = 'papel';
      } else {
        const D = a.durs[3], t = u;
        const sp = a.way[a.way.length - 1];
        st.x = sp[0]; st.z = sp[1];
        const yw = angLerp(a.yawEnd, a.face, ss(0, 0.7, t));
        st.yaw = angLerp(yw, a.yawBackStart, ss(D - 0.7, D, t));
        const w = ss(0.25, 1.05, t) * (1 - ss(D - 1.15, D - 0.35, t));
        const base = fin(Object.assign({}, STAND, { hYaw: 0.04 * Math.sin(T * 0.8 + a.seed) }));
        st.pose = lerpPose(base, fin(actionPose(a, t, T)), w);
        st.chair = 0.22;
        st.text = t < 3.7 ? a.acts[0] : a.acts[1];
        st.actW = w; st.actT = t;
        if (a.station === 'caixas' && w > 0.4) st.prop = 'prancheta';
        if (a.station === 'fotos' && w > 0.4) st.prop = 'camera';
        if (a.station === 'impressora' && t > 4.8) st.prop = 'papel';
      }
      return st;
    };

    // ---------- hair ----------
    const HAIR = (() => {
      const curto = [[0, 0.058, -0.012, 0.094], [0, 0.012, -0.058, 0.09], [0.062, 0.032, -0.024, 0.072], [-0.062, 0.032, -0.024, 0.072], [0, 0.08, 0.022, 0.062]];
      const curls = [];
      [[0.25, 3], [0.7, 8], [1.12, 10], [1.5, 8]].forEach((r, ri) => {
        for (let i = 0; i < r[1]; i++) {
          const ph = (i / r[1]) * TAU + ri * 0.4;
          const x = Math.sin(r[0]) * Math.cos(ph), y = Math.cos(r[0]), z = Math.sin(r[0]) * Math.sin(ph);
          if (r[0] > 0.5 && z > 0.35) continue;
          if (r[0] > 1.3 && z > -0.2) continue;
          curls.push([x * 0.1, y * 0.1 + 0.006, z * 0.1 - 0.012, 0.044]);
        }
      });
      return {
        curto,
        coque: curto.concat([[0, 0.075, -0.1, 0.056]]),
        longo: curto.concat([[0.085, -0.025, -0.03, 0.05], [-0.085, -0.025, -0.03, 0.05]]),
        cacheado: [[0, 0.05, -0.02, 0.085]].concat(curls)
      };
    })();

    let G = null, BG = null, SH = null, SHC = null, DPR = 1;

    // ---------- people ----------
    const buildBody = (a, st) => {
      const p = st.pose, yaw = st.yaw;
      const Wl = (v) => { const r = rotY(v, yaw); return [r[0] + st.x, r[1], r[2] + st.z]; };
      const Wd = (v) => rotY(v, yaw);
      const pel = [0, p.hy, 0];
      const hip = (sx) => add(pel, rotY([sx * 0.09, 0, 0], p.py));
      const leg = (sx, al, kn) => {
        const h = hip(sx);
        const td = nrm([sx * p.sp, -Math.cos(al), Math.sin(al)]);
        const kneeP = add(h, mulv(td, 0.43));
        const sa = al - kn;
        const sd = nrm([sx * p.sp * 0.25, -Math.cos(sa), Math.sin(sa)]);
        const ank = add(kneeP, mulv(sd, 0.43));
        return { h, kneeP, ank, toe: add(ank, [0, -0.03, 0.15]), heel: add(ank, [0, -0.035, -0.035]) };
      };
      const Lg = leg(1, p.aL, p.kL), Rg = leg(-1, p.aR, p.kR);
      const up = rotX([0, 1, 0], p.lean);
      const at = (h) => add(pel, mulv(up, h));
      const shC = at(0.46);
      const shL = add(shC, rotY([0.17, 0, 0], p.tw)), shR = add(shC, rotY([-0.17, 0, 0], p.tw));
      const arm = (sx, sh, s1, b1, e1, c1) => {
        const ud = nrm([sx * Math.sin(b1), -Math.cos(s1) * Math.cos(b1), Math.sin(s1) * Math.cos(b1)]);
        const el = add(sh, mulv(rotY(ud, p.tw), 0.28));
        const fd = rotY(nrm([sx * (Math.sin(b1) - c1), -Math.cos(s1 + e1), Math.sin(s1 + e1)]), p.tw);
        return { sh, el, hand: add(el, mulv(fd, 0.25)), fd };
      };
      const AL = arm(1, shL, p.sL, p.bL, p.eL, p.cL), AR = arm(-1, shR, p.sR, p.bR, p.eR, p.cR);
      const neckB = at(0.49), neckT = add(neckB, rotX([0, 0.075, 0], p.lean * 0.4));
      const hy2 = p.tw + p.hYaw;
      const fwdH = rotY(rotX([0, 0, 1], p.hPitch), hy2), upH = rotY(rotX([0, 1, 0], p.hPitch), hy2), sideH = rotY([1, 0, 0], hy2);
      const headC = add(neckT, add(mulv(upH, 0.095), mulv(fwdH, 0.012)));
      const body = [], hands = [];
      const cap = (arr, p1, p2, r, col) => { const q = { k: 'c', a: Wl(p1), b: Wl(p2), r, col }; arr.push(q); return q; };
      const sph = (arr, p1, r, col) => { const q = { k: 's', a: Wl(p1), r, col }; arr.push(q); return q; };
      const shirt = a.shirtC, pants = a.pantsC, skin = a.skinC, shoe = a.shoesC, hair = a.hairC;
      cap(body, Lg.heel, Lg.toe, 0.042, shoe); cap(body, Rg.heel, Rg.toe, 0.042, shoe);
      cap(body, Lg.kneeP, Lg.ank, 0.05, pants); cap(body, Rg.kneeP, Rg.ank, 0.05, pants);
      cap(body, Lg.h, Lg.kneeP, 0.07, pants); cap(body, Rg.h, Rg.kneeP, 0.07, pants);
      cap(body, hip(1), hip(-1), 0.1, pants);
      cap(body, at(0.06), at(0.25), 0.125, shirt);
      const chest = cap(body, at(0.25), at(0.385), 0.142, shirt);
      cap(body, shL, shR, 0.07, shirt);
      cap(body, add(neckB, rotY([0.05, -0.012, 0.03], p.tw)), add(neckB, rotY([-0.05, -0.012, 0.03], p.tw)), 0.022, mix(shirt, WHITE, 0.55));
      cap(body, neckB, neckT, 0.043, skin);
      cap(body, AL.sh, AL.el, 0.05, shirt); cap(body, AR.sh, AR.el, 0.05, shirt);
      const armArr = st.split ? hands : body;
      const fore = a.longSleeve ? shirt : skin;
      const fL = cap(armArr, AL.el, AL.hand, 0.042, fore), fR = cap(armArr, AR.el, AR.hand, 0.042, fore);
      const hL = sph(armArr, add(AL.hand, mulv(AL.fd, 0.025)), 0.044, skin), hR = sph(armArr, add(AR.hand, mulv(AR.fd, 0.025)), 0.044, skin);
      const fwdW = Wd(fwdH);
      if (a.headset) {
        const HP = (f, u, sd) => add(headC, add(mulv(fwdH, f), add(mulv(upH, u), mulv(sideH, sd))));
        const dark = [38, 42, 52];
        cap(body, HP(-0.005, 0.02, 0.112), HP(-0.01, 0.112, 0), 0.013, dark);
        cap(body, HP(-0.01, 0.112, 0), HP(-0.005, 0.02, -0.112), 0.013, dark);
        sph(body, HP(0, -0.005, 0.112), 0.034, dark);
        sph(body, HP(0, -0.005, -0.112), 0.034, dark);
        cap(body, HP(0.01, -0.03, 0.115), HP(0.085, -0.075, 0.045), 0.008, dark);
        sph(body, HP(0.088, -0.077, 0.04), 0.014, mix(a.shirtC, WHITE, 0.1));
      }
      body.push({ k: 'h', a: Wl(headC), r: 0.17, fwd: fwdW, up: Wd(upH), side: Wd(sideH), skin, hair, style: a.style, blink: st.blink });
      if (a.style === 'longo') {
        const h0 = add(headC, add(mulv(fwdH, -0.055), mulv(upH, 0.01)));
        const h1 = add(add(headC, mulv(fwdH, -0.075)), [0, -0.23, 0]);
        const hp = cap(body, h0, h1, 0.078, hair);
        hp.dOverride = dep(mid(chest.a, chest.b)) + (dot(fwdW, TOCAM) > 0 ? 0.03 : -0.03);
      }
      if (st.prop) {
        const handD = Math.max(dep(hL.a), dep(hR.a)) + 0.002;
        const fwdT = rotY([0, 0, 1], p.tw);
        const yw = yaw + p.tw;
        let q = null;
        if (st.prop === 'prancheta') {
          const cp = Wl(add(mulv(add(AL.hand, AR.hand), 0.5), add(mulv(fwdT, 0.02), [0, 0.015, 0])));
          q = { k: 'f', a: cp, r: 0.18, fn: () => { boxR(G, cp[0], cp[2], yw, 0.11, 0.15, cp[1] - 0.008, cp[1] + 0.004, '#9A6A3F'); boxR(G, cp[0], cp[2], yw, 0.095, 0.13, cp[1] + 0.004, cp[1] + 0.008, '#F5F2EA'); boxR(G, cp[0], cp[2], yw, 0.03, 0.02, cp[1] + 0.008, cp[1] + 0.018, '#B8BEC8'); } };
        } else if (st.prop === 'camera') {
          const cp = Wl(add(mulv(add(AL.hand, AR.hand), 0.5), mulv(fwdT, 0.02)));
          const lens = add(cp, mulv(Wd(fwdT), 0.075));
          q = { k: 'f', a: cp, r: 0.14, fn: (ctx) => {
            boxR(G, cp[0], cp[2], yw, 0.075, 0.045, cp[1] - 0.045, cp[1] + 0.04, '#1E2230');
            const l = pr(lens);
            if (dot(Wd(fwdT), TOCAM) > 0) { ctx.fillStyle = '#0B0D12'; ctx.beginPath(); ctx.arc(l[0], l[1], 0.032 * S, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(140,170,220,0.6)'; ctx.beginPath(); ctx.arc(l[0] - 0.8, l[1] - 0.8, 0.012 * S, 0, TAU); ctx.fill(); }
          } };
        } else if (st.prop === 'papel') {
          const cp = Wl(add(AR.hand, add(mulv(fwdT, 0.06), [0, 0.01, 0])));
          q = { k: 'f', a: cp, r: 0.16, fn: () => { boxR(G, cp[0], cp[2], yw + 0.2, 0.105, 0.15, cp[1] - 0.003, cp[1] + 0.003, '#FBFBF8'); } };
        }
        if (q) { q.dOverride = handD; (st.split ? hands : body).push(q); }
      }
      return { body, hands, headC: Wl(headC) };
    };
    const bbOf = (arr) => {
      const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
      for (let i = 0; i < arr.length; i++) {
        const q = arr[i];
        const pts = q.b ? [q.a, q.b] : [q.a];
        for (let j = 0; j < pts.length; j++) {
          const v = pts[j];
          if (v[0] - q.r < b[0]) b[0] = v[0] - q.r; if (v[0] + q.r > b[1]) b[1] = v[0] + q.r;
          if (v[1] - q.r < b[2]) b[2] = v[1] - q.r; if (v[1] + q.r > b[3]) b[3] = v[1] + q.r;
          if (v[2] - q.r < b[4]) b[4] = v[2] - q.r; if (v[2] + q.r > b[5]) b[5] = v[2] + q.r;
        }
      }
      return b;
    };
    const drawFace = (ctx, h) => {
      const R = 0.105;
      const P3 = (f, u, s) => add(h.a, add(mulv(h.fwd, f * R), add(mulv(h.up, u * R), mulv(h.side, s * R))));
      const vis = (f, u, s) => dot(nrm(add(mulv(h.fwd, f), add(mulv(h.up, u), mulv(h.side, s)))), TOCAM) > 0.12;
      const er = Math.max(1.05, 0.013 * S);
      ctx.lineCap = 'round';
      for (const sx of [1, -1]) {
        if (!vis(0.9, 0.1, sx * 0.38)) continue;
        const e = pr(P3(0.9, 0.1, sx * 0.38));
        ctx.fillStyle = '#1D1819';
        if (h.blink) ctx.fillRect(e[0] - er, e[1] - 0.45, er * 2, 0.9);
        else { ctx.beginPath(); ctx.arc(e[0], e[1], er, 0, TAU); ctx.fill(); }
        const b0 = pr(P3(0.86, 0.42, sx * 0.2)), b1 = pr(P3(0.78, 0.46, sx * 0.55));
        ctx.strokeStyle = cs(mul(h.hair, 0.85)); ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.stroke();
        if (vis(0.75, -0.2, sx * 0.6)) {
          const k2 = pr(P3(0.78, -0.22, sx * 0.55));
          ctx.fillStyle = 'rgba(232,110,110,0.2)'; ctx.beginPath(); ctx.arc(k2[0], k2[1], 1.9, 0, TAU); ctx.fill();
        }
      }
      if (vis(1, -0.05, 0)) {
        const n = pr(P3(1.0, -0.12, 0));
        ctx.fillStyle = cs(mul(h.skin, 0.72), 0.55); ctx.beginPath(); ctx.arc(n[0] + 0.4, n[1] + 0.3, 0.95, 0, TAU); ctx.fill();
      }
      if (vis(0.95, -0.45, 0)) {
        const m0 = pr(P3(0.9, -0.42, 0.22)), m1 = pr(P3(0.9, -0.42, -0.22)), mc = pr(P3(0.97, -0.55, 0));
        ctx.strokeStyle = '#8B3F3B'; ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.quadraticCurveTo(mc[0], mc[1], m1[0], m1[1]); ctx.stroke();
      }
    };
    const drawHead = (ctx, h) => {
      const c = h.a, dc = dep(c);
      const blobs = HAIR[h.style].map((b) => { const w = add(c, add(mulv(h.side, b[0]), add(mulv(h.up, b[1]), mulv(h.fwd, b[2])))); return { w, r: b[3], d: dep(w) }; });
      blobs.sort((p, q) => q.d - p.d);
      const ears = [1, -1].map((sx) => { const w = add(c, add(mulv(h.side, sx * 0.1), mulv(h.fwd, -0.01))); return { w, d: dep(w) }; });
      const q0 = pr(c);
      const hairFill = (list) => {
        if (!list.length) return;
        ctx.beginPath();
        for (const b of list) { const q = pr(b.w), r = b.r * S; ctx.moveTo(q[0] + r, q[1]); ctx.arc(q[0], q[1], r, 0, TAU); }
        const Rr = 0.17 * S;
        const gr = ctx.createRadialGradient(q0[0] + LS[0] * Rr * 0.45, q0[1] + LS[1] * Rr * 0.45, Rr * 0.05, q0[0], q0[1], Rr);
        gr.addColorStop(0, cs(mix(h.hair, WHITE, 0.2))); gr.addColorStop(0.5, cs(h.hair)); gr.addColorStop(1, cs(mul(h.hair, 0.6)));
        ctx.fillStyle = gr; ctx.fill();
        if (h.style === 'cacheado') {
          ctx.fillStyle = cs(mix(h.hair, WHITE, 0.16), 0.45);
          for (const b of list) { const q = pr(b.w), r = b.r * S; ctx.beginPath(); ctx.arc(q[0] + LS[0] * r * 0.35, q[1] + LS[1] * r * 0.35, r * 0.32, 0, TAU); ctx.fill(); }
        }
      };
      for (const e of ears) if (e.d > dc) { const q = pr(e.w); sphere(ctx, q[0], q[1], 0.024 * S, h.skin); }
      hairFill(blobs.filter((b) => b.d > dc));
      sphere(ctx, q0[0], q0[1], 0.105 * S, h.skin);
      for (const e of ears) if (e.d <= dc) { const q = pr(e.w); sphere(ctx, q[0], q[1], 0.024 * S, h.skin); }
      hairFill(blobs.filter((b) => b.d <= dc));
      if (dot(h.fwd, TOCAM) > -0.1) drawFace(ctx, h);
    };
    const drawGroup = (arr) => {
      const ctx = G.c;
      for (let i = 0; i < arr.length; i++) {
        const q = arr[i];
        q.d = q.dOverride != null ? q.dOverride : dep(q.b ? mid(q.a, q.b) : q.a);
      }
      arr.sort((p, q) => q.d - p.d);
      for (let i = 0; i < arr.length; i++) {
        const q = arr[i];
        reset(G);
        if (q.k === 'c') capsule(ctx, pr(q.a), pr(q.b), q.r * S, q.col);
        else if (q.k === 's') { const s0 = pr(q.a); sphere(ctx, s0[0], s0[1], q.r * S, q.col); }
        else if (q.k === 'h') drawHead(ctx, q);
        else if (q.k === 'f') q.fn(ctx);
      }
    };

    // ---------- furniture ----------
    const smallLeaves = (g, x, y, z, seed, k) => {
      const R = rng(seed), ctx = g.c, L = [];
      for (let i = 0; i < 9; i++) {
        const an = R() * TAU, rad = (0.01 + R() * 0.04) * k;
        const c0 = [x + Math.cos(an) * rad, y + R() * 0.05 * k, z + Math.sin(an) * rad];
        const tip = [c0[0] + Math.cos(an) * 0.07 * k, c0[1] + (0.03 + R() * 0.05) * k, c0[2] + Math.sin(an) * 0.07 * k];
        L.push({ c0, tip, d: dep(c0), v: 0.8 + R() * 0.4 });
      }
      L.sort((p, q) => q.d - p.d);
      for (const lf of L) {
        const a = pr(lf.c0), b = pr(lf.tip);
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, wd = 0.02 * k * S;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo((a[0] + b[0]) / 2 + nx * wd, (a[1] + b[1]) / 2 + ny * wd, b[0], b[1]);
        ctx.quadraticCurveTo((a[0] + b[0]) / 2 - nx * wd, (a[1] + b[1]) / 2 - ny * wd, a[0], a[1]);
        ctx.fillStyle = cs(mul([74, 140, 86], lf.v)); ctx.fill();
      }
    };
    const drawPlant = (g, x, z, k, seed) => {
      const R = rng(seed), ctx = g.c;
      cyl(g, x, z, 0, 0.36 * k, 0.17 * k, '#E7E3DC', '#E7E3DC');
      const t = pr([x, 0.355 * k, z]);
      ctx.beginPath(); ctx.ellipse(t[0], t[1], 0.15 * k * S, 0.15 * k * S * sP, 0, 0, TAU); ctx.fillStyle = '#3B2A1E'; ctx.fill();
      const leaves = [];
      for (let i = 0; i < 38; i++) {
        const an = R() * TAU, hgt = (0.5 + R() * 0.8) * k;
        const rad = (0.04 + R() * 0.26) * k;
        const c0 = [x + Math.cos(an) * rad, hgt, z + Math.sin(an) * rad];
        const len = (0.17 + R() * 0.13) * k;
        const tip = [c0[0] + Math.cos(an) * len * 0.85, c0[1] + (R() - 0.35) * len * 0.7, c0[2] + Math.sin(an) * len * 0.85];
        const greens = [[58, 122, 76], [74, 145, 88], [46, 104, 66], [92, 160, 98]];
        leaves.push({ c0, tip, wid: len * (0.3 + R() * 0.12), d: dep(c0), col: greens[Math.floor(R() * 4)], v: 0.78 + R() * 0.35 + (hgt / k - 0.5) * 0.18 });
      }
      ctx.strokeStyle = '#3E5A36'; ctx.lineWidth = 1.2;
      const base = pr([x, 0.34 * k, z]);
      for (let i = 0; i < leaves.length; i += 3) { const b2 = pr(leaves[i].c0); ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.quadraticCurveTo(base[0], (base[1] + b2[1]) / 2, b2[0], b2[1]); ctx.stroke(); }
      leaves.sort((p, q) => q.d - p.d);
      for (const lf of leaves) {
        const a = pr(lf.c0), b = pr(lf.tip);
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, wd = lf.wid * S * 0.5;
        const col = mul(lf.col, lf.v);
        const gr = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
        gr.addColorStop(0, cs(mul(col, 0.75))); gr.addColorStop(1, cs(mix(col, WHITE, 0.12)));
        ctx.beginPath(); ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo((a[0] + b[0]) / 2 + nx * wd, (a[1] + b[1]) / 2 + ny * wd, b[0], b[1]);
        ctx.quadraticCurveTo((a[0] + b[0]) / 2 - nx * wd, (a[1] + b[1]) / 2 - ny * wd, a[0], a[1]);
        ctx.fillStyle = gr; ctx.fill();
        ctx.strokeStyle = cs(mul(col, 0.6), 0.6); ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] * 0.85 + a[0] * 0.15, b[1] * 0.85 + a[1] * 0.15); ctx.stroke();
      }
    };
    const drawDesk = (g, a, idx) => {
      const px = a.px, row = a.row;
      const z0 = (row < 0 ? -0.775 : 0.025) + a.oz, z1 = (row < 0 ? -0.025 : 0.775) + a.oz;
      const near = row < 0 ? z0 : z1, inw = row < 0 ? 1 : -1, far = row < 0 ? z1 : z0, rs = row < 0 ? -1 : 1;
      const ctx = g.c;
      box(g, px - 0.77, px - 0.73, 0, 0.71, z0 + 0.05, z1 - 0.05, '#363D4E', { edgeA: 0.08 });
      box(g, px - 0.73, px + 0.73, 0.3, 0.7, far - inw * 0.06, far - inw * 0.04, '#465068', { edgeA: 0.06 });
      box(g, px + 0.73, px + 0.77, 0, 0.71, z0 + 0.05, z1 - 0.05, '#363D4E', { edgeA: 0.08 });
      box(g, px - 0.8, px + 0.8, 0.71, 0.74, z0, z1, '#D6B88E', { side: '#B8956A', front: '#B8956A', edgeA: 0.3 });
      onTop(g, px - 0.8, 0.7402, z0);
      const R = rng(idx * 97 + 13);
      ctx.lineWidth = 0.6;
      for (let k = 0; k < 14; k++) {
        const v = R() * 75;
        ctx.strokeStyle = 'rgba(120,80,40,' + (0.05 + R() * 0.06).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(R() * 20, v);
        ctx.bezierCurveTo(50, v + (R() - 0.5) * 3, 110, v + (R() - 0.5) * 3, 160 - R() * 20, v + (R() - 0.5) * 2);
        ctx.stroke();
      }
      reset(g);
      const L = (u, v) => [px + u, near + inw * v];
      const acc = [];
      acc.push({ p: L(0, 0.15), f: () => {
        const p0 = L(-0.22, 0.08), p1 = L(0.22, 0.22);
        box(g, p0[0], p1[0], 0.74, 0.758, p0[1], p1[1], '#E4E7EC', { edgeA: 0.5 });
        onTop(g, Math.min(p0[0], p1[0]), 0.7585, Math.min(p0[1], p1[1]));
        ctx.fillStyle = 'rgba(90,100,120,0.32)';
        for (let r2 = 0; r2 < 4; r2++) for (let k = 0; k < 14; k++) ctx.fillRect(1.5 + k * 2.95, 1.5 + r2 * 3.0, 2.3, 2.2);
        reset(g);
      } });
      acc.push({ p: L(rs * 0.36, 0.16), f: () => {
        const c0 = L(rs * 0.36, 0.16);
        box(g, c0[0] - 0.1, c0[0] + 0.1, 0.74, 0.743, c0[1] - 0.085, c0[1] + 0.085, '#2B3142', { edge: false });
        box(g, c0[0] - 0.028, c0[0] + 0.028, 0.743, 0.765, c0[1] - 0.045, c0[1] + 0.045, '#EEF0F3', { edgeA: 0.5 });
      } });
      acc.push({ p: L(-rs * 0.6, 0.42), f: () => {
        const m = L(-rs * 0.6, 0.42);
        cyl(g, m[0], m[1], 0.74, 0.835, 0.042, a.shirtC, mix(a.shirtC, WHITE, 0.2));
        const top = pr([m[0], 0.835, m[1]]);
        ctx.beginPath(); ctx.ellipse(top[0], top[1], 0.034 * S, 0.034 * S * sP, 0, 0, TAU); ctx.fillStyle = '#4A2C1A'; ctx.fill();
        const hnd = pr([m[0] + 0.05, 0.79, m[1]]);
        ctx.strokeStyle = cs(mul(a.shirtC, 0.75)); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(hnd[0], hnd[1], 0.022 * S, -1.2, 1.2); ctx.stroke();
      } });
      acc.push({ p: L(-rs * 0.34, 0.22), f: () => {
        const n0 = L(-rs * 0.34, 0.22);
        box(g, n0[0] - 0.1, n0[0] + 0.1, 0.74, 0.748, n0[1] - 0.14, n0[1] + 0.14, '#F3F0E8', { edgeA: 0.6 });
        onTop(g, n0[0] - 0.1, 0.7485, n0[1] - 0.14);
        ctx.fillStyle = 'rgba(80,100,150,0.25)';
        for (let k = 0; k < 9; k++) ctx.fillRect(2, 3 + k * 2.6, 13 + ((k * 7) % 5), 0.5);
        reset(g);
        const p1 = pr([n0[0] + 0.07, 0.752, n0[1] - 0.05]), p2 = pr([n0[0] + 0.12, 0.752, n0[1] + 0.07]);
        ctx.strokeStyle = '#2B4C8C'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
      } });
      if (idx % 2 === 0) {
        acc.push({ p: L(rs * 0.64, 0.55), f: () => { const q = L(rs * 0.64, 0.55); cyl(g, q[0], q[1], 0.74, 0.83, 0.05, '#E9E6E0', '#3B2A1E'); smallLeaves(g, q[0], 0.83, q[1], idx * 31 + 5, 1); } });
      } else {
        acc.push({ p: L(rs * 0.62, 0.58), f: () => {
          const q = L(rs * 0.62, 0.58);
          box(g, q[0] - 0.12, q[0] + 0.12, 0.74, 0.765, q[1] - 0.16, q[1] + 0.16, '#3A6EA5', { edgeA: 0.4 });
          box(g, q[0] - 0.11, q[0] + 0.11, 0.765, 0.785, q[1] - 0.15, q[1] + 0.15, '#E8B23A', { edgeA: 0.4 });
          box(g, q[0] - 0.1, q[0] + 0.1, 0.785, 0.8, q[1] - 0.14, q[1] + 0.14, '#F3F0E8', { edgeA: 0.4 });
        } });
      }
      acc.sort((p, q) => dep([q.p[0], 0.75, q.p[1]]) - dep([p.p[0], 0.75, p.p[1]]));
      for (const it of acc) { reset(g); it.f(); }
    };
    const drawDivider = (g, px) => {
      box(g, px - 0.8, px + 0.8, 0.74, 1.12, -0.02, 0.02, '#8A97B0', { edgeA: 0.12 });
      box(g, px - 0.81, px + 0.81, 1.12, 1.135, -0.026, 0.026, '#CDD3DC', { edgeA: 0.4 });
      onBack(g, px - 0.8, 1.12, 0.0205);
      const ctx = g.c;
      const notes = [[22, 9, '#FFE07A'], [31, 12, '#F7A8C2'], [128, 10, '#9FE3B4']];
      for (const n of notes) { ctx.fillStyle = face(n[2], NZ); ctx.fillRect(n[0], n[1], 7, 7); }
      reset(g);
    };
    const drawMonitor = (g, px, row, oz) => {
      const s = row < 0 ? -1 : 1;
      box(g, px - 0.11, px + 0.11, 0.74, 0.752, oz + s * 0.06, oz + s * 0.2, '#2A2F3D', { edgeA: 0.25 });
      const neck = () => box(g, px - 0.022, px + 0.022, 0.752, 0.98, oz + s * 0.095, oz + s * 0.12, '#2A2F3D', { edgeA: 0.2 });
      const panel = () => box(g, px - 0.29, px + 0.29, 0.92, 1.27, oz + s * 0.12, oz + s * 0.145, row < 0 ? '#2A3040' : '#1C2130', { top: '#2B3143', side: '#252A39', edgeA: 0.22 });
      if (row < 0) {
        panel(); neck();
        onBack(g, px - 0.29, 1.27, oz - 0.1195);
        const ctx = g.c;
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.arc(29, 17.5, 2.2, 0, TAU); ctx.fill();
        reset(g);
      } else { neck(); panel(); }
    };
    const drawChairSeat = (g, yaw) => {
      const parts = [];
      for (let k = 0; k < 5; k++) {
        const an = (k * TAU) / 5 + 0.31;
        const cx = 0.14 * Math.sin(an), cz = 0.14 * Math.cos(an);
        parts.push({ d: dep([cx, 0.07, cz]), f: () => {
          boxR(g, cx, cz, an, 0.018, 0.14, 0.045, 0.075, '#2C313C');
          const w = pr([0.27 * Math.sin(an), 0.03, 0.27 * Math.cos(an)]);
          g.c.fillStyle = '#16191F'; g.c.beginPath(); g.c.arc(w[0], w[1], 0.028 * S, 0, TAU); g.c.fill();
        } });
      }
      parts.sort((p, q) => q.d - p.d);
      for (const p of parts) p.f();
      cyl(g, 0, 0, 0.075, 0.42, 0.024, '#5A606E');
      const sc = rotY([0, 0, 0.02], yaw);
      boxR(g, sc[0], sc[2], yaw, 0.2, 0.18, 0.39, 0.415, '#3A3F4C');
      boxR(g, sc[0], sc[2], yaw, 0.235, 0.22, 0.415, 0.48, '#323A4F');
    };
    const drawChairBack = (g, yaw) => {
      const post = rotY([0, 0, -0.2], yaw), back = rotY([0, 0, -0.245], yaw);
      const fp = () => boxR(g, post[0], post[2], yaw, 0.025, 0.015, 0.41, 0.62, '#3A3F4C');
      const fb = () => boxR(g, back[0], back[2], yaw, 0.215, 0.032, 0.58, 1.06, '#323A4F');
      if (Math.abs(yaw) < 0.1) { fb(); fp(); } else { fp(); fb(); }
    };
    const drawKiosk = (g) => {
      box(g, -2.98, -1.92, 0, 0.06, -3.73, -3.24, '#2B3040', { edge: false });
      box(g, -3.0, -1.9, 0.06, 0.96, -3.75, -3.2, '#ECE8E0');
      onBack(g, -3.0, 0.96, -3.1995);
      const ctx = g.c;
      ctx.fillStyle = face('#2A9D8F', NZ); ctx.fillRect(0, 56, 110, 12);
      ctx.fillStyle = face('#2A9D8F', NZ); ctx.beginPath(); ctx.arc(55, 28, 13, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(46, 37); ctx.lineTo(43, 45); ctx.lineTo(52, 40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = face('#F4F1EA', NZ);
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(55 + k * 6, 28, 2, 0, TAU); ctx.fill(); }
      reset(g);
      box(g, -3.04, -1.86, 0.96, 1.0, -3.77, -3.17, '#C9A57B', { side: '#A88660', front: '#A88660', edgeA: 0.35 });
    };
    const drawCabinets = (g) => {
      const ctx = g.c;
      for (const xr of [[0.3, 0.8], [0.8, 1.3]]) {
        box(g, xr[0], xr[1], 0, 1.05, -3.75, -3.15, '#B3BBC7', { edgeA: 0.25 });
        onBack(g, xr[0], 1.05, -3.1495);
        for (let k = 0; k < 3; k++) {
          const y = 3 + k * 33.5;
          if (xr[0] === 0.8 && k === 0) { ctx.fillStyle = '#20252F'; ctx.fillRect(2.5, y, 45, 31); continue; }
          ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.8; ctx.strokeRect(2.5, y, 45, 31);
          ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(2.5, y + 31); ctx.lineTo(47.5, y + 31); ctx.lineTo(47.5, y); ctx.stroke();
          ctx.fillStyle = '#5E6677'; ctx.fillRect(17, y + 8, 16, 3);
          ctx.fillStyle = face('#F2EFE8', NZ); ctx.fillRect(19, y + 15, 12, 6);
        }
        reset(g);
      }
      const bind = [[0.36, '#D64550'], [0.43, '#2A9D8F'], [0.5, '#E8B23A'], [0.57, '#5DA9E9']];
      for (const b of bind) box(g, b[0], b[0] + 0.06, 1.05, 1.32, -3.7, -3.44, b[1], { edgeA: 0.3 });
      cyl(g, 1.12, -3.48, 1.05, 1.15, 0.06, '#E9E6E0', '#3B2A1E');
      smallLeaves(g, 1.12, 1.15, -3.48, 77, 1.3);
    };
    const BOXES = [[-4.3, -3.8, 0.12, 0.52, -3.68, -3.3], [-3.78, -3.3, 0.12, 0.46, -3.68, -3.32], [-4.3, -3.85, 0.12, 0.44, -3.28, -3.02], [-3.82, -3.3, 0.12, 0.58, -3.3, -3.02], [-4.22, -3.86, 0.52, 0.82, -3.64, -3.34]];
    const drawBoxes = (g) => {
      const ctx = g.c;
      box(g, -4.35, -3.25, 0, 0.12, -3.7, -3.0, '#A27A4E', { side: '#8C6842', front: '#8C6842', edgeA: 0.2 });
      onBack(g, -4.35, 0.12, -2.9995);
      ctx.fillStyle = 'rgba(30,20,10,0.55)'; for (const xx of [25, 55, 85]) ctx.fillRect(xx, 3, 6, 6);
      reset(g);
      const list = BOXES.slice().sort((p, q) => dep(center(q)) - dep(center(p)));
      for (const b of list) {
        box(g, b[0], b[1], b[2], b[3], b[4], b[5], '#C99A62', { edgeA: 0.22 });
        onTop(g, b[0], b[3] + 0.0005, (b[4] + b[5]) / 2 - 0.03);
        ctx.fillStyle = face('#E7C995', NY); ctx.fillRect(0, 0, (b[1] - b[0]) * 100, 6);
        reset(g);
        onBack(g, b[0] + 0.05, b[3] - 0.06, b[5] + 0.0005);
        ctx.fillStyle = face('#F6F3EC', NZ); ctx.fillRect(0, 0, 14, 9);
        ctx.fillStyle = 'rgba(40,40,50,0.45)'; for (let k = 0; k < 3; k++) ctx.fillRect(2, 2 + k * 2.3, 9 - k * 2, 0.8);
        reset(g);
      }
    };
    const drawPrinter = (g) => {
      const ctx = g.c;
      box(g, -5, -4.45, 0, 0.72, 2.45, 3.15, '#E2DED5', { edgeA: 0.3 });
      onLeft(g, -4.4495, 0.72, 3.15);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 0.8; ctx.strokeRect(3, 4, 32, 64); ctx.strokeRect(37, 4, 32, 64);
      ctx.fillStyle = '#7A808C'; ctx.fillRect(31, 30, 2, 9); ctx.fillRect(39, 30, 2, 9);
      reset(g);
      box(g, -4.95, -4.55, 0.72, 0.98, 2.55, 3.05, '#D8DBE1', { top: '#C9CDD4', edgeA: 0.4 });
      onTop(g, -4.93, 0.9805, 2.6);
      ctx.fillStyle = 'rgba(30,34,44,0.75)'; ctx.fillRect(2, 4, 20, 32);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(4, 6, 16, 26);
      reset(g);
      onLeft(g, -4.5495, 0.98, 3.05);
      ctx.fillStyle = 'rgba(30,34,44,0.7)'; ctx.fillRect(8, 14, 30, 3);
      ctx.fillStyle = 'rgba(30,34,44,0.35)'; ctx.fillRect(36, 4, 8, 5);
      reset(g);
      box(g, -4.55, -4.38, 0.8, 0.808, 2.66, 2.94, '#BFC4CC', { edge: false });
    };
    const drawPhoto = (g) => {
      box(g, 3.95, 4.8, 0.76, 1.62, -3.72, -3.69, '#F7F6F2', { edgeA: 0.3 });
      const legs = [[3.92, -3.68], [4.79, -3.68], [3.92, -3.06], [4.79, -3.06]].sort((p, q) => dep([q[0], 0.3, q[1]]) - dep([p[0], 0.3, p[1]]));
      for (const l of legs) box(g, l[0], l[0] + 0.035, 0, 0.74, l[1], l[1] + 0.035, '#9AA3B0', { edgeA: 0.2 });
      box(g, 3.9, 4.85, 0.74, 0.77, -3.7, -3.0, '#F0F0EE', { side: '#D9D9D6', front: '#D9D9D6', edgeA: 0.4 });
      cyl(g, 4.37, -3.35, 0.77, 0.79, 0.12, '#C9CED6', '#E3E6EB');
    };
    const drawCoffee = (g) => {
      const ctx = g.c;
      box(g, -5, -4.45, 0, 0.88, -3.7, -2.6, '#8A6A4E', { edgeA: 0.2 });
      onLeft(g, -4.4495, 0.86, -2.62);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.8; ctx.strokeRect(3, 3, 51, 78); ctx.strokeRect(56, 3, 51, 78);
      ctx.fillStyle = '#D8D2C6'; ctx.fillRect(49, 36, 2, 9); ctx.fillRect(59, 36, 2, 9);
      reset(g);
      box(g, -5, -4.42, 0.88, 0.92, -3.72, -2.58, '#ECE8E1', { edgeA: 0.5 });
      const items = [
        { p: [-4.8, -3.4], f: () => { box(g, -4.97, -4.64, 0.92, 1.32, -3.58, -3.22, '#2B2F38', { top: '#3A3F4A', edgeA: 0.3 }); onLeft(g, -4.6395, 1.28, -3.24); ctx.fillStyle = 'rgba(200,206,215,0.85)'; ctx.fillRect(4, 4, 28, 10); ctx.fillStyle = 'rgba(20,22,28,0.9)'; ctx.fillRect(8, 20, 20, 14); ctx.fillStyle = 'rgba(200,206,215,0.7)'; ctx.fillRect(6, 30, 24, 3); reset(g); } },
        { p: [-4.55, -3.0], f: () => cyl(g, -4.55, -3.0, 0.92, 0.99, 0.035, '#F2EFE9', '#4A2C1A') },
        { p: [-4.62, -2.82], f: () => cyl(g, -4.62, -2.82, 0.92, 0.99, 0.035, '#D64550', '#4A2C1A') },
        { p: [-4.82, -2.75], f: () => cyl(g, -4.82, -2.75, 0.92, 1.06, 0.045, '#C9D6E2') }
      ];
      items.sort((p, q) => dep([q.p[0], 1, q.p[1]]) - dep([p.p[0], 1, p.p[1]]));
      for (const it of items) { reset(g); it.f(); }
    };
    const drawCooler = (g) => {
      box(g, -4.92, -4.58, 0, 0.95, -2.42, -2.08, '#E9ECF0', { edgeA: 0.4 });
      onLeft(g, -4.5795, 0.9, -2.12);
      g.c.fillStyle = 'rgba(40,60,90,0.5)'; g.c.fillRect(10, 18, 7, 4); g.c.fillRect(20, 18, 7, 4);
      reset(g);
      cyl(g, -4.75, -2.25, 0.95, 1.38, 0.125, '#9CC9E8', '#BFE0F4', 0.85);
    };

    const STATIC = [];
    const SHADOWS = [];
    const AOS = [];
    const addStatic = (bb, draw, shadow, ao, render) => {
      STATIC.push({ bb, draw, render: render || bb });
      (shadow || [bb]).forEach((s) => SHADOWS.push(s));
      (ao == null ? [bb] : ao).forEach((s) => AOS.push(s));
    };
    agents.forEach((a, idx) => {
      const px = a.px, z0 = (a.row < 0 ? -0.775 : 0.025) + a.oz, z1 = (a.row < 0 ? -0.025 : 0.775) + a.oz;
      addStatic([px - 0.8, px + 0.8, 0, 0.74, z0, z1], (g) => drawDesk(g, a, idx),
        [[px - 0.8, px + 0.8, 0.71, 0.74, z0, z1], [px - 0.77, px - 0.73, 0, 0.71, z0 + 0.05, z1 - 0.05], [px + 0.73, px + 0.77, 0, 0.71, z0 + 0.05, z1 - 0.05]],
        [[px - 0.8, px - 0.7, 0, 0.01, z0, z1], [px + 0.7, px + 0.8, 0, 0.01, z0, z1]],
        [px - 0.8, px + 0.8, 0, 1.0, z0, z1]);
      const s = a.row < 0 ? -1 : 1;
      SHADOWS.push([px - 0.29, px + 0.29, 0.92, 1.27, a.oz + Math.min(s * 0.12, s * 0.145), a.oz + Math.max(s * 0.12, s * 0.145)]);
    });
    PODX.forEach((px) => addStatic([px - 0.81, px + 0.81, 0.74, 1.135, -0.026, 0.026], (g) => drawDivider(g, px), null, []));
    addStatic([-3.04, -1.86, 0, 1.0, -3.77, -3.17], drawKiosk);
    addStatic([0.3, 1.3, 0, 1.05, -3.75, -3.15], drawCabinets, null, null, [0.3, 1.3, 0, 1.45, -3.75, -3.15]);
    addStatic([-4.35, -3.25, 0, 0.82, -3.7, -3.0], drawBoxes);
    addStatic([-5, -4.38, 0, 0.98, 2.45, 3.15], drawPrinter);
    addStatic([3.9, 4.85, 0, 1.62, -3.72, -3.0], drawPhoto, [[3.9, 4.85, 0.74, 0.77, -3.7, -3.0], [3.95, 4.8, 0.76, 1.62, -3.72, -3.69]], [[3.9, 4.85, 0, 0.01, -3.7, -3.0]]);
    addStatic([-5, -4.42, 0, 1.34, -3.72, -2.58], drawCoffee);
    addStatic([-4.92, -4.58, 0, 1.4, -2.42, -2.08], drawCooler);
    [[-4.45, 3.3, 1.15, 5], [4.55, -1.0, 1.0, 9], [1.5, -3.45, 0.95, 13]].forEach((pl) => {
      const x = pl[0], z = pl[1], k = pl[2];
      addStatic([x - 0.45 * k, x + 0.45 * k, 0, 1.45 * k, z - 0.45 * k, z + 0.45 * k], (g) => drawPlant(g, x, z, k, pl[3]),
        [[x - 0.24 * k, x + 0.24 * k, 0.45 * k, 1.3 * k, z - 0.24 * k, z + 0.24 * k], [x - 0.17 * k, x + 0.17 * k, 0, 0.36 * k, z - 0.17 * k, z + 0.17 * k]],
        [[x - 0.17 * k, x + 0.17 * k, 0, 0.01, z - 0.17 * k, z + 0.17 * k]]);
    });

    // ---------- background ----------
    const SUN = [-0.2, -0.72, 0.66];
    const sunHit = (x, y) => { const t = y / 0.72; return [x + SUN[0] * t, 0, Z0 + SUN[2] * t]; };
    const PANES = [[1.76, 2.62, 1.06, 1.71], [2.68, 3.54, 1.06, 1.71], [1.76, 2.62, 1.77, 2.19], [2.68, 3.54, 1.77, 2.19]];
    const lowCanvas = () => {
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(W * 0.25); cv.height = Math.ceil(H * 0.25);
      const c = cv.getContext('2d');
      c.setTransform(0.25, 0, 0, 0.25, 0, 0);
      return { cv, c };
    };
    const fillPts = (c, pts) => { c.beginPath(); for (let i = 0; i < pts.length; i++) { if (i) c.lineTo(pts[i][0], pts[i][1]); else c.moveTo(pts[i][0], pts[i][1]); } c.closePath(); c.fill(); };
    const drawFloor = (g) => {
      const ctx = g.c;
      onTop(g, X0, 0, Z0);
      const baseC = hx('#B5874F'), lf = lit(NY);
      ctx.fillStyle = cs(mul(baseC, lf)); ctx.fillRect(0, 0, 1000, 750);
      const R = rng(7), pw = 16;
      for (let row = 0; row * pw < 750; row++) {
        let a = -R() * 160;
        const y0 = row * pw;
        while (a < 1000) {
          const len = 90 + R() * 110;
          const col = mul(baseC, (0.86 + R() * 0.24) * lf);
          const xa = Math.max(0, a), xb = Math.min(1000, a + len);
          ctx.fillStyle = cs(col); ctx.fillRect(xa, y0, xb - xa, pw);
          ctx.strokeStyle = cs(mul(col, 0.8), 0.35); ctx.lineWidth = 0.5;
          for (let k = 0; k < 3; k++) {
            const yy = y0 + 2 + R() * (pw - 4);
            ctx.beginPath(); ctx.moveTo(xa, yy);
            ctx.bezierCurveTo(xa + (xb - xa) * 0.3, yy + (R() - 0.5) * 2.5, xa + (xb - xa) * 0.7, yy + (R() - 0.5) * 2.5, xb, yy + (R() - 0.5) * 2);
            ctx.stroke();
          }
          if (a > 0) { ctx.fillStyle = 'rgba(60,36,18,0.35)'; ctx.fillRect(a - 0.4, y0, 0.8, pw); }
          a += len;
        }
        ctx.fillStyle = 'rgba(60,36,18,0.3)'; ctx.fillRect(0, y0 - 0.35, 1000, 0.7);
      }
      let gr = ctx.createLinearGradient(0, 0, 0, 60);
      gr.addColorStop(0, 'rgba(10,8,6,0.32)'); gr.addColorStop(1, 'rgba(10,8,6,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 1000, 60);
      gr = ctx.createLinearGradient(0, 0, 60, 0);
      gr.addColorStop(0, 'rgba(10,8,6,0.32)'); gr.addColorStop(1, 'rgba(10,8,6,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 60, 750);
      gr = ctx.createRadialGradient(520, 380, 40, 520, 380, 640);
      gr.addColorStop(0, 'rgba(255,236,210,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0.1)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 1000, 750);
      reset(g);
    };
    const drawRug = (g) => {
      const ctx = g.c;
      fill3(g, [[-4.05, 0, 2.0], [4.05, 0, 2.0], [4.05, 0.012, 2.0], [-4.05, 0.012, 2.0]], face('#33463F', NZ));
      fill3(g, [[4.05, 0, 2.0], [4.05, 0, -2.0], [4.05, 0.012, -2.0], [4.05, 0.012, 2.0]], face('#33463F', NX));
      onTop(g, -4.05, 0.012, -2.0);
      ctx.fillStyle = face('#4F6B65', NY); ctx.fillRect(0, 0, 810, 400);
      const R = rng(11);
      for (let k = 0; k < 2600; k++) { ctx.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'; ctx.fillRect(R() * 810, R() * 400, 1 + R() * 3, 0.8); }
      ctx.strokeStyle = face('#3C524D', NY); ctx.lineWidth = 12; ctx.strokeRect(6, 6, 798, 388);
      ctx.setLineDash([9, 7]); ctx.strokeStyle = 'rgba(240,228,204,0.75)'; ctx.lineWidth = 1.6; ctx.strokeRect(20, 20, 770, 360); ctx.setLineDash([]);
      reset(g);
    };
    const drawStaticShadows = (g) => {
      const s1 = lowCanvas(), s2 = lowCanvas();
      s1.c.fillStyle = '#000';
      for (const bb of SHADOWS) fillPts(s1.c, hull(corners(bb).map((p) => pr(toFloor(p)))));
      s2.c.fillStyle = '#000';
      for (const bb of AOS) { const e = 0.07; fillPts(s2.c, [[bb[0] - e, 0, bb[4] - e], [bb[1] + e, 0, bb[4] - e], [bb[1] + e, 0, bb[5] + e], [bb[0] - e, 0, bb[5] + e]].map(pr)); }
      const ctx = g.c;
      ctx.save(); reset(g); clipFloor(g);
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = 0.26; ctx.drawImage(s1.cv, 0, 0, W, H);
      ctx.globalAlpha = 0.28; ctx.drawImage(s2.cv, 0, 0, W, H);
      ctx.restore(); reset(g);
    };
    const drawSun = (g) => {
      const s1 = lowCanvas();
      s1.c.fillStyle = '#FFE2AA';
      for (const p of PANES) fillPts(s1.c, [sunHit(p[0], p[2]), sunHit(p[1], p[2]), sunHit(p[1], p[3]), sunHit(p[0], p[3])].map(pr));
      const ctx = g.c;
      ctx.save(); reset(g); clipFloor(g);
      ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.42; ctx.drawImage(s1.cv, 0, 0, W, H);
      ctx.restore();
      ctx.save(); reset(g);
      const wpts = [[1.7, 1.0, Z0], [3.6, 1.0, Z0], [3.6, 2.25, Z0], [1.7, 2.25, Z0]];
      const fpts = [sunHit(1.7, 1.0), sunHit(3.6, 1.0), sunHit(3.6, 2.25), sunHit(1.7, 2.25)];
      const hp = hull(wpts.concat(fpts).map(pr));
      const wc = pr([2.65, 1.6, Z0]), fc = pr(sunHit(2.65, 1.6));
      const gr = ctx.createLinearGradient(wc[0], wc[1], fc[0], fc[1]);
      gr.addColorStop(0, 'rgba(255,238,200,0.13)'); gr.addColorStop(1, 'rgba(255,238,200,0.02)');
      ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gr; fillPts(ctx, hp);
      ctx.restore(); reset(g);
    };
    const wallBands = (g, len, n) => {
      const ctx = g.c, base = mul(hx('#7D95BA'), lit(n));
      ctx.fillStyle = cs(mul(base, 0.88)); ctx.fillRect(0, 160, len, 90);
      for (let x = 8; x + 84 <= len; x += 100) {
        ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, 238); ctx.lineTo(x, 172); ctx.lineTo(x + 84, 172); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath(); ctx.moveTo(x + 84, 172); ctx.lineTo(x + 84, 238); ctx.lineTo(x, 238); ctx.stroke();
      }
      ctx.fillStyle = cs(mul(hx('#EDE8DE'), lit(n))); ctx.fillRect(0, 155, len, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 161, len, 1.4);
      ctx.fillStyle = cs(mul(hx('#EDE8DE'), lit(n))); ctx.fillRect(0, 249, len, 11);
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(0, 249, len, 1);
      const gr = ctx.createLinearGradient(0, 0, 0, 260);
      gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(0.75, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.12)');
      return gr;
    };
    const drawWalls = (g) => {
      const ctx = g.c;
      // outside view through the window
      onBack(g, X0, WH, Z0 - 0.07);
      ctx.save(); ctx.beginPath(); ctx.rect(660, 25, 210, 145); ctx.clip();
      let gr = ctx.createLinearGradient(0, 25, 0, 170);
      gr.addColorStop(0, '#86BEE6'); gr.addColorStop(1, '#D8ECF6');
      ctx.fillStyle = gr; ctx.fillRect(660, 25, 210, 145);
      gr = ctx.createRadialGradient(840, 50, 4, 840, 50, 70);
      gr.addColorStop(0, 'rgba(255,252,235,0.95)'); gr.addColorStop(1, 'rgba(255,252,235,0)');
      ctx.fillStyle = gr; ctx.fillRect(660, 25, 210, 145);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const cl of [[700, 62, 18, 6], [716, 58, 14, 7], [790, 80, 22, 6], [806, 76, 12, 6]]) { ctx.beginPath(); ctx.ellipse(cl[0], cl[1], cl[2], cl[3], 0, 0, TAU); ctx.fill(); }
      const bl = [[662, 118, 26], [690, 104, 22], [714, 126, 30], [746, 96, 20], [768, 112, 28], [798, 120, 24], [824, 100, 22], [848, 116, 24]];
      for (const b of bl) {
        ctx.fillStyle = '#A9BDD3'; ctx.fillRect(b[0], b[1], b[2], 170 - b[1]);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (let yy = b[1] + 5; yy < 160; yy += 8) for (let xx = b[0] + 4; xx < b[0] + b[2] - 3; xx += 6) ctx.fillRect(xx, yy, 2.5, 3);
      }
      ctx.fillStyle = '#5E9A63'; for (const t of [[676, 150, 16], [694, 156, 14], [664, 158, 12]]) { ctx.beginPath(); ctx.arc(t[0], t[1], t[2], 0, TAU); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = face('#F3F0EA', NZ);
      ctx.fillRect(670, 35, 190, 5); ctx.fillRect(670, 155, 190, 5); ctx.fillRect(670, 35, 5, 125); ctx.fillRect(855, 35, 5, 125);
      ctx.fillRect(762, 35, 6, 125); ctx.fillRect(670, 81, 190, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.moveTo(690, 40); ctx.lineTo(712, 40); ctx.lineTo(680, 80); ctx.lineTo(675, 80); ctx.lineTo(675, 62); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(800, 86); ctx.lineTo(814, 86); ctx.lineTo(778, 154); ctx.lineTo(768, 154); ctx.closePath(); ctx.fill();
      reset(g);
      // back wall
      onBack(g, X0, WH, Z0);
      const wb = mul(hx('#7D95BA'), lit(NZ));
      ctx.beginPath(); ctx.rect(0, 0, 1000, 260); ctx.rect(670, 35, 190, 125);
      ctx.fillStyle = cs(wb); ctx.fill('evenodd');
      let gr2 = wallBands(g, 1000, NZ);
      ctx.beginPath(); ctx.rect(0, 0, 1000, 260); ctx.rect(670, 35, 190, 125);
      ctx.fillStyle = gr2; ctx.fill('evenodd');
      gr = ctx.createLinearGradient(0, 0, 45, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 45, 260);
      ctx.fillStyle = face('#F0ECE4', NZ); ctx.fillRect(455, 226, 8, 11); ctx.fillRect(140, 226, 8, 11);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (const ox of [455, 140]) { ctx.fillRect(ox + 2.2, 229, 1, 2.5); ctx.fillRect(ox + 4.8, 229, 1, 2.5); }
      reset(g);
      fill3(g, [[1.7, 1.0, Z0 - WT], [1.7, 1.0, Z0], [1.7, 2.25, Z0], [1.7, 2.25, Z0 - WT]], face('#7D95BA', NX));
      fill3(g, [[1.7, 1.0, Z0 - WT], [3.6, 1.0, Z0 - WT], [3.6, 1.0, Z0], [1.7, 1.0, Z0]], face('#EFEBE3', NY));
      box(g, 1.64, 3.66, 0.975, 1.0, Z0, Z0 + 0.07, '#F1EDE5', { edgeA: 0.5 });
      // left wall
      onLeft(g, X0, WH, Z1);
      const wl = mul(hx('#7D95BA'), lit(NX));
      ctx.fillStyle = cs(wl); ctx.fillRect(0, 0, 750, 260);
      gr2 = wallBands(g, 750, NX);
      ctx.fillStyle = gr2; ctx.fillRect(0, 0, 750, 260);
      gr = ctx.createLinearGradient(705, 0, 750, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = gr; ctx.fillRect(705, 0, 45, 260);
      ctx.fillStyle = face('#F0ECE4', NX); ctx.fillRect(300, 226, 8, 11); ctx.fillRect(48, 118, 7, 11);
      reset(g);
      // caps & cut ends
      fill3(g, [[X0 - WT, WH, Z0 - WT], [X1, WH, Z0 - WT], [X1, WH, Z0], [X0, WH, Z0], [X0, WH, Z1], [X0 - WT, WH, Z1]], face('#E8E1D3', NY));
      fill3(g, [[X1, -0.18, Z0 - WT], [X1, -0.18, Z0], [X1, WH, Z0], [X1, WH, Z0 - WT]], face('#D8D0C0', NX));
      fill3(g, [[X0 - WT, -0.18, Z1], [X0, -0.18, Z1], [X0, WH, Z1], [X0 - WT, WH, Z1]], face('#D8D0C0', NZ));
    };
    const drawWallThings = (g) => {
      const ctx = g.c;
      // store sign
      sign(g, () => onBack(g, -2.0, 2.42, Z0 + 0.012), 225, 46, 'Central de Aviamentos', NZ, { bg: '#F3E6C8', fg: '#1F2B45', font: FONT, weight: 800, fs: 24, icon: true });
      sign(g, () => onBack(g, -4.25, 1.42, Z0 + 0.012), 90, 26, 'Expedição', NZ);
      sign(g, () => onBack(g, -3.22, 1.74, Z0 + 0.012), 154, 26, 'Balcão do WhatsApp', NZ);
      sign(g, () => onBack(g, 0.12, 1.62, Z0 + 0.012), 136, 26, 'Arquivo de notas', NZ);
      sign(g, () => onBack(g, 3.86, 1.96, Z0 + 0.012), 104, 26, 'Mesa de fotos', NZ);
      sign(g, () => onLeft(g, X0 + 0.012, 1.38, 3.62), 122, 26, 'Correio de e-mails', NX);
      // AC unit
      box(g, -3.05, -2.15, 2.12, 2.42, Z0, Z0 + 0.2, '#EEF0F2', { edgeA: 0.5 });
      onBack(g, -3.05, 2.42, Z0 + 0.2005);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let k = 0; k < 5; k++) ctx.fillRect(6, 18 + k * 2.2, 78, 0.6);
      ctx.fillStyle = '#5BD38A'; ctx.beginPath(); ctx.arc(82, 6, 1, 0, TAU); ctx.fill();
      reset(g);
      // clock face
      onBack(g, 0.8, 2.08, Z0 + 0.012);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.arc(1.5, 2.5, 19, 0, TAU); ctx.fill();
      ctx.fillStyle = face('#2B2F38', NZ); ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.fill();
      ctx.fillStyle = face('#F7F5F0', NZ); ctx.beginPath(); ctx.arc(0, 0, 16.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2B2F38';
      for (let k = 0; k < 12; k++) { const an = (k * TAU) / 12; ctx.save(); ctx.rotate(an); ctx.fillRect(-0.6, -15, 1.2, k % 3 === 0 ? 3.4 : 2); ctx.restore(); }
      reset(g);
      // mural board (left wall)
      onLeft(g, X0 + 0.02, 1.8, 0.45);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(2, 3, 150, 80);
      ctx.fillStyle = face('#9C6B3F', NX); ctx.fillRect(0, 0, 150, 80);
      ctx.fillStyle = face('#C99D6A', NX); ctx.fillRect(4, 4, 142, 72);
      const R = rng(3);
      for (let k = 0; k < 500; k++) { ctx.fillStyle = R() < 0.5 ? 'rgba(90,55,25,0.25)' : 'rgba(255,240,210,0.18)'; ctx.fillRect(4 + R() * 140, 4 + R() * 70, 0.9, 0.9); }
      ctx.fillStyle = face('#F3E6C8', NX); ctx.fillRect(4, 4, 142, 13);
      ctx.fillStyle = face('#1F2B45', NX); ctx.font = '700 9px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tr('Mural de avisos'), 75, 11);
      const notes = [[12, 24, '#FFE07A', -0.05], [40, 27, '#9FE3B4', 0.04], [118, 24, '#A8D8F0', -0.03], [122, 52, '#FFE07A', 0.06], [44, 52, '#F3F0E8', 0]];
      for (const n of notes) {
        ctx.save(); ctx.translate(n[0] + 8, n[1] + 8); ctx.rotate(n[3]);
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-7, -6, 16, 16);
        ctx.fillStyle = face(n[2], NX); ctx.fillRect(-8, -8, 16, 16);
        ctx.fillStyle = 'rgba(40,50,70,0.35)'; for (let k = 0; k < 4; k++) ctx.fillRect(-6, -4 + k * 3, 11 - k * 2, 0.7);
        ctx.fillStyle = '#C0392B'; ctx.beginPath(); ctx.arc(0, -6.5, 1.4, 0, TAU); ctx.fill();
        ctx.restore();
      }
      reset(g);
      // spool shelves
      const spoolCols = ['#D64550', '#E8B23A', '#2A9D8F', '#9D8DF1', '#F28FAD', '#5DA9E9', '#6BBF59', '#F3E6C8', '#1F2B45'];
      [1.12, 1.48, 1.84].forEach((y, si) => {
        box(g, X0, X0 + 0.22, y, y + 0.025, 1.0, 2.3, '#9C6B3F', { edgeA: 0.3 });
        for (let k = 0; k < 9; k++) {
          const z = 1.08 + k * 0.14, col = spoolCols[(k + si * 4) % spoolCols.length];
          cyl(g, X0 + 0.11, z, y + 0.025, y + 0.035, 0.052, '#D8C3A0');
          cyl(g, X0 + 0.11, z, y + 0.035, y + 0.125, 0.042, col);
          cyl(g, X0 + 0.11, z, y + 0.125, y + 0.135, 0.052, '#D8C3A0');
        }
      });
      // SAC whiteboard (back wall, under the store sign)
      onBack(g, -1.62, 1.8, Z0 + 0.015);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(1.5, 2.5, 132, 80);
      ctx.fillStyle = face('#C9CFD8', NZ); ctx.fillRect(0, 0, 132, 80);
      ctx.fillStyle = face('#FBFBF8', NZ); ctx.fillRect(2.5, 2.5, 127, 75);
      ctx.fillStyle = face('#1F2B45', NZ); ctx.fillRect(2.5, 2.5, 127, 12);
      ctx.fillStyle = face('#F3E8D2', NZ); ctx.font = '700 8.5px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tr('Quadro de casos do SAC'), 66, 9);
      ctx.fillStyle = 'rgba(31,43,69,0.55)'; ctx.font = '700 5.5px ' + FONT;
      ctx.fillText(tr('Mercado Livre'), 24, 20); ctx.fillText(tr('Shopee'), 66, 20); ctx.fillText(tr('Para o lojista'), 108, 20);
      ctx.fillStyle = 'rgba(31,43,69,0.25)'; ctx.fillRect(45, 17, 0.6, 58); ctx.fillRect(87, 17, 0.6, 58);
      const sacNotes = [[8, 26, '#FFE07A'], [26, 30, '#9FE3B4'], [10, 46, '#A8D8F0'], [52, 27, '#FFE07A'], [68, 44, '#9FE3B4'], [94, 28, '#F7A8C2']];
      for (const n of sacNotes) {
        ctx.fillStyle = face(n[2], NZ); ctx.fillRect(n[0], n[1], 13, 12);
        ctx.fillStyle = 'rgba(40,50,70,0.35)'; for (let k = 0; k < 3; k++) ctx.fillRect(n[0] + 2, n[1] + 3 + k * 3, 9 - k * 2, 0.6);
      }
      ctx.fillStyle = face('#9AA3B0', NZ); ctx.fillRect(20, 78, 92, 3);
      ctx.fillStyle = '#2B4C8C'; ctx.fillRect(40, 76.5, 9, 1.8); ctx.fillStyle = '#C0392B'; ctx.fillRect(56, 76.5, 9, 1.8);
      reset(g);
      // upper cabinet + café sign
      box(g, X0, X0 + 0.32, 1.55, 2.1, -3.72, -2.58, '#ECE7DF', { edgeA: 0.5 });
      onLeft(g, X0 + 0.3205, 2.1, -2.58);
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 0.8; ctx.strokeRect(3, 3, 52, 49); ctx.strokeRect(59, 3, 52, 49);
      ctx.fillStyle = '#9AA0AA'; ctx.fillRect(51, 40, 2, 8); ctx.fillRect(61, 40, 2, 8);
      reset(g);
      sign(g, () => onLeft(g, X0 + 0.012, 2.44, -2.82), 66, 24, 'Café', NX);
    };
    const drawBG = (g) => {
      const ctx = g.c;
      reset(g);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      // fora da sala é transparente: o fundo é o do palco, no CSS
      let gr; ctx.clearRect(-20, -20, W + 40, H + 40);
      const fc = pr([0.4, -0.18, 0.4]);
      gr = ctx.createRadialGradient(fc[0], fc[1] + 30, 40, fc[0], fc[1] + 30, 600);
      gr.addColorStop(0, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      fill3(g, [[X1, -0.18, Z1], [X1, -0.18, Z0], [X1, 0, Z0], [X1, 0, Z1]], face('#6F5034', NX));
      fill3(g, [[X0, -0.18, Z1], [X1, -0.18, Z1], [X1, 0, Z1], [X0, 0, Z1]], face('#6F5034', NZ));
      drawFloor(g);
      drawRug(g);
      drawStaticShadows(g);
      drawSun(g);
      drawWalls(g);
      drawWallThings(g);
      const a = pr([X0, 0, Z1]), b = pr([X1, 0, Z1]), c2 = pr([X1, 0, Z0]);
      ctx.strokeStyle = 'rgba(255,230,190,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c2[0], c2[1]); ctx.stroke();
    };

    // ---------- sprites ----------
    const makeSprite = (bb, fn) => {
      const r = rectOf(bb, 8);
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.ceil(r.w * DPR)); cv.height = Math.max(1, Math.ceil(r.h * DPR));
      const gg = { c: cv.getContext('2d'), d: DPR, ox: r.x, oy: r.y };
      reset(gg);
      fn(gg);
      return { cv, x: r.x, y: r.y, w: cv.width / DPR, h: cv.height / DPR };
    };
    const staticItems = [], seatSpr = {}, backSpr = {}, monitors = [];

    // ---------- dynamic pieces ----------
    const drawScreen = (a, st, T) => {
      const px = a.px;
      const ctx = G.c;
      onBack(G, px - 0.278, 1.258, a.oz + 0.1458);
      const on = st.screen;
      ctx.fillStyle = '#05070C'; ctx.fillRect(0, 0, 55.6, 32.6);
      if (on > 0.01) {
        ctx.globalAlpha = on;
        ctx.fillStyle = '#101A30'; ctx.fillRect(0, 0, 55.6, 32.6);
        ctx.fillStyle = a.color; ctx.fillRect(0, 0, 55.6, 3.4);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(2 + k * 2.2, 1.7, 0.6, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#18233F'; ctx.fillRect(0, 3.4, 9, 29.2);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (let k = 0; k < 4; k++) ctx.fillRect(2.5, 6.5 + k * 5, 4, 3);
        ctx.save(); ctx.beginPath(); ctx.rect(10.5, 4.5, 44, 26.5); ctx.clip();
        const sp = st.ph === 0 ? 1.6 : 0.35, scroll = T * sp, base = Math.floor(scroll / 2.6), off = (scroll / 2.6 - base) * 2.6;
        for (let k = 0; k < 12; k++) {
          const idx = base + k;
          const r = (((idx * 9301 + 49297 + a.i * 233) % 233280) + 233280) % 233280 / 233280;
          if (a.station === 'quadro') {
            const mine = idx % 2 === 0, w2 = 12 + r * 16;
            ctx.fillStyle = mine ? a.color : 'rgba(200,210,230,0.75)';
            rr(ctx, mine ? 53.5 - w2 : 11.5, 5.2 + k * 2.6 - off, w2, 1.9, 0.8); ctx.fill();
          } else {
            ctx.fillStyle = idx % 5 === 0 ? a.color : 'rgba(130,150,190,0.55)';
            ctx.fillRect(11.5 + (idx % 3 === 0 ? 0 : 2), 5.5 + k * 2.6 - off, 10 + r * 30, 1.1);
          }
        }
        ctx.restore();
        if (st.ph === 6) {
          ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(12, 29, 40, 1.5);
          ctx.fillStyle = a.color; ctx.fillRect(12, 29, 40 * clamp(st.tp / 2.6, 0, 1), 1.5);
        }
        ctx.globalAlpha = 1;
      }
      const gr = ctx.createLinearGradient(0, 0, 55.6, 32.6);
      gr.addColorStop(0, 'rgba(255,255,255,0.1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.02)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 55.6, 32.6);
      reset(G);
    };
    const drawGlow = (a, on) => {
      if (on < 0.02) return;
      const ctx = G.c, px = a.px;
      const gc = pr([px, 0.75, a.oz - 0.36]), rad = 0.55 * S;
      const gg = ctx.createRadialGradient(gc[0], gc[1], 0, gc[0], gc[1], rad);
      const col = hx(a.color);
      gg.addColorStop(0, cs(col, (0.3 * on).toFixed(3))); gg.addColorStop(1, cs(col, 0));
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gg;
      ctx.beginPath(); ctx.ellipse(gc[0], gc[1], rad, rad * 0.6, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    };
    const drawTablet = (st) => {
      const ctx = G.c;
      const active = st.ph === 3, t = st.tp;
      box(G, -2.47, -2.43, 1.0, 1.06, -3.4, -3.3, '#2B303B', { edgeA: 0.2 });
      box(G, -2.62, -2.28, 1.05, 1.29, -3.37, -3.345, '#1E2230', { edgeA: 0.3 });
      onBack(G, -2.605, 1.275, -3.3445);
      ctx.fillStyle = active ? '#ECE5DD' : '#9C968F'; ctx.fillRect(0, 0, 31, 21);
      ctx.fillStyle = active ? '#1F8A7D' : '#2D5C57'; ctx.fillRect(0, 0, 31, 3.2);
      const shown = active ? Math.min(4, 1 + Math.floor(t / 1.6)) : 2;
      const msgs = [[1, 4.8, 14], [0, 8.4, 18], [1, 12, 12], [0, 15.6, 20]];
      for (let k = 0; k < shown; k++) {
        const m = msgs[k];
        ctx.fillStyle = m[0] ? '#FFFFFF' : '#CFF5C9';
        rr(ctx, m[0] ? 1.5 : 29.5 - m[2], m[1], m[2], 2.8, 1.2); ctx.fill();
      }
      if (active && shown < 4) {
        const ph2 = (t * 3) % 3;
        ctx.fillStyle = '#9AA3AE';
        for (let k = 0; k < 3; k++) { ctx.globalAlpha = Math.floor(ph2) === k ? 1 : 0.35; ctx.beginPath(); ctx.arc(24 + k * 1.8, 19, 0.6, 0, TAU); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      reset(G);
    };
    const drawDrawer = (st) => {
      const o = st.ph === 3 ? 0.33 * ss(0.5, 1.2, st.tp) * (1 - ss(6.3, 7.1, st.tp)) : 0;
      const zb = -3.7 + o, zf = -3.15 + o, ctx = G.c;
      if (o > 0.004) {
        box(G, 0.825, 1.275, 0.72, 1.0, zb, zf, '#B3BBC7', { top: '#2E3440', edge: false });
        const cols = ['#F3E6C8', '#A8D8F0', '#F7A8C2', '#F3E6C8', '#9FE3B4', '#FFE07A'];
        for (let k = 0; k < 6; k++) { const z = zb + 0.05 + k * 0.075; if (z < -3.15) continue; box(G, 0.845, 1.255, 0.9, 1.03, z, z + 0.012, cols[k], { edgeA: 0.3 }); }
      }
      fill3(G, [[0.825, 0.72, zf], [1.275, 0.72, zf], [1.275, 1.0, zf], [0.825, 1.0, zf]], face('#BCC4D0', NZ));
      onBack(G, 0.825, 1.0, zf + 0.0005);
      ctx.fillStyle = '#5E6677'; ctx.fillRect(14.5, 7, 16, 3);
      ctx.fillStyle = face('#F2EFE8', NZ); ctx.fillRect(16.5, 14, 12, 6);
      reset(G);
    };
    const checkAlpha = (st) => {
      if (st.ph === 3) return ss(3.4, 3.8, st.tp);
      if (st.ph >= 4) return 1;
      if (st.ph === 0) return 1 - ss(1.5, 2.5, st.tp);
      return 0;
    };
    const drawCheck = (st) => {
      const al = checkAlpha(st);
      if (al < 0.01) return;
      const ctx = G.c;
      onBack(G, -3.72, 0.5, -3.0185);
      ctx.globalAlpha = al;
      ctx.fillStyle = '#2FA66A'; ctx.beginPath(); ctx.arc(4.5, 4.5, 4.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(2.3, 4.7); ctx.lineTo(3.9, 6.2); ctx.lineTo(6.8, 2.9); ctx.stroke();
      ctx.globalAlpha = 1;
      reset(G);
    };
    const drawPaper = (st) => {
      const ctx = G.c;
      const printing = st.ph === 3 && st.tp > 0.5 && st.tp < 3.2;
      if (st.ph === 3 && st.tp < 4.8) {
        const o = ss(0.8, 2.8, st.tp);
        const xs = -4.76 + 0.3 * o, x0 = Math.max(xs, -4.55), x1 = xs + 0.21;
        if (x1 > x0 + 0.005) box(G, x0, x1, 0.809, 0.813, 2.67, 2.93, '#FBFBF8', { edgeA: 0.5 });
      }
      const l = pr([-4.549, 0.94, 2.6]);
      ctx.fillStyle = printing && Math.floor(st.tp * 4) % 2 === 0 ? '#5BF08A' : '#2F5F3E';
      ctx.beginPath(); ctx.arc(l[0], l[1], 1.6, 0, TAU); ctx.fill();
    };
    const flashOf = (st) => {
      if (st.ph !== 3) return 0;
      let f = 0;
      for (const tf of [1.5, 2.4, 3.3]) if (st.tp >= tf) f = Math.max(f, Math.exp(-(st.tp - tf) * 16));
      return f;
    };
    const drawSpool = (st, T) => {
      const ctx = G.c;
      const rot = st.ph === 3 ? T * 2.2 : 0.4;
      cyl(G, 4.37, -3.35, 0.79, 0.802, 0.088, '#D8C3A0');
      cyl(G, 4.37, -3.35, 0.802, 0.95, 0.07, '#E8B23A', '#E8B23A');
      const cpt = pr([4.37, 0.876, -3.35]);
      ctx.strokeStyle = 'rgba(120,80,0,0.28)'; ctx.lineWidth = 0.6;
      for (let k = 0; k < 9; k++) { const yy = pr([4.37, 0.81 + k * 0.015, -3.35]); ctx.beginPath(); ctx.ellipse(cpt[0], yy[1], 0.07 * S, 0.07 * S * sP, 0, 0, PI); ctx.stroke(); }
      const n = [Math.cos(rot), 0, Math.sin(rot)];
      if (dot(n, TOCAM) > 0.1) {
        const lp = pr([4.37 + 0.071 * n[0], 0.876, -3.35 + 0.071 * n[2]]);
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(lp[0] - 2.5, lp[1] - 3.5, 5, 7);
        ctx.fillStyle = '#D64550'; ctx.fillRect(lp[0] - 1.5, lp[1] - 2, 3, 1.2);
      }
      cyl(G, 4.37, -3.35, 0.95, 0.962, 0.088, '#D8C3A0');
    };
    const drawSoftbox = (st) => {
      const ctx = G.c, f = flashOf(st);
      const base = pr([3.62, 0.35, -3.35]);
      ctx.strokeStyle = '#3A3F4C'; ctx.lineWidth = 1.4;
      for (let k = 0; k < 3; k++) { const an = (k * TAU) / 3 + 0.5; const fp = pr([3.62 + 0.2 * Math.cos(an), 0, -3.35 + 0.2 * Math.sin(an)]); ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(fp[0], fp[1]); ctx.stroke(); }
      cyl(G, 3.62, -3.35, 0.3, 1.2, 0.012, '#3A3F4C');
      const glow = mix([226, 230, 236], [255, 255, 252], 0.3 + 0.7 * f);
      boxR(G, 3.62, -3.35, PI / 2, 0.17, 0.08, 1.22, 1.56, '#262B36', { emit: { '0,0,1': cs(glow) } });
      const fcn = pr([3.703, 1.39, -3.35]);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(fcn[0], fcn[1] - 0.12 * S); ctx.lineTo(fcn[0], fcn[1] + 0.12 * S); ctx.stroke();
    };
    const drawSteam = (x, y, z, T, seed) => {
      const ctx = G.c;
      ctx.lineCap = 'round'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 2; k++) {
        const ph = (((T * 0.45 + seed + k * 0.5) % 1) + 1) % 1;
        const yb = y + ph * 0.16, al = 0.24 * Math.sin(ph * PI);
        const p0 = pr([x, yb, z]), p1 = pr([x + 0.015 * Math.sin(T * 2 + k + seed), yb + 0.05, z]), p2 = pr([x - 0.012, yb + 0.1, z]);
        ctx.strokeStyle = 'rgba(255,255,255,' + al.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); ctx.stroke();
      }
    };
    const drawWallDynamic = (nowMs, sts) => {
      const ctx = G.c;
      const secs = ((((FIX != null ? FIX + 1.7e9 : nowMs / 1000) - 3 * 3600) % 86400) + 86400) % 86400;
      onBack(G, 0.8, 2.08, Z0 + 0.03);
      const hand = (an, len, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(an) * len, -Math.cos(an) * len); ctx.stroke(); };
      hand((((secs / 3600) % 12) / 12) * TAU, 9, 2, '#2B2F38');
      hand((((secs / 60) % 60) / 60) * TAU, 13.5, 1.4, '#2B2F38');
      hand(((secs % 60) / 60) * TAU, 14.5, 0.6, '#D64550');
      ctx.fillStyle = '#2B2F38'; ctx.beginPath(); ctx.arc(0, 0, 1.2, 0, TAU); ctx.fill();
      reset(G);
      const la = byStation.mural, st = sts[la.i];
      let al = 0, sc = 1;
      if (st.ph === 3) { const k = ss(2.6, 2.85, st.tp); al = k; sc = 0.6 + 0.4 * k + 0.12 * Math.sin(k * PI); }
      else if (st.ph === 4 || st.ph === 5) al = 1;
      else if (st.ph === 6) al = 1 - ss(1.8, 2.5, st.tp);
      if (al > 0.01) {
        onLeft(G, X0 + 0.021, 1.8, 0.45);
        ctx.globalAlpha = al;
        ctx.save(); ctx.translate(88, 38); ctx.rotate(0.05); ctx.scale(sc, sc);
        ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-7, -6, 16, 16);
        ctx.fillStyle = face('#F7A8C2', NX); ctx.fillRect(-8, -8, 16, 16);
        ctx.fillStyle = 'rgba(40,50,70,0.45)'; for (let k = 0; k < 4; k++) ctx.fillRect(-6, -4 + k * 3, 11 - k * 2, 0.8);
        ctx.fillStyle = '#C0392B'; ctx.beginPath(); ctx.arc(0, -6.5, 1.4, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;
        reset(G);
      }
    };
    const drawBoardNote = (sts) => {
      const sa = byStation.quadro;
      if (!sa) return;
      const st = sts[sa.i], ctx = G.c;
      let al = 0, sc = 1;
      if (st.ph === 3) { const k = ss(2.8, 3.05, st.tp); al = k; sc = 0.6 + 0.4 * k + 0.12 * Math.sin(k * PI); }
      else if (st.ph === 4 || st.ph === 5) al = 1;
      else if (st.ph === 6) al = 1 - ss(1.8, 2.5, st.tp);
      if (al < 0.01) return;
      onBack(G, -1.62, 1.8, Z0 + 0.03);
      ctx.globalAlpha = al;
      ctx.save(); ctx.translate(114, 52); ctx.rotate(-0.05); ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-6, -5, 14, 13);
      ctx.fillStyle = face('#9FE3B4', NZ); ctx.fillRect(-7, -6.5, 14, 13);
      ctx.strokeStyle = '#1E7F4E'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-0.8, 2.4); ctx.lineTo(3.5, -2.5); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
      reset(G);
    };
    const MOTES = (() => { const R = rng(21), o = []; for (let k = 0; k < 24; k++) o.push([1.75 + R() * 1.8, 1.05 + R() * 1.15, 0.12 + R() * 0.8, R() * TAU, 0.5 + R()]); return o; })();
    const drawDust = (T) => {
      const ctx = G.c;
      ctx.globalCompositeOperation = 'lighter';
      for (const m of MOTES) {
        const t = m[2] * (m[1] / 0.72);
        const p = [m[0] + SUN[0] * t + 0.05 * Math.sin(T * 0.3 + m[3]), m[1] + SUN[1] * t + 0.04 * Math.sin(T * 0.23 + m[3] * 1.7), Z0 + SUN[2] * t];
        const q = pr(p), al = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(T * m[4] + m[3]));
        ctx.fillStyle = 'rgba(255,240,210,' + al.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(q[0], q[1], 0.9, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    };
    const drawDynShadows = (sts, bodies) => {
      SHC.setTransform(1, 0, 0, 1, 0, 0);
      SHC.clearRect(0, 0, SH.width, SH.height);
      SHC.setTransform(0.25, 0, 0, 0.25, 0, 0);
      SHC.fillStyle = '#000'; SHC.strokeStyle = '#000'; SHC.lineCap = 'round';
      agents.forEach((a, i) => {
        const st = sts[i], bd = bodies[i];
        const all = bd.body.concat(bd.hands);
        for (const q of all) {
          if (q.k === 'c') { const a2 = pr(toFloor(q.a)), b2 = pr(toFloor(q.b)); SHC.lineWidth = 2 * q.r * S; SHC.beginPath(); SHC.moveTo(a2[0], a2[1]); SHC.lineTo(b2[0], b2[1]); SHC.stroke(); }
          else if (q.k === 's' || q.k === 'h') { const p2 = pr(toFloor(q.a)); SHC.beginPath(); SHC.arc(p2[0], p2[1], (q.k === 'h' ? 0.11 : q.r) * S, 0, TAU); SHC.fill(); }
        }
        const cz = a.seat[1] + a.row * st.chair, cx = a.seat[0];
        fillPts(SHC, hull(corners([cx - 0.24, cx + 0.24, 0.42, 0.48, cz - 0.22, cz + 0.22]).map((p) => pr(toFloor(p)))));
        const bz = cz + (a.row < 0 ? -0.245 : 0.245);
        fillPts(SHC, hull(corners([cx - 0.21, cx + 0.21, 0.58, 1.06, bz - 0.03, bz + 0.03]).map((p) => pr(toFloor(p)))));
        const fp = pr([cx, 0, cz]);
        SHC.beginPath(); SHC.ellipse(fp[0], fp[1], 0.3 * S, 0.3 * S * sP, 0, 0, TAU); SHC.fill();
      });
      const ctx = G.c;
      ctx.save(); reset(G); clipFloor(G);
      ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 0.24;
      ctx.drawImage(SH, 0, 0, W, H);
      ctx.restore(); reset(G);
    };

    // ---------- sorting ----------
    const E = 0.0005;
    const behind = (A, B) => {
      const a = A.bb, b = B.bb;
      if (a[1] <= b[0] + E) return -1; if (b[1] <= a[0] + E) return 1;
      if (a[5] <= b[4] + E) return -1; if (b[5] <= a[4] + E) return 1;
      if (a[3] <= b[2] + E) return -1; if (b[3] <= a[2] + E) return 1;
      return 0;
    };
    const sortItems = (items) => {
      const n = items.length, adj = [], indeg = new Array(n).fill(0);
      for (let i = 0; i < n; i++) adj.push([]);
      for (let i = 0; i < n; i++) {
        const A = items[i], ra = A.rect;
        for (let j = i + 1; j < n; j++) {
          const B = items[j], rb = B.rect;
          if (ra.x + ra.w <= rb.x || rb.x + rb.w <= ra.x || ra.y + ra.h <= rb.y || rb.y + rb.h <= ra.y) continue;
          const r = behind(A, B);
          const first = r < 0 ? i : r > 0 ? j : (A.d >= B.d ? i : j);
          const second = first === i ? j : i;
          adj[first].push(second); indeg[second]++;
        }
      }
      const used = new Array(n).fill(false), out = [], ready = [];
      for (let i = 0; i < n; i++) if (!indeg[i]) ready.push(i);
      while (out.length < n) {
        if (!ready.length) {
          let best = -1;
          for (let i = 0; i < n; i++) if (!used[i] && (best < 0 || items[i].d > items[best].d)) best = i;
          ready.push(best);
        }
        let bi = 0;
        for (let k = 1; k < ready.length; k++) if (items[ready[k]].d > items[ready[bi]].d) bi = k;
        const i = ready.splice(bi, 1)[0];
        if (used[i]) continue;
        used[i] = true; out.push(items[i]);
        for (const j of adj[i]) { indeg[j]--; if (indeg[j] === 0 && !used[j]) ready.push(j); }
      }
      return out;
    };
    const rectPrims = (arr) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const q of arr) {
        const pts = q.b ? [q.a, q.b] : [q.a], R = q.r * S + 3;
        for (const v of pts) { const s2 = pr(v); if (s2[0] - R < x0) x0 = s2[0] - R; if (s2[0] + R > x1) x1 = s2[0] + R; if (s2[1] - R < y0) y0 = s2[1] - R; if (s2[1] + R > y1) y1 = s2[1] + R; }
      }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };
    const mkItem = (bb, draw, rect) => ({ bb, rect: rect || rectOf(bb, 2), d: dep(center(bb)), draw });

    // ---------- public ----------
    const init = (canvas) => {
      DPR = OPC.dpr;
      canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
      G = { c: canvas.getContext('2d'), d: DPR, ox: 0, oy: 0 };
      if (ZOOM) { G.d = DPR * ZOOM.k; G.ox = ZOOM.x - W / (2 * ZOOM.k); G.oy = ZOOM.y - H / (2 * ZOOM.k); }
      for (const it of STATIC) {
        const sp = makeSprite(it.render, it.draw);
        staticItems.push(mkItem(it.bb, () => { reset(G); G.c.drawImage(sp.cv, sp.x, sp.y, sp.w, sp.h); }, rectOf(it.render, 2)));
      }
      for (const yw of [0, 1]) {
        const yaw = yw ? PI : 0;
        seatSpr[yw] = makeSprite([-0.33, 0.33, 0, 0.5, -0.33, 0.33], (g) => drawChairSeat(g, yaw));
        backSpr[yw] = makeSprite(yw ? [-0.23, 0.23, 0.4, 1.07, 0.16, 0.29] : [-0.23, 0.23, 0.4, 1.07, -0.29, -0.16], (g) => drawChairBack(g, yaw));
      }
      agents.forEach((a) => {
        const px = a.px, s = a.row < 0 ? -1 : 1;
        const bb = [px - 0.29, px + 0.29, 0.74, 1.27, a.oz + Math.min(s * 0.06, s * 0.2), a.oz + Math.max(s * 0.06, s * 0.2)];
        monitors.push({ a, bb, sp: makeSprite(bb, (g) => drawMonitor(g, px, a.row, a.oz)) });
      });
      BG = document.createElement('canvas');
      BG.width = canvas.width; BG.height = canvas.height;
      const bgG = { c: BG.getContext('2d'), d: DPR, ox: 0, oy: 0 };
      drawBG(bgG);
      SH = document.createElement('canvas');
      SH.width = Math.ceil(W * 0.25); SH.height = Math.ceil(H * 0.25);
      SHC = SH.getContext('2d');
      try {
        if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
          Promise.all([document.fonts.load('800 40px "Plus Jakarta Sans"'), document.fonts.load('700 20px "Plus Jakarta Sans"')])
            .then(() => { drawBG(bgG); })
            .catch(() => {});
        }
      } catch (e) { /* fonts are optional */ }
    };
    const frame = (nowMs) => {
      const T = FIX != null ? FIX : nowMs / 1000 - 1.7e9;
      const sts = agents.map((a) => agentState(a, T));
      const bodies = agents.map((a, i) => buildBody(a, sts[i]));
      const ctx = G.c;
      reset(G);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(BG, 0, 0, W, H);
      drawWallDynamic(nowMs, sts);
      drawBoardNote(sts);
      drawDust(T);
      drawDynShadows(sts, bodies);
      const items = staticItems.slice();
      agents.forEach((a, i) => {
        const st = sts[i], bd = bodies[i];
        const cx = a.seat[0], cz = a.seat[1] + a.row * st.chair, k = a.row < 0 ? 0 : 1;
        const o = pr([cx, 0, cz]), o0 = pr([0, 0, 0]), dx = o[0] - o0[0], dy = o[1] - o0[1];
        const ssp = seatSpr[k], bsp = backSpr[k];
        items.push(mkItem([cx - 0.3, cx + 0.3, 0, 0.49, cz - 0.3, cz + 0.3], () => { reset(G); G.c.drawImage(ssp.cv, ssp.x + dx, ssp.y + dy, ssp.w, ssp.h); }));
        const bz0 = a.row < 0 ? cz - 0.28 : cz + 0.17, bz1 = a.row < 0 ? cz - 0.17 : cz + 0.28;
        items.push(mkItem([cx - 0.22, cx + 0.22, 0.4, 1.06, bz0, bz1], () => { reset(G); G.c.drawImage(bsp.cv, bsp.x + dx, bsp.y + dy, bsp.w, bsp.h); }));
        const bodyArr = bd.body, handArr = bd.hands;
        items.push(mkItem(bbOf(bodyArr), () => drawGroup(bodyArr), rectPrims(bodyArr)));
        if (handArr.length) items.push(mkItem(bbOf(handArr), () => drawGroup(handArr), rectPrims(handArr)));
        const m = monitors[i];
        items.push(mkItem(m.bb, () => {
          reset(G);
          if (a.row < 0) drawGlow(a, st.screen);
          reset(G);
          G.c.drawImage(m.sp.cv, m.sp.x, m.sp.y, m.sp.w, m.sp.h);
          if (a.row > 0) drawScreen(a, st, T);
        }));
        const rs = a.row < 0 ? -1 : 1, near = (a.row < 0 ? -0.775 : 0.775) + a.oz, inw = a.row < 0 ? 1 : -1;
        const mx = a.px - rs * 0.6, mz = near + inw * 0.42;
        items.push(mkItem([mx - 0.05, mx + 0.05, 0.836, 1.1, mz - 0.05, mz + 0.05], () => { reset(G); drawSteam(mx, 0.84, mz, T, a.seed); }));
      });
      const sBal = sts[byStation.balcao.i], sArq = sts[byStation.arquivo.i], sCx = sts[byStation.caixas.i], sImp = sts[byStation.impressora.i], sFot = sts[byStation.fotos.i];
      items.push(mkItem([-2.63, -2.27, 1.0, 1.3, -3.4, -3.3], () => { reset(G); drawTablet(sBal); }));
      const dO = sArq.ph === 3 ? 0.33 : 0;
      items.push(mkItem([0.825, 1.275, 0.72, 1.035, -3.7 + dO, -3.15 + dO + 0.001], () => { reset(G); drawDrawer(sArq); }));
      items.push(mkItem([-3.75, -3.6, 0.4, 0.52, -3.03, -3.0], () => { reset(G); drawCheck(sCx); }));
      items.push(mkItem([-4.56, -4.25, 0.8, 0.95, 2.6, 3.0], () => { reset(G); drawPaper(sImp); }));
      items.push(mkItem([4.28, 4.46, 0.79, 0.97, -3.44, -3.26], () => { reset(G); drawSpool(sFot, T); }));
      items.push(mkItem([3.4, 3.84, 0, 1.62, -3.57, -3.13], () => { reset(G); drawSoftbox(sFot); }));
      items.push(mkItem([-4.85, -4.75, 1.32, 1.55, -3.45, -3.35], () => { reset(G); drawSteam(-4.8, 1.32, -3.4, T, 2.2); }));
      const order = sortItems(items);
      for (let i = 0; i < order.length; i++) { reset(G); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; order[i].draw(); }
      reset(G);
      const f = flashOf(sFot);
      if (f > 0.01) {
        const fc = pr([4.2, 1.1, -3.3]);
        const gr = ctx.createRadialGradient(fc[0], fc[1], 0, fc[0], fc[1], 260);
        gr.addColorStop(0, 'rgba(255,255,255,' + (0.42 * f).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(fc[0] - 260, fc[1] - 260, 520, 520);
        ctx.globalCompositeOperation = 'source-over';
      }
      const bubbles = bodies.map((bd) => {
        const an = add(bd.headC, [0, 0.34, 0]);
        const q = pr(an);
        return { x: q[0], y: q[1], z: 100 + Math.round(-dep(an) * 10) };
      });
      // keep speech bubbles from covering each other (continuous, so nothing jumps)
      const byDepth = bubbles.map((b, i) => i).sort((i, j) => bubbles[i].z - bubbles[j].z || i - j);
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < byDepth.length; i++) {
          for (let j = i + 1; j < byDepth.length; j++) {
            const far = bubbles[byDepth[i]], near = bubbles[byDepth[j]];
            const wx = clamp((205 - Math.abs(far.x - near.x)) / 45, 0, 1);
            const need = 52 - (near.y - far.y);
            if (wx > 0 && need > 0) far.y -= need * wx;
          }
        }
      }
      for (const b of bubbles) b.y = Math.max(64, b.y);
      return { bubbles, texts: sts.map((s) => s.text) };
    };
    return { init, frame };
  }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
