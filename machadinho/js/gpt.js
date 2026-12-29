/* Machadinho · o modelo inteiro em JavaScript puro
   Tokenizador, atenção e rede de neurônios escritos na mão, sem biblioteca e sem servidor.
   Lê os pesos de modelo.bin (int8) e, a cada ficha, devolve as notas da próxima e o que se passou por dentro. */

const PEDACOS = /( ?[A-Za-zÀ-ÿ]+| ?[0-9]+| ?[^\sA-Za-zÀ-ÿ0-9]+|\n| +)/g;

export class Tokenizador {
  constructor(vocab, fusoes) {
    this.vocab = vocab;
    this.id = new Map(vocab.map((t, i) => [t, i]));
    this.ordem = new Map(fusoes.map((f, i) => [f[0] + '\u0000' + f[1], i]));
  }
  pedaco(p) {
    let s = [...p].filter((c) => this.id.has(c));
    while (s.length > 1) {
      let melhor = -1, menor = Infinity;
      for (let k = 0; k < s.length - 1; k++) {
        const o = this.ordem.get(s[k] + '\u0000' + s[k + 1]);
        if (o !== undefined && o < menor) { menor = o; melhor = k; }
      }
      if (melhor < 0) break;
      const a = s[melhor], b = s[melhor + 1], junto = [];
      for (let k = 0; k < s.length; k++) {
        if (s[k] === a && s[k + 1] === b) { junto.push(a + b); k++; } else junto.push(s[k]);
      }
      s = junto;
    }
    return s.map((t) => this.id.get(t));
  }
  codificar(texto) { return (texto.match(PEDACOS) || []).flatMap((p) => this.pedaco(p)); }
  decodificar(ids) { return ids.map((i) => this.vocab[i]).join(''); }
}

/* os pesos chegam em int8, com uma escala por linha; aqui voltam a ser números com vírgula */
export function abrirPesos(mapa, buffer) {
  const p = {};
  for (const m of mapa) {
    const n = m.forma.reduce((a, b) => a * b, 1), w = new Float32Array(n);
    if (m.tipo === 'f32') w.set(new Float32Array(buffer, m.inicio, n));
    else {
      const linhas = m.forma[0], cols = n / linhas;
      const escala = new Float32Array(buffer, m.inicio, linhas), q = new Int8Array(buffer, m.inicio + 4 * linhas, n);
      for (let i = 0; i < linhas; i++) for (let j = 0, k = i * cols; j < cols; j++, k++) w[k] = q[k] * escala[i];
    }
    p[m.nome] = w;
  }
  return p;
}

function norma(x, g, b, saida) {
  const n = x.length;
  let m = 0, v = 0;
  for (let i = 0; i < n; i++) m += x[i];
  m /= n;
  for (let i = 0; i < n; i++) v += (x[i] - m) * (x[i] - m);
  const d = 1 / Math.sqrt(v / n + 1e-5);
  for (let i = 0; i < n; i++) saida[i] = (x[i] - m) * d * g[i] + b[i];
}

/* saida = x · W + vies */
function linear(x, W, vies, saida) {
  const n = saida.length;
  saida.set(vies);
  for (let i = 0; i < x.length; i++) {
    const a = x[i];
    if (a === 0) continue;
    for (let j = 0, k = i * n; j < n; j++, k++) saida[j] += a * W[k];
  }
}

const gelu = (x) => 0.5 * x * (1 + Math.tanh(0.7978845608028654 * (x + 0.044715 * x * x * x)));

export class Modelo {
  constructor(cfg, pesos) {
    this.cfg = cfg; this.p = pesos;
    const { camadas, contexto, largura: d } = cfg;
    this.k = Array.from({ length: camadas }, () => new Float32Array(contexto * d));
    this.v = Array.from({ length: camadas }, () => new Float32Array(contexto * d));
    this.h = new Float32Array(d); this.qkv = new Float32Array(3 * d); this.o = new Float32Array(d);
    this.t = 0;
  }
  reiniciar() { this.t = 0; }
  get cheio() { return this.t >= this.cfg.contexto; }

