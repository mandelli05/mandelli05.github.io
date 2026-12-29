"""Leva o modelo treinado para o navegador: pesos em int8 (uma escala por linha) e um JSON com o resto.

Também mede quanto a compressão custou, na mesma validação, e guarda notas de referência para o teste do JavaScript.
"""
import json
import pickle
from pathlib import Path

import jax
import jax.numpy as jnp
import numpy as np

from bpe import Tokenizador
from corpus import TRAVA, carregar
from modelo import Config, aplicar, perda

AQUI = Path(__file__).parent
MODELO = AQUI.parent / "modelo"


def main():
    d = pickle.load(open(AQUI / "saida" / "melhor.pkl", "rb"))
    cfg, p = Config(**d["config"]), d["p"]
    tok = Tokenizador.abrir(AQUI / "saida" / "tokenizador.json")
    historia = json.load(open(AQUI / "saida" / "historia.json"))

    planos = {"ficha": p["ficha"], "posicao": p["posicao"], "nfg": p["nfg"], "nfb": p["nfb"]}
    for i, b in enumerate(p["blocos"]):
        planos.update({f"b{i}.{k}": v for k, v in b.items()})

    mapa, pedacos, inicio, volta = [], [], 0, {}
    for nome, w in planos.items():
        w = np.asarray(w, np.float32)
        if w.ndim == 1:
            bruto, tipo, volta[nome] = w.tobytes(), "f32", w
        else:
            escala = np.maximum(np.abs(w).max(1), 1e-9) / 127
            q = np.clip(np.round(w / escala[:, None]), -127, 127).astype(np.int8)
            bruto, tipo, volta[nome] = escala.astype(np.float32).tobytes() + q.tobytes(), "int8", (q * escala[:, None]).astype(np.float32)
        bruto += b"\0" * (-len(bruto) % 4)
        mapa.append({"nome": nome, "forma": list(w.shape), "tipo": tipo, "inicio": inicio})
        pedacos.append(bruto); inicio += len(bruto)
    (MODELO / "modelo.bin").write_bytes(b"".join(pedacos))

    pq = {k: volta[k] for k in ("ficha", "posicao", "nfg", "nfb")}
    pq["blocos"] = [{k: volta[f"b{i}.{k}"] for k in b} for i, b in enumerate(p["blocos"])]
    _, valida, _ = carregar()
    dv = np.array(tok.codificar(valida), np.int32); T = cfg.contexto + 1
    blocos = dv[: len(dv) // T * T].reshape(-1, T)
    f = jax.jit(lambda p, ids: perda(p, ids, cfg))
    def mede(p): return float(np.mean([f(p, blocos[k:k + 64]) for k in range(0, len(blocos) - 63, 64)]))
    antes, depois = mede(p), mede(pq)
    print(f"validação inteira: float32 {antes:.4f} | int8 {depois:.4f} | {inicio/1e6:.2f} MB")

    frase = "Uma noite destas, vindo da cidade para o Engenho Novo, encontrei"
    ids = tok.codificar(frase)
    notas = np.asarray(aplicar(pq, jnp.array([ids]), cfg))[0, -1]
    json.dump({"frase": frase, "ids": ids, "notas": [round(float(x), 5) for x in notas]}, open(AQUI.parent / "testes" / "referencia.json", "w"), ensure_ascii=False)

    md = json.load(open(AQUI / "saida" / "medidas.json", encoding="utf-8"))
    pct = lambda x: f"{x * 100:.0f}%"
    copia = md["maiores_copias"]
    provas = [
        [f"{np.exp(md['trigramas'] - md['gpt']):.1f}x".replace(".", ","), "mais chance pro pedaço certo do que um modelo de trigramas, a estatística clássica, treinado nos mesmos textos."],
        [f"{int(np.median(copia))}", f"palavras seguidas: é o maior trecho igual ao de Machado num texto típico dele. Testei {len(copia)} textos, e o recorde foi {max(copia)}."],
        [pct(md["existem"]), f"das palavras que ele escreve aparecem nos livros do treino. Num texto de Machado que ele nunca viu, são {pct(md['existem_real'])}."],
        ["0,00002", "é a maior diferença que o teste aceita entre a conta do JavaScript e a do Python. Hoje passa."],
    ]
    medidas = {"frase": md["frase"], "etapas": md["etapas"], "provas": provas}
    json.dump({"config": cfg.dict(), "bytes": inicio, "parametros": historia["parametros"], "fichas_treino": historia["fichas_treino"], "perda": {"float32": round(antes, 4), "int8": round(depois, 4)},
               "melhor_passo": d["passo"], "escala_neuronios": md["escala_neuronios"], "cabecas": md["cabecas"], "trava": TRAVA, "medidas": medidas, "mapa": mapa, "vocab": tok.vocab, "fusoes": tok.fusoes},
              open(MODELO / "modelo.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
