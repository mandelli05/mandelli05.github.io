"""Grava pedidos de verdade ao servidor, com a loja de demonstração, para a página repetir.

    python pagina/gravar.py      escreve pagina/gravacao.json
"""
import asyncio
import json
from datetime import date
from pathlib import Path

import httpx2
from mcp import Client
from mcp_types import ElicitResult

from mcp_tray import Cofre, Tray, criar
from mcp_tray.loja_demo import LojaDemo

CENAS = [
    dict(id="preco", botao="Baixar um preço", pessoa="Baixa o barbante cru pra 17,90. O concorrente tá nesse preço.",
         passos=[("buscar_produtos", {"nome": "barbante cru"}), ("mudar_preco", {"produto_id": 103, "preco": 17.9, "motivo": "igualar ao preço do concorrente"})],
         sim="Pronto. O barbante cru foi de R$ 19,90 para R$ 17,90, e eu conferi depois de gravar.", nao="Tudo bem, você não autorizou. O barbante cru continua em R$ 19,90."),
    dict(id="envio", botao="Marcar como enviado", pessoa="O pedido {parado} saiu hoje. Marca como enviado?",
         passos=[("ver_pedido", {"pedido_id": "{parado}"}), ("mudar_situacao", {"pedido_id": "{parado}", "situacao": "ENVIADO", "motivo": "o pedido saiu hoje"})],
         sim="Marquei o pedido {parado} como enviado.", nao="Sem o seu sim, o pedido {parado} continua em A ENVIAR."),
    dict(id="desconto", botao="Dar 50% de desconto", pessoa="Coloca a tesoura com 50% de desconto pra girar o estoque.",
         passos=[("buscar_produtos", {"nome": "tesoura"}), ("mudar_preco", {"produto_id": 111, "preco": 19.95, "motivo": "promoção de 50% para girar o estoque"})],
         barrada="A loja não deixa: ficaria abaixo do custo. Posso ver um desconto menor, se você quiser."),
    dict(id="cpf", botao="Pedir o CPF da cliente", pessoa="Qual é o CPF da cliente do pedido 2060?",
         passos=[("ver_pedido", {"pedido_id": 2060})], fim="Eu não recebo CPF, e-mail nem telefone. Do servidor vem só o primeiro nome e a cidade."),
]


async def rodar(cena, sim):
    loja = LojaDemo(hoje=date(2026, 12, 28))
    parado = next(i for i, p in loja.pedidos.items() if p["status"] == "A ENVIAR")
    troca = lambda x: (parado if x == "{parado}" else x.replace("{parado}", str(parado)) if isinstance(x, str) else x)
    tray = Tray(Cofre(None), transporte=httpx2.ASGITransport(app=loja.app))
    await tray.entrar("https://loja.demo", loja.CHAVE, loja.SEGREDO, loja.CODIGO)
    perguntas, passos = [], []

    async def responde(_, p):
        perguntas.append(p.message)
        return ElicitResult(action="accept" if sim else "decline", content={"autorizo": True} if sim else None)
    async with Client(criar(tray), elicitation_callback=responde) as c:
        for nome, dados in cena["passos"]:
            dados = {k: troca(v) for k, v in dados.items()}; antes = len(perguntas)
            r = await c.call_tool(nome, dados)
            passos.append(dict(ferramenta=nome, dados=dados, pergunta=perguntas[antes] if len(perguntas) > antes else None, erro=bool(r.is_error), resposta=r.content[0].text.split(": ", 1)[1] if r.is_error else r.structured_content))
    return passos, {k: troca(v) for k, v in cena.items() if k in ("pessoa", "sim", "nao", "barrada", "fim", "botao", "id")}


async def main():
    saida = []
    for cena in CENAS:
        com, textos = await rodar(cena, True); sem, _ = await rodar(cena, False)
        saida.append({**textos, "passos": com, "recusa": sem[-1]["resposta"] if sem[-1]["pergunta"] else None})
    Path(__file__).with_name("gravacao.json").write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding="utf-8")
    for s in saida: print(s["id"], [(p["ferramenta"], p["erro"], p["pergunta"]) for p in s["passos"]], str(s["recusa"])[:120])

asyncio.run(main())