  /* recebe uma ficha e devolve as notas da próxima, a atenção de cada cabeça e os neurônios de cada camada */
  passo(ficha) {
    const { camadas, cabecas, largura: d, vocab } = this.cfg, p = this.p, t = this.t++;
    const dc = d / cabecas, raiz = 1 / Math.sqrt(dc), x = new Float32Array(d);
    for (let i = 0; i < d; i++) x[i] = p.ficha[ficha * d + i] + p.posicao[t * d + i];
    const atencao = [], neuronios = [];

    for (let c = 0; c < camadas; c++) {
      const b = (n) => p['b' + c + '.' + n], K = this.k[c], V = this.v[c];
      norma(x, b('n1g'), b('n1b'), this.h);
      linear(this.h, b('qkv'), b('qkvb'), this.qkv);
      K.set(this.qkv.subarray(d, 2 * d), t * d); V.set(this.qkv.subarray(2 * d), t * d);
      const junto = new Float32Array(d), linhas = [];
      for (let a = 0; a < cabecas; a++) {
        const ini = a * dc, nota = new Float32Array(t + 1);
        let maior = -Infinity, soma = 0;
        for (let j = 0; j <= t; j++) {
          let s = 0;
          for (let i = 0; i < dc; i++) s += this.qkv[ini + i] * K[j * d + ini + i];
          nota[j] = s * raiz; if (nota[j] > maior) maior = nota[j];
        }
        for (let j = 0; j <= t; j++) { nota[j] = Math.exp(nota[j] - maior); soma += nota[j]; }
        for (let j = 0; j <= t; j++) {
          const w = nota[j] /= soma;
          for (let i = 0; i < dc; i++) junto[ini + i] += w * V[j * d + ini + i];
        }
        linhas.push(nota);
      }
      atencao.push(linhas);
      linear(junto, b('proj'), b('projb'), this.o);
      for (let i = 0; i < d; i++) x[i] += this.o[i];

      norma(x, b('n2g'), b('n2b'), this.h);
      const sobe = new Float32Array(4 * d);
      linear(this.h, b('sobe'), b('sobeb'), sobe);
      for (let i = 0; i < sobe.length; i++) sobe[i] = gelu(sobe[i]);
      neuronios.push(sobe);
      linear(sobe, b('desce'), b('desceb'), this.o);
      for (let i = 0; i < d; i++) x[i] += this.o[i];
    }

    norma(x, p.nfg, p.nfb, this.h);
    const notas = new Float32Array(vocab);
    for (let f = 0, k = 0; f < vocab; f++) { let s = 0; for (let i = 0; i < d; i++, k++) s += this.h[i] * p.ficha[k]; notas[f] = s; }
    return { notas, atencao, neuronios };
  }
}

/* notas -> probabilidades, com a ousadia (temperatura) escolhida */
export function chances(notas, ousadia = 1) {
  const n = notas.length, p = new Float32Array(n);
  let maior = -Infinity, soma = 0;
  for (let i = 0; i < n; i++) if (notas[i] > maior) maior = notas[i];
  for (let i = 0; i < n; i++) { p[i] = Math.exp((notas[i] - maior) / ousadia); soma += p[i]; }
  for (let i = 0; i < n; i++) p[i] /= soma;
  return p;
}

/* a trava é uma lista de começos de palavra que ele não escreve (treino/corpus.py).
   Zera a chance de todo pedaço que levaria a palavra em andamento para ela, e reparte entre os outros. */
export function travar(p, vocab, trava, palavra = '') {
  let soma = 0;
  for (let i = 0; i < p.length; i++) {
    const t = vocab[i].toLowerCase(), segue = /^\p{L}/u.test(t), nova = (segue ? palavra.toLowerCase() : '') + t.replace(/^[^\p{L}]+/u, '');
    if (nova.length > 3 && trava.some((x) => nova.startsWith(x))) p[i] = 0;
    soma += p[i];
  }
  for (let i = 0; i < p.length; i++) p[i] /= soma;
  return p;
}

/* sorteia entre as mais prováveis que, somadas, chegam a `corte` */
export function sortear(p, corte = 0.92, acaso = Math.random) {
  const ordem = Array.from(p.keys()).sort((a, b) => p[b] - p[a]);
  let soma = 0, fim = 0;
  while (fim < ordem.length && soma < corte) soma += p[ordem[fim++]];
  let r = acaso() * soma;
  for (let i = 0; i < fim; i++) { r -= p[ordem[i]]; if (r <= 0) return ordem[i]; }
  return ordem[0];
}

export async function carregar(pasta = './modelo/', aviso = () => {}) {
  const pegar = async (nome) => { const r = await fetch(pasta + nome); if (!r.ok) throw new Error(nome + ': ' + r.status); return r; };
  const info = await (await pegar('modelo.json')).json();
  const corpo = (await pegar('modelo.bin')).body.getReader(), pesos = new Uint8Array(info.bytes);
  for (let lido = 0; ;) {
    const { done, value } = await corpo.read();
    if (done) break;
    pesos.set(value, lido); lido += value.length; aviso(lido, info.bytes);
  }
  return { info, tok: new Tokenizador(info.vocab, info.fusoes), modelo: new Modelo(info.config, abrirPesos(info.mapa, pesos.buffer)) };
}
