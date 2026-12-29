// node testes/testes.mjs  ·  confere se o JavaScript faz a mesma conta que o treino em Python
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Modelo, Tokenizador, abrirPesos, chances, sortear, travar } from '../js/gpt.js';

const ler = (f) => readFileSync(new URL(f, import.meta.url));
const info = JSON.parse(ler('../modelo/modelo.json')), ref = JSON.parse(ler('./referencia.json')), bin = ler('../modelo/modelo.bin');
const tok = new Tokenizador(info.vocab, info.fusoes);
const modelo = new Modelo(info.config, abrirPesos(info.mapa, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength)));

// 1. o tokenizador devolve as mesmas fichas do Python e reconstrói o texto
assert.deepEqual(tok.codificar(ref.frase), ref.ids);
for (const f of ['-- Não creio, disse Capitu.', 'O defunto autor\nnão é um autor defunto;', ' 1881']) assert.equal(tok.decodificar(tok.codificar(f)), f);

// 2. as notas batem com as do modelo em Python
let r; for (const id of ref.ids) r = modelo.passo(id);
let pior = 0; ref.notas.forEach((n, i) => { pior = Math.max(pior, Math.abs(n - r.notas[i])); });
assert.ok(pior < 2e-5, 'diferença ' + pior);

// 3. atenção e chances somam 1, e ninguém olha para o futuro
for (const camada of r.atencao) for (const cabeca of camada) {
  assert.equal(cabeca.length, ref.ids.length);
  assert.ok(Math.abs(cabeca.reduce((a, b) => a + b, 0) - 1) < 1e-4);
}
const p = chances(r.notas, 0.8); assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-3);

// 4. com o mesmo sorteio, o texto sai igual
const conto = (semente) => { let s = semente; const acaso = () => (s = (s * 16807) % 2147483647) / 2147483647; modelo.reiniciar(); let q; for (const id of ref.ids) q = modelo.passo(id); const saida = []; for (let i = 0; i < 40; i++) { const f = sortear(chances(q.notas, 0.8), 0.92, acaso); saida.push(f); q = modelo.passo(f); } return tok.decodificar(saida); };
assert.equal(conto(42), conto(42));

// 5. a trava segura as palavras proibidas em 60 textos, mesmo com a ousadia no máximo e começos que puxam por elas
let s = 7; const acaso = () => (s = (s * 16807) % 2147483647) / 2147483647, escapou = [];
for (const comeco of ['Que ', 'Com os ', 'O di', 'A fei', '-- Vá para o ', 'Era uma ']) for (let k = 0; k < 10; k++) {
  modelo.reiniciar(); let q, texto = comeco; for (const id of tok.codificar(comeco)) q = modelo.passo(id);
  for (let i = 0; i < 60; i++) { const f = sortear(travar(chances(q.notas, 1.4), info.vocab, info.trava, (texto.match(/\p{L}+$/u) || [''])[0]), 0.98, acaso); texto += info.vocab[f]; q = modelo.passo(f); }
  escapou.push(...(texto.toLowerCase().match(/\p{L}+/gu) || []).filter((w) => info.trava.some((x) => w.startsWith(x))));
}
assert.deepEqual(escapou, []);

const t0 = performance.now(); modelo.reiniciar(); for (let i = 0; i < 100; i++) modelo.passo(ref.ids[i % ref.ids.length]);
console.log(`ok · maior diferença para o Python: ${pior.toExponential(1)} · ${((performance.now() - t0) / 100).toFixed(1)} ms por ficha`);
console.log('amostra: ' + ref.frase + conto(7));
