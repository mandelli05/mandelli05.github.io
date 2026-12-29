"""Grava a sessão que a página repete: um cliente MCP de verdade falando com o servidor, nas câmeras de mentira.

    python pagina/gravar.py

As imagens saem em pagina/img e o resto em pagina/gravacao.json. As frases do Claude ficam em RESPOSTAS:
foram escritas por ele, olhando estas mesmas imagens.
"""
import base64
import json
import sys
from pathlib import Path

import anyio
from mcp import Client
from mcp_types import ElicitResult

AQUI = Path(__file__).parent
sys.path.insert(0, str(AQUI.parent))
from mcp_cftv import Diario, criar  # noqa: E402
from mcp_cftv.demo import cameras  # noqa: E402

CENAS = [  # id, pergunta, momento do roteiro, ferramenta, argumentos
    ("ronda", "Faz uma ronda nas câmeras.", 5, "olhar_todas", {"motivo": "ronda de abertura"}),
    ("balcao", "Tem cliente esperando no balcão?", 38, "olhar", {"camera": "Balcão", "motivo": "ver se tem cliente esperando"}),
    ("estoque", "Ouvi um barulho no estoque. Mudou alguma coisa?", 60, "comparar", {"camera": "Estoque", "motivo": "barulho vindo do estoque"}),
    ("portaria", "Quem está na portaria?", 40, "olhar", {"camera": "Portaria", "motivo": "o interfone tocou"}),
    ("pacote", "Ficou alguma coisa em cima do balcão?", 100, "olhar", {"camera": "Balcão", "motivo": "conferir o balcão depois que a cliente saiu"}),
]
RESPOSTAS = {
    "ronda": "Balcão: uma pessoa atrás do balcão, de verde, e nenhum cliente. Estoque: prateleiras cheias, ninguém, nada no chão. A Portaria é reservada, então ficou fora da ronda.",
    "balcao": "Tem. Uma pessoa de vermelho está parada na frente do balcão, de frente para o atendente. Não há nada em cima do balcão. Os dois rostos chegaram quadriculados e o visor do caixa veio tapado.",
    "estoque": "Mudou. Sumiu uma caixa da prateleira de cima, a terceira da esquerda, e há uma caixa caída no chão, logo abaixo. Não tem ninguém na cena.",
    "portaria": "A porta está aberta e uma pessoa de azul está entrando. Quem é, eu não digo: o rosto chega quadriculado e o programa não faz reconhecimento.",
    "portaria_nao": "Você não autorizou, então eu não vi a portaria. A recusa ficou no diário.",
    "pacote": "Ficou. Tem um pacote em cima do balcão e não há mais cliente na frente. O atendente continua atrás do balcão.",
}


async def main() -> None:
    t = [0.0]
    diario = Diario()
    s = criar(cameras(lambda: t[0]), diario=diario)
    sim, lidas = [True], []

    async def pessoa(_, p):
        lidas.append(p.message)
        return ElicitResult(action="accept", content={"autorizo": sim[0]})

    cenas = []
    async with Client(s, elicitation_callback=pessoa) as c:
        for nome, pergunta, quando, ferramenta, dados in CENAS:
            t[0] = quando
            cena = {"id": nome, "pergunta": pergunta, "ferramenta": ferramenta, "dados": dados, "resposta": RESPOSTAS[nome]}
            if nome == "portaria":  # a mesma pergunta, com o não e com o sim
                sim[0] = False
                r = await c.call_tool(ferramenta, dados)
                cena["recusada"] = {"erro": r.content[0].text, "linha": diario.linhas[-1].model_dump(mode="json"), "resposta": RESPOSTAS["portaria_nao"]}
                sim[0] = True
            r = await c.call_tool(ferramenta, dados)
            assert not r.is_error, r.content[0].text
            (AQUI / "img" / f"{nome}.jpg").write_bytes(base64.b64decode(next(b.data for b in r.content if b.type == "image")))
            cena["conta"] = json.loads(next(b.text for b in r.content if b.type == "text"))
            cena["imagem"] = f"pagina/img/{nome}.jpg"
            cena["linhas"] = [o.model_dump(mode="json") for o in diario.linhas if o.fim == "mostrada" and o.numero > (cenas[-1]["ate"] if cenas else 0)]
            cena["ate"] = diario.linhas[-1].numero
            if nome == "portaria":
                cena["pergunta_a_pessoa"] = lidas[-1]
            cenas.append(cena)
        ferramentas = [{"nome": f.name, "titulo": f.title} for f in (await c.list_tools()).tools]
    (AQUI / "gravacao.json").write_text(json.dumps({"ferramentas": ferramentas, "cenas": cenas}, ensure_ascii=False, indent=1), encoding="utf-8")
    for c in cenas:
        print(c["id"], c["ferramenta"], json.dumps(c["conta"], ensure_ascii=False)[:150])


anyio.run(main)
