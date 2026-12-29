/* A página: escreve pedaço por pedaço e mostra, a cada escolha, os neurônios, a atenção e as opções. */
import { carregar, chances, sortear, travar } from './gpt.js';
import { criarOlho } from './olho.js';

const $ = (s) => document.querySelector(s);
const CALMO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COMECOS = ['Capitu olhou para mim e', 'A vida é', 'Na Rua do Ouvidor,', 'Minha mãe', '-- Meu caro amigo,', 'Marcela'];
const vista = (t) => t.replace(/--/g, '—').replace(/ -(?= |$)/g, ' —');
const br = (n, c = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });

const olho = criarOlho($('#olho')); olho.fechar(true);
let info, tok, modelo;
let fio = [], base = 0, atual = null, foco = -1, cabeca = -1, ousadia = .8;
let andando = false, relogio = 0, lendo = false, limite = 0;

/* ---------- o que o modelo devolve em cada passo ---------- */

function ler(ficha) {
  const r = modelo.passo(ficha), { camadas, cabecas } = info.config, n = r.atencao[0][0].length;
  const media = new Float32Array(n), neur = new Float32Array(info.config.largura * 4 * camadas);
  for (const camada of r.atencao) for (const h of camada) for (let j = 0; j < n; j++) media[j] += h[j] / (camadas * cabecas);
  r.neuronios.forEach((v, c) => { for (let i = 0, k = c * v.length; i < v.length; i++, k++) neur[k] = Math.min(1, Math.max(0, v[i] / info.escala_neuronios[c])); });
  const palavra = (tok.decodificar(fio.slice(-9).map((f) => f.id)).match(/\p{L}+$/u) || [''])[0];
  return montar({ notas: r.notas, media, cabecas: r.atencao.flat(), neur, base, palavra });
}
function montar(st) {
  st.p = travar(chances(st.notas, ousadia), info.vocab, info.trava, st.palavra);
  st.topo = Array.from(st.p.keys()).sort((a, b) => st.p[b] - st.p[a]).slice(0, 8);
  return st;
}

/* ---------- o texto na tela ---------- */

function por(id, antes, seu) {
  const bruto = tok.vocab[id], ant = fio[fio.length - 1], caixa = $('#texto');
  const texto = vista(bruto), letras = /[\p{L}\d]/u.test(bruto);
  const junta = ant && ant.letras && letras && !/^[\s]/.test(bruto);
  const f = { id, antes, letras, palavra: junta ? ant.palavra : (ant ? ant.palavra + 1 : 0), el: null };
  if (bruto === '\n') f.el = document.createElement('br');
  else {
    if (/^ /.test(texto)) caixa.append(' ');
    f.el = document.createElement('span'); f.el.textContent = texto.trim(); f.el.dataset.i = fio.length;
    if (seu) f.el.className = 'seu';
    else if (antes) f.el.style.setProperty('--s', Math.min(1, Math.max(0, (-Math.log2(antes.p[id]) - 1.5) / 7)).toFixed(2));
  }
  caixa.append(f.el); fio.push(f); caixa.scrollTop = caixa.scrollHeight;
}
function cortar(i) {
  const caixa = $('#texto');
  while (fio.length > i) { const f = fio.pop(); const antes = f.el.previousSibling; f.el.remove(); if (antes && antes.nodeType === 3) antes.remove(); }
  caixa.scrollTop = caixa.scrollHeight;
}

/* a memória dele tem 128 pedaços; quando enche, ele fecha o olho e relê só os últimos 64 */
async function reler() {
  lendo = true; olho.fechar(true); base = Math.max(0, fio.length - 64); modelo.reiniciar();
  for (let i = base; i < fio.length; i++) { atual = ler(fio[i].id); if ((i - base) % 4 === 3) await new Promise((r) => setTimeout(r)); }
  olho.fechar(false); lendo = false;
}

/* ---------- desenho de uma decisão: neurônios, fios e barras ---------- */

