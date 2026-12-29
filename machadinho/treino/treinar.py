"""Treina o modelo na CPU e guarda o melhor ponto da validação.

    python treino/treinar.py --passos 3600
"""
import argparse
import json
import pickle
import time
from pathlib import Path

import jax
import jax.numpy as jnp
import numpy as np

from bpe import Tokenizador, treinar as treinar_bpe
from corpus import carregar
from modelo import Config, criar, perda

AQUI = Path(__file__).parent
SAIDA = AQUI / "saida"


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--passos", type=int, default=3600)
    a.add_argument("--lote", type=int, default=32)
    a.add_argument("--lr", type=float, default=1.5e-3)
    a.add_argument("--solta", type=float, default=0.0)  # dropout: com três voltas no texto, não fez falta
    a = a.parse_args()
    SAIDA.mkdir(exist_ok=True)
    cfg = Config()

    treino, valida, n = carregar()
    if (SAIDA / "tokenizador.json").exists():
        tok = Tokenizador.abrir(SAIDA / "tokenizador.json")
    else:
        tok = Tokenizador(*treinar_bpe(treino, cfg.vocab)); tok.salvar(SAIDA / "tokenizador.json")
    dt, dv = (np.array(tok.codificar(t), np.int32) for t in (treino, valida))
    print(f"{n} arquivos | {len(dt):,} fichas de treino | {len(dv):,} de validação | {len(treino)/len(dt):.2f} letras por ficha", flush=True)

    p = criar(cfg, jax.random.PRNGKey(1839))  # ano em que Machado nasceu
    total = sum(x.size for x in jax.tree.leaves(p))
    print(f"{total:,} parâmetros", flush=True)

    quente = 200
    def ritmo(i):
        return jnp.where(i < quente, a.lr * (i + 1) / quente, a.lr * (0.05 + 0.95 * 0.5 * (1 + jnp.cos(jnp.pi * jnp.clip((i - quente) / (a.passos - quente), 0, 1)))))

    @jax.jit
    def passo(p, m, v, i, ids, chave):  # AdamW escrito à mão
        l, g = jax.value_and_grad(perda)(p, ids, cfg, chave, a.solta)
        tam = jnp.sqrt(sum((x ** 2).sum() for x in jax.tree.leaves(g)))
        g = jax.tree.map(lambda x: x * jnp.minimum(1.0, 1.0 / (tam + 1e-6)), g)
        m = jax.tree.map(lambda m, g: 0.9 * m + 0.1 * g, m, g)
        v = jax.tree.map(lambda v, g: 0.98 * v + 0.02 * g * g, v, g)
        lr, t = ritmo(i), i + 1
        def atualiza(x, m, v):
            decai = 0.05 if x.ndim > 1 else 0.0
            return x - lr * (m / (1 - 0.9 ** t) / (jnp.sqrt(v / (1 - 0.98 ** t)) + 1e-8) + decai * x)
        return jax.tree.map(atualiza, p, m, v), m, v, l

    avalia = jax.jit(lambda p, ids: perda(p, ids, cfg))
    T = cfg.contexto + 1
    blocos_v = dv[: len(dv) // T * T].reshape(-1, T)
    blocos_v = blocos_v[np.random.default_rng(0).permutation(len(blocos_v))[:256]]
    def validar(p):
        return float(np.mean([avalia(p, blocos_v[k:k + 32]) for k in range(0, len(blocos_v), 32)]))

    rng, chave = np.random.default_rng(1908), jax.random.PRNGKey(0)
    m = jax.tree.map(jnp.zeros_like, p); v = jax.tree.map(jnp.zeros_like, p)
    melhor, historia, inicio, soma = 9e9, [], time.time(), []
    for i in range(a.passos):
        ini = rng.integers(0, len(dt) - T, a.lote)
        ids = np.stack([dt[k:k + T] for k in ini])
        chave, c = jax.random.split(chave)
        p, m, v, l = passo(p, m, v, i, ids, c)
        soma.append(l)
        if (i + 1) % 250 == 0 or i + 1 == a.passos:
            lv, lt = validar(p), float(np.mean([float(x) for x in soma])); soma = []
            historia.append({"passo": i + 1, "treino": round(lt, 4), "validacao": round(lv, 4), "min": round((time.time() - inicio) / 60, 1)})
            json.dump({"config": cfg.dict(), "parametros": int(total), "fichas_treino": int(len(dt)), "fichas_validacao": int(len(dv)), "historia": historia}, open(SAIDA / "historia.json", "w"), indent=1)
            print(historia[-1], flush=True)
            if (i + 1) % 500 == 0 or i + 1 == a.passos:  # retratos do caminho, para o medir.py
                (SAIDA / "pontos").mkdir(exist_ok=True)
                pickle.dump({"p": jax.tree.map(np.asarray, p)}, open(SAIDA / "pontos" / f"{i + 1:05d}.pkl", "wb"))
            if lv < melhor:
                melhor = lv
                pickle.dump({"config": cfg.dict(), "p": jax.tree.map(np.asarray, p), "passo": i + 1, "validacao": lv}, open(SAIDA / "melhor.pkl", "wb"))


if __name__ == "__main__":
    main()
