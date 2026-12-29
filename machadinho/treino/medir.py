"""Mede o modelo e guarda o que a página mostra. Tudo aqui sai de conta, nada é escolhido a dedo.

1. compara com um modelo de trigramas treinado nos mesmos textos
2. procura cópia: a maior sequência de palavras geradas que existe igual no treino
3. conta quantas palavras geradas existem de verdade nos textos
4. descobre o que cada cabeça de atenção costuma olhar
5. continua a mesma frase com o modelo de cada momento do treino
"""
import json
import pickle
import re
import sys
from pathlib import Path

import jax
import jax.numpy as jnp
import numpy as np

from bpe import Tokenizador
from corpus import carregar
from modelo import Config, aplicar, criar, norma, perda

AQUI = Path(__file__).parent
FRASE = "Capitu olhou para mim e"
MOMENTOS = (500, 1000, 2000, 3000, 3600)  # os passos que aparecem na página


def trigramas(treino, valida, V):
    """Trigrama com interpolação; os pesos são escolhidos numa parte do próprio treino."""
    corte = len(treino) * 19 // 20
    a, ajuste = treino[:corte].astype(np.int64), treino[corte:].astype(np.int64)
    def tabela(ch):
        return np.unique(ch, return_counts=True)
    def busca(tab, ch):
        k, c = tab; i = np.minimum(np.searchsorted(k, ch), len(k) - 1)
        return np.where(k[i] == ch, c[i], 0)
    uni = np.bincount(a, minlength=V)
    t2, t3 = tabela(a[:-1] * V + a[1:]), tabela((a[:-2] * V + a[1:-1]) * V + a[2:])
    def partes(x, y, z):
        p1 = (uni[z] + 1) / (uni.sum() + V)
        c2 = uni[y]; p2 = np.where(c2 > 0, busca(t2, y * V + z) / np.maximum(c2, 1), 0)
        c3 = busca(t2, x * V + y); p3 = np.where(c3 > 0, busca(t3, (x * V + y) * V + z) / np.maximum(c3, 1), 0)
        return np.stack([p1, p2, p3])
    m = partes(ajuste[:-2], ajuste[1:-1], ajuste[2:]); w = np.ones(3) / 3
    for _ in range(40):  # EM
        r = m * w[:, None]; r /= r.sum(0); w = r.mean(1)
    v = valida.astype(np.int64)
    return float(-np.log((partes(v[:-2], v[1:-1], v[2:]) * w[:, None]).sum(0)).mean()), w


def gerar(p, cfg, ids, n, quantos, semente, ousadia=0.8, corte=0.92):
    f = jax.jit(lambda p, x, t: aplicar(p, x, cfg)[:, t])
    rng = np.random.default_rng(semente)
    x = np.zeros((quantos, cfg.contexto), np.int32); x[:, :len(ids)] = ids; t = len(ids)
    while t < min(len(ids) + n, cfg.contexto):
        notas = np.asarray(f(p, jnp.array(x), t - 1), np.float64) / ousadia
        q = np.exp(notas - notas.max(1, keepdims=True)); q /= q.sum(1, keepdims=True)
        for i in range(quantos):
            o = np.argsort(-q[i]); s = np.cumsum(q[i][o]); k = int(np.searchsorted(s, corte)) + 1
            x[i, t] = rng.choice(o[:k], p=q[i][o[:k]] / q[i][o[:k]].sum())
        t += 1
    return x[:, len(ids):t]


def atencoes(p, ids, cfg):
    """Mesma conta do modelo, devolvendo a atenção (camada, cabeça, t, t) e os neurônios."""
    B, T = ids.shape; x = p["ficha"][ids] + p["posicao"][:T]; mask = jnp.tril(jnp.ones((T, T), bool)); ats, neu = [], []
    for b in p["blocos"]:
        h = norma(x, b["n1g"], b["n1b"]) @ b["qkv"] + b["qkvb"]
        q, k, v = (y.reshape(B, T, cfg.cabecas, -1).transpose(0, 2, 1, 3) for y in jnp.split(h, 3, -1))
        a = jax.nn.softmax(jnp.where(mask, q @ k.transpose(0, 1, 3, 2) / q.shape[-1] ** 0.5, -1e9), -1); ats.append(a)
        x = x + (a @ v).transpose(0, 2, 1, 3).reshape(B, T, -1) @ b["proj"] + b["projb"]
        h = jax.nn.gelu(norma(x, b["n2g"], b["n2b"]) @ b["sobe"] + b["sobeb"], approximate=True); neu.append(h)
        x = x + h @ b["desce"] + b["desceb"]
    return np.asarray(jnp.stack(ats)), [np.asarray(n) for n in neu]