function mostrar(st, escolhida) {
  olho.acender(st.neur);
  document.querySelectorAll('#texto .visto').forEach((e) => e.classList.remove('visto'));
  const olha = cabeca < 0 ? st.media : st.cabecas[cabeca], soma = new Map();
  /* o primeiro pedaço da memória serve de descanso para a atenção e fica fora do desenho */
  for (let j = st.base ? 0 : 1; j < olha.length; j++) { const f = fio[st.base + j]; if (f && f.letras) soma.set(f.palavra, (soma.get(f.palavra) || 0) + olha[j]); }
  const melhores = [...soma].sort((a, b) => b[1] - a[1]).slice(0, 3), maior = melhores.length ? melhores[0][1] : 1;
  const palco = $('#palco').getBoundingClientRect(), caixa = $('#texto').getBoundingClientRect(), [x0, y0] = olho.pupilaNaPagina(); let desenho = '';
  melhores.forEach(([p, w], n) => {
    const partes = fio.filter((f) => f.palavra === p && f.letras); partes.forEach((f) => f.el.classList.add('visto'));
    const a = partes[0].el.getBoundingClientRect(), b = partes[partes.length - 1].el.getBoundingClientRect(), x1 = (a.left + (b.top === a.top ? b.right : a.right)) / 2, y1 = a.top + a.height * .08;
    if (n === 0) olho.olharPara(x1, Math.max(caixa.top, y1));
    if (y1 < caixa.top - 4) return;
    const X0 = x0 - palco.left, Y0 = y0 - palco.top, X1 = x1 - palco.left, Y1 = y1 - palco.top, v = Y1 - Y0;
    desenho += `<path d="M${X0.toFixed(1)} ${Y0.toFixed(1)}C${X0.toFixed(1)} ${(Y0 + v * .62).toFixed(1)} ${X1.toFixed(1)} ${(Y1 - v * .55).toFixed(1)} ${X1.toFixed(1)} ${Y1.toFixed(1)}" stroke-width="${(1 + 3.2 * w / maior).toFixed(1)}"/><circle cx="${X1.toFixed(1)}" cy="${Y1.toFixed(1)}" r="${(2 + 2.4 * w / maior).toFixed(1)}"/>`;
  });
  $('#fios').innerHTML = desenho;
  const lista = st.topo.slice(); if (escolhida !== undefined && !lista.includes(escolhida)) lista[7] = escolhida;
  const topo = st.p[lista[0]] || 1;
  barras.forEach((b, i) => {
    const id = lista[i], t = vista(tok.vocab[id]), p = st.p[id];
    b.id = id; b.el.children[0].textContent = nome(t);
    b.el.children[1].style.setProperty('--w', Math.max(.6, p / topo * 100) + '%'); b.el.children[2].textContent = p < .01 ? '<1%' : Math.round(p * 100) + '%';
    b.el.classList.toggle('foi', id === escolhida);
  });
}
/* pedaço que começa palavra aparece limpo; o que continua a anterior ganha um traço; letra solta é começo de palavra */
function nome(t) {
  if (t === '\n') return 'novo parágrafo';
  if (!/[\p{L}\d]/u.test(t)) return t.trim() || 'espaço';
  if (t[0] !== ' ') return '‑' + t;
  return /^ [^aeoàéóyAEO]$/.test(t) ? t.trim() + '…' : t.trim();
}
const barras = Array.from({ length: 8 }, () => {
  const li = document.createElement('li'), el = document.createElement('button'); el.type = 'button'; el.append(document.createElement('b'), document.createElement('i'), document.createElement('em'));
  li.append(el); $('#barras').append(li); const b = { el, id: -1 }; el.addEventListener('click', () => trocar(b.id)); return b;
});

/* ---------- escrever ---------- */

