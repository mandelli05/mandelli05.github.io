"""Tokenizador BPE escrito do zero.

Começa nas letras e junta, uma a uma, as duplas que mais aparecem, até completar o vocabulário.
A contagem é por palavra (com o espaço da frente grudado), o que deixa o treino rápido.
"""
import json
import re
from collections import Counter, defaultdict

PEDACOS = re.compile(r" ?[A-Za-zÀ-ÿ]+| ?[0-9]+| ?[^\sA-Za-zÀ-ÿ0-9]+|\n| +")


def treinar(texto: str, tamanho: int):
    palavras = Counter(PEDACOS.findall(texto))
    letras = sorted({c for p in palavras for c in p})
    vocab, fusoes = list(letras), []
    seqs = [list(p) for p in palavras]
    vezes = list(palavras.values())
    pares, onde = Counter(), defaultdict(set)
    for i, s in enumerate(seqs):
        for a, b in zip(s, s[1:]):
            pares[a, b] += vezes[i]
            onde[a, b].add(i)
    while len(vocab) < tamanho:
        (a, b), n = max(pares.items(), key=lambda kv: (kv[1], kv[0]))
        if n < 2:
            break
        novo = a + b
        fusoes.append([a, b])
        if novo not in vocab:
            vocab.append(novo)
        for i in list(onde[a, b]):
            s, k = seqs[i], 0
            for x, y in zip(s, s[1:]):
                pares[x, y] -= vezes[i]
                if pares[x, y] <= 0:
                    del pares[x, y]
                onde[x, y].discard(i)
            junto = []
            while k < len(s):
                if k + 1 < len(s) and s[k] == a and s[k + 1] == b:
                    junto.append(novo); k += 2
                else:
                    junto.append(s[k]); k += 1
            seqs[i] = junto
            for x, y in zip(junto, junto[1:]):
                pares[x, y] += vezes[i]
                onde[x, y].add(i)
    return vocab, fusoes


class Tokenizador:
    def __init__(self, vocab, fusoes):
        self.vocab, self.fusoes = vocab, fusoes
        self.id = {t: i for i, t in enumerate(vocab)}
        self.ordem = {tuple(f): i for i, f in enumerate(fusoes)}
        self.cache = {}

    def _pedaco(self, p):
        if p in self.cache:
            return self.cache[p]
        s = [c for c in p if c in self.id]
        while len(s) > 1:
            melhor = min(range(len(s) - 1), key=lambda k: self.ordem.get((s[k], s[k + 1]), 1e9))
            if (s[melhor], s[melhor + 1]) not in self.ordem:
                break
            a, b, junto, k = s[melhor], s[melhor + 1], [], 0
            while k < len(s):
                if k + 1 < len(s) and s[k] == a and s[k + 1] == b:
                    junto.append(a + b); k += 2
                else:
                    junto.append(s[k]); k += 1
            s = junto
        self.cache[p] = [self.id[t] for t in s]
        return self.cache[p]

    def codificar(self, texto):
        return [i for p in PEDACOS.findall(texto) for i in self._pedaco(p)]

    def decodificar(self, ids):
        return "".join(self.vocab[i] for i in ids)

    def salvar(self, caminho):
        json.dump({"vocab": self.vocab, "fusoes": self.fusoes}, open(caminho, "w", encoding="utf-8"), ensure_ascii=False)

    @classmethod
    def abrir(cls, caminho):
        d = json.load(open(caminho, encoding="utf-8"))
        return cls(d["vocab"], d["fusoes"])
