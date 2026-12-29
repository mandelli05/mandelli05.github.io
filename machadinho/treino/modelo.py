"""Um GPT pequeno escrito do zero em JAX: só contas de matriz, sem camada pronta.

embeddings -> N blocos (atenção mascarada + rede de duas camadas, com normalização antes) -> próxima ficha
"""
from dataclasses import asdict, dataclass

import jax
import jax.numpy as jnp


@dataclass(frozen=True)
class Config:
    vocab: int = 1024     # fichas do tokenizador
    contexto: int = 128   # quantas fichas ele enxerga para trás
    camadas: int = 4
    cabecas: int = 6
    largura: int = 192

    def dict(self):
        return asdict(self)


def criar(cfg: Config, chave):
    k = iter(jax.random.split(chave, 4 + 8 * cfg.camadas))
    d, normal = cfg.largura, lambda forma, desvio=0.02: jax.random.normal(next(k), forma) * desvio
    saida = 0.02 / (2 * cfg.camadas) ** 0.5
    return {
        "ficha": normal((cfg.vocab, d)),
        "posicao": normal((cfg.contexto, d)),
        "blocos": [{
            "n1g": jnp.ones(d), "n1b": jnp.zeros(d), "n2g": jnp.ones(d), "n2b": jnp.zeros(d),
            "qkv": normal((d, 3 * d)), "qkvb": jnp.zeros(3 * d), "proj": normal((d, d), saida), "projb": jnp.zeros(d),
            "sobe": normal((d, 4 * d)), "sobeb": jnp.zeros(4 * d), "desce": normal((4 * d, d), saida), "desceb": jnp.zeros(d),
        } for _ in range(cfg.camadas)],
        "nfg": jnp.ones(d), "nfb": jnp.zeros(d),
    }


def norma(x, g, b):
    m = x.mean(-1, keepdims=True)
    v = ((x - m) ** 2).mean(-1, keepdims=True)
    return (x - m) / jnp.sqrt(v + 1e-5) * g + b


def aplicar(p, ids, cfg: Config, chave=None, solta=0.0):
    """ids: (lote, tempo) -> notas de cada ficha do vocabulário (lote, tempo, vocab)."""
    B, T = ids.shape
    chaves = iter(jax.random.split(chave, 1 + 2 * cfg.camadas)) if chave is not None else None

    def soltar(x):  # dropout
        if chaves is None or solta == 0:
            return x
        return jnp.where(jax.random.bernoulli(next(chaves), 1 - solta, x.shape), x / (1 - solta), 0)

    x = soltar(p["ficha"][ids] + p["posicao"][:T])
    mascara = jnp.tril(jnp.ones((T, T), bool))
    for b in p["blocos"]:
        h = norma(x, b["n1g"], b["n1b"]) @ b["qkv"] + b["qkvb"]
        q, k, v = (y.reshape(B, T, cfg.cabecas, -1).transpose(0, 2, 1, 3) for y in jnp.split(h, 3, -1))
        a = q @ k.transpose(0, 1, 3, 2) / q.shape[-1] ** 0.5
        a = jax.nn.softmax(jnp.where(mascara, a, -1e9), -1)
        x = x + soltar((a @ v).transpose(0, 2, 1, 3).reshape(B, T, -1) @ b["proj"] + b["projb"])
        h = jax.nn.gelu(norma(x, b["n2g"], b["n2b"]) @ b["sobe"] + b["sobeb"], approximate=True)
        x = x + soltar(h @ b["desce"] + b["desceb"])
    return norma(x, p["nfg"], p["nfb"]) @ p["ficha"].T  # a saída usa a mesma tabela da entrada


def perda(p, ids, cfg, chave=None, solta=0.0):
    notas = aplicar(p, ids[:, :-1], cfg, chave, solta)
    logp = jax.nn.log_softmax(notas, -1)
    return -jnp.take_along_axis(logp, ids[:, 1:, None], -1).mean()