async function passo(id) {
  const st = atual, novo = id === undefined ? sortear(st.p, .92) : id;
  por(novo, st);
  if (modelo.cheio) await reler(); else atual = ler(novo);
  olho.susto(-Math.log2(st.p[novo]) / 9);
  mostrar(st, novo); mapear();
  return novo;
}
async function bater() {
  if (!andando || lendo) return;
  const id = await passo(), t = tok.vocab[id];
  if (!andando) return;
  if (fio.length >= limite && /[.!?]$/.test(t)) { parar('Terminou o trecho. Dá pra continuar ou mexer nele.'); return; }
  relogio = setTimeout(bater, /[.!?;\n]/.test(t) ? 420 : 170);
}
function andar() {
  soltarFoco(); if (fio.length >= limite) limite = fio.length + 110;
  andando = true; $('#rodar').textContent = 'Pausar'; $('#texto').classList.add('vivo'); $('#estado').textContent = 'Escrevendo no seu aparelho, sem internet.'; clearTimeout(relogio); bater();
}
function parar(aviso) {
  andando = false; clearTimeout(relogio); $('#rodar').textContent = 'Continuar'; $('#texto').classList.remove('vivo'); $('#estado').textContent = aviso || 'Pausado. Toque numa opção pra escolher por ele.';
  if (atual && !lendo) mostrar(atual);
}
async function comecar(frase, ja = true) {
  clearTimeout(relogio); andando = false; soltarFoco(); while (lendo) await new Promise((r) => setTimeout(r, 30));
  fio = []; base = 0; $('#texto').textContent = ''; modelo.reiniciar(); limite = 120;
  let ids = tok.codificar(frase.replace(/—/g, '--').replace(/[“”]/g, '"')); if (!ids.length) ids = tok.codificar(COMECOS[0]);
  for (const id of ids.slice(0, 100)) { por(id, atual && fio.length ? atual : null, true); atual = ler(id); }
  mostrar(atual); if (ja) andar(); else parar();
}

/* ---------- voltar num ponto e trocar a palavra ---------- */

function soltarFoco() { foco = -1; document.querySelectorAll('#texto .foco').forEach((e) => e.classList.remove('foco')); }
function focar(i) {
  if (!fio[i] || !fio[i].antes) return;
  parar(); soltarFoco(); foco = i; fio[i].el.classList.add('foco'); mostrar(fio[i].antes, fio[i].id);
  $('#estado').textContent = `Aqui ele escolheu “${vista(tok.vocab[fio[i].id]).trim()}”. Toque em outra opção e a história muda daqui pra frente.`;
}
async function trocar(id) {
  if (lendo || id < 0) return;
  if (foco >= 0) {
    const i = foco, st = fio[i].antes; soltarFoco(); cortar(i);
    if (st.base === base && i - base < info.config.contexto) { modelo.t = i - base; atual = st; } else await reler();
  } else if (andando) { parar(); return; }
  await passo(id); andar();
}

/* ---------- as 24 cabeças ---------- */