def habitos(p, cfg, blocos, vocab):
    """Para cada cabeça: até que distância vai metade do olhar e quanto dele cai na pontuação."""
    at, neu = atencoes(p, jnp.array(blocos), cfg); L, _, H, T, _ = at.shape
    t = np.arange(64, T); ponto = np.array([bool(re.fullmatch(r"\s*[^\w\s]+|\n", s)) for s in vocab])[blocos]; comum = float(ponto.mean())
    nomes, tabela = [], []
    for l in range(L):
        for h in range(H):
            a = at[l, :, h][:, t]
            por_distancia = np.array([a[:, np.arange(len(t)), t - k].mean() for k in range(65)])
            meio = int(np.searchsorted(np.cumsum(por_distancia), 0.5)); vezes = float((a * ponto[:, None, :]).sum(-1).mean()) / comum
            tabela.append({"metade_ate": meio, "pontuacao_vezes": round(vezes, 2), "uma_atras": round(float(por_distancia[1]), 3)})
            longe = "o pedaço vizinho" if meio <= 1 else f"até {meio} atrás" if meio < 64 else "o trecho todo"
            nomes.append(longe + (", mira a pontuação" if vezes >= 1.6 else ""))
    return nomes, tabela, [round(float(np.percentile(n, 99.3)), 3) for n in neu]


def copias(textos, treino):
    pal = lambda s: re.findall(r"\w+", s.lower())
    base = pal(treino); vocab = set(base); cod = {w: i for i, w in enumerate(vocab)}; b = np.array([cod[w] for w in base], np.int64)
    maiores, existem, total = [0] * len(textos), 0, 0
    P = np.int64(1_000_003)
    def chave(a, n):
        h = np.zeros(len(a) - n + 1, np.int64)
        for k in range(n): h = h * P + a[k:len(a) - n + 1 + k]
        return h
    amostras = []
    for t in textos:
        w = pal(t)[:-1]; total += len(w); existem += sum(x in vocab for x in w); amostras.append(np.array([cod.get(x, -1 - i) for i, x in enumerate(w)], np.int64))
    for n in range(2, 16):
        with np.errstate(over="ignore"):
            c = np.unique(chave(b, n))
            for i, a in enumerate(amostras):
                if len(a) >= n and maiores[i] == n - 1 or n == 2 and len(a) >= 2:
                    k = chave(a, n); j = np.minimum(np.searchsorted(c, k), len(c) - 1)
                    if (c[j] == k).any(): maiores[i] = n
    return maiores, existem / total


def main():
    pontos = Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI / "saida" / "pontos"
    d = pickle.load(open(AQUI / "saida" / "melhor.pkl", "rb")); cfg, p = Config(**d["config"]), d["p"]
    tok = Tokenizador.abrir(AQUI / "saida" / "tokenizador.json"); hist = {h["passo"]: h for h in json.load(open(AQUI / "saida" / "historia.json"))["historia"]}
    treino, valida, n = carregar(); dt, dv = (np.array(tok.codificar(t), np.int32) for t in (treino, valida))
    T = cfg.contexto + 1; blocos = dv[: len(dv) // T * T].reshape(-1, T); f = jax.jit(lambda p, x: perda(p, x, cfg))
    mede = lambda p, b: float(np.mean([f(p, b[k:k + 64]) for k in range(0, len(b) - 63, 64)]))
    nosso = mede(p, blocos); tri, pesos = trigramas(dt, dv, cfg.vocab)
    print(f"perda na validação | GPT {nosso:.4f} | trigramas {tri:.4f} | acaso {np.log(cfg.vocab):.4f} | pesos do trigrama {pesos.round(3)}", flush=True)

    comecos = ["A vida é", "Na Rua do Ouvidor,", "O defunto", "-- Meu caro amigo,", "Marcela", "Era uma noite de", "O conselheiro", "Dona Evarista"]
    textos = [tok.decodificar(list(l)) for i, c in enumerate(comecos) for l in gerar(p, cfg, tok.codificar(c), 100, 16, 100 + i)]
    maiores, existem = copias(textos, treino); print("maior cópia por texto:", np.bincount(maiores), "| palavras que existem:", round(existem, 4), flush=True)
    base_v = re.findall(r"\w+", valida.lower()); voc = set(re.findall(r"\w+", treino.lower())); real = float(np.mean([w in voc for w in base_v])); print("num texto real de Machado, fora do treino:", round(real, 4))
    nomes, tabela, escala = habitos(p, cfg, blocos[:48, :-1], tok.vocab)
    for i, (a, b) in enumerate(zip(nomes, tabela)): print(f"camada {i//cfg.cabecas+1} cabeça {i%cfg.cabecas+1}: {a} {b}")

    amostra = blocos[np.random.default_rng(0).permutation(len(blocos))[:256]]; etapas = []
    ids = tok.codificar(FRASE)
    inicial = criar(cfg, jax.random.PRNGKey(1839))
    for passo, q in [(0, inicial)] + [(int(a.stem), pickle.load(open(a, "rb"))["p"]) for a in sorted(pontos.glob("*.pkl")) if int(a.stem) in MOMENTOS]:
        etapas.append({"passo": passo, "minutos": hist[passo]["min"] if passo else 0, "perda": round(mede(q, amostra), 4), "texto": tok.decodificar(list(gerar(q, cfg, ids, 34, 1, 7)[0]))}); print(etapas[-1], flush=True)
    json.dump({"frase": FRASE, "gpt": nosso, "trigramas": tri, "maiores_copias": maiores, "existem": existem, "existem_real": real, "cabecas": nomes, "habitos": tabela, "escala_neuronios": escala, "etapas": etapas},
              open(AQUI / "saida" / "medidas.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