const JANELA = 34; let mapas = [], verMapas = false, ultimoMapa = 0;
function criarMapas() {
  info.cabecas.forEach((nome, h) => {
    const b = document.createElement('button'), tela = document.createElement('canvas'), s = document.createElement('span'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    tela.width = tela.height = JANELA * 5; s.textContent = nome; b.append(tela, s); $('#mapas').append(b); mapas.push(tela.getContext('2d'));
    b.addEventListener('click', () => { cabeca = cabeca === h ? -1 : h; [...$('#mapas').children].forEach((x, k) => x.setAttribute('aria-pressed', String(k === cabeca))); mostrar(foco >= 0 ? fio[foco].antes : atual, foco >= 0 ? fio[foco].id : undefined); mapear(true); });
  });
  if ('IntersectionObserver' in window) new IntersectionObserver((it) => { verMapas = it[0].isIntersecting; if (verMapas) mapear(true); }).observe($('#mapas')); else verMapas = true;
}
function mapear(ja) {
  if (!verMapas || (!ja && performance.now() - ultimoMapa < 240)) return; ultimoMapa = performance.now();
  const cor = getComputedStyle(document.documentElement), tinta = cor.getPropertyValue('--tinta').trim(), vivo = cor.getPropertyValue('--vivo').trim(), n = fio.length, ini = Math.max(0, n - JANELA);
  mapas.forEach((g, h) => {
    g.clearRect(0, 0, JANELA * 5, JANELA * 5); g.fillStyle = h === cabeca ? vivo : tinta;
    for (let i = ini; i < n; i++) {
      const st = i + 1 < n ? fio[i + 1].antes : atual; if (!st) continue; const a = st.cabecas[h];
      let maior = .02; for (let j = Math.max(ini, st.base); j <= i; j++) maior = Math.max(maior, a[j - st.base]);
      for (let j = Math.max(ini, st.base); j <= i; j++) { const w = a[j - st.base] / maior; if (w > .1) { const q = 5 * Math.sqrt(w); g.fillRect((j - ini) * 5 + (5 - q) / 2, (i - ini) * 5 + (5 - q) / 2, q, q); } }
    }
  });
}

/* ---------- aprendizado e provas: números que saem do treino ---------- */

function contar(m) {
  const p = (x) => Math.exp(-x) * 100;
  $('#aprende-abre').textContent = `Esta é a mesma frase, continuada em seis momentos do treino. O número é a chance média que ele dava ao pedaço certo num texto de Machado que ele nunca viu: saiu de ${br(p(m.etapas[0].perda), 1)}% e chegou a ${br(p(m.etapas.at(-1).perda), 1)}%.`;
  for (const e of m.etapas) {
    const li = document.createElement('li'), h = document.createElement('h3'), s = document.createElement('span'), t = document.createElement('p'), b = document.createElement('b');
    h.textContent = e.passo ? `${br(e.minutos, 0)} minutos` : 'Antes de treinar'; s.textContent = br(p(e.perda), 1) + '%'; h.append(s); b.textContent = m.frase; t.append(b, vista(e.texto)); li.append(h, t); $('#etapas').append(li);
  }
  for (const [n, txt] of m.provas) { const d = document.createElement('div'), b = document.createElement('b'), t = document.createElement('p'); b.textContent = n; t.textContent = txt; d.append(b, t); $('#provas').append(d); }
}

/* ---------- liga tudo ---------- */

$('#rodar').addEventListener('click', () => (andando ? parar() : andar()));
$('#um').addEventListener('click', async () => { if (lendo) return; if (andando) { parar(); return; } soltarFoco(); await passo(); $('#estado').textContent = 'Um pedaço por vez: toque de novo.'; });
$('#ousadia').addEventListener('input', (ev) => { ousadia = +ev.target.value; $('#ousadia-v').textContent = br(ousadia, 1); if (atual) { atual = montar({ ...atual }); if (!andando && foco < 0) mostrar(atual); } });
$('#forma').addEventListener('submit', (ev) => { ev.preventDefault(); if (!modelo) return; comecar($('#comeco').value.trim() || $('#comeco').placeholder); $('#comeco').blur(); $('#palco').scrollIntoView({ behavior: CALMO ? 'auto' : 'smooth' }); });
$('#texto').addEventListener('click', (ev) => { const i = ev.target.dataset && ev.target.dataset.i; if (i !== undefined) focar(+i); });
$('#copiar').addEventListener('click', async () => { const t = `${$('#texto').innerText.trim()}\n\nEscrito pelo Machadinho, uma IA de 2 MB que leu Machado de Assis.`; try { await navigator.clipboard.writeText(t); $('#estado').textContent = 'Trecho copiado.'; } catch { $('#estado').textContent = 'Não deu pra copiar aqui. Selecione o texto e copie.'; } });
for (const f of COMECOS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = vista(f); b.addEventListener('click', () => modelo && comecar(f)); $('#ideias').append(b); }
addEventListener('resize', () => atual && !andando && mostrar(foco >= 0 ? fio[foco].antes : atual, foco >= 0 ? fio[foco].id : undefined));
document.addEventListener('visibilitychange', () => { if (document.hidden && andando) parar('Pausou enquanto você estava fora.'); });

try {
  ({ info, tok, modelo } = await carregar('./modelo/', (a, b) => { $('#estado').textContent = `Acordando: ${br(a / 1e6, 1)} de ${br(b / 1e6, 1)} MB`; }));
  document.querySelectorAll('button:disabled').forEach((b) => { b.disabled = false; });
  olho.fechar(false); criarMapas(); contar(info.medidas); await comecar(COMECOS[0], !CALMO); if (CALMO) olho.parar(true);
} catch (erro) { console.error(erro); $('#estado').textContent = 'Não consegui carregar o modelo. Recarregue a página pra tentar de novo.'; }
