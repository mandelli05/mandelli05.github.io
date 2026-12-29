"""O servidor visto por um cliente MCP de verdade, nas duas gerações do protocolo."""
import json
import sys

import pytest
from mcp import Client, StdioServerParameters
from mcp_types import ElicitResult

from mcp_tray import criar
from mcp_tray.trava import Diario, Limites

pytestmark = pytest.mark.anyio


def pessoa(acao="accept", marcou=True, antes=None):
    """Quem responde a pergunta. `vistas` guarda o que ela leu."""
    vistas = []

    async def responde(_, p):
        vistas.append(p.message)
        if antes:
            antes()
        return ElicitResult(action=acao, content={"autorizo": marcou} if acao == "accept" else None)
    responde.vistas = vistas
    return responde


@pytest.fixture(params=["legacy", "2026-07-28"])
def modo(request):
    return {"mode": request.param}


async def pedir(servidor, nome, dados=None, responde=None, **modo):
    async with Client(servidor, elicitation_callback=responde, **modo) as c:
        return await c.call_tool(nome, dados or {})


# ---------------------------------------------------------------- ler

async def test_le_produto_e_pedido(tray, loja):
    s = criar(tray)
    r = (await pedir(s, "buscar_produtos", {"nome": "barbante"})).structured_content
    assert r["existem"] == 2 and r["produtos"][0]["preco"] == 19.9
    p = (await pedir(s, "ver_pedido", {"pedido_id": 2060})).structured_content
    assert p["itens"] and p["cliente"]["nome"].endswith(".")


async def test_dado_pessoal_nao_sai_do_servidor(tray, loja):
    s, tudo = criar(tray), ""
    for i in loja.pedidos:
        tudo += json.dumps((await pedir(s, "ver_pedido", {"pedido_id": i})).structured_content, ensure_ascii=False)
    for c in loja.clientes.values():
        for campo in ("cpf", "email", "phone", "name"):
            assert c[campo] not in tudo, campo


async def test_pedidos_parados_sao_so_os_que_nao_sairam(tray):
    r = (await pedir(criar(tray), "pedidos_parados", {"dias": 3})).structured_content
    assert r["pedidos"] and all(p["situacao"] == "A ENVIAR" for p in r["pedidos"])


async def test_resumo_nao_conta_cancelado_nem_nao_pago(tray, loja):
    r = (await pedir(criar(tray), "resumo_de_vendas", {"desde": "2000-01-01"})).structured_content
    certo = sum(float(p["total"]) for p in loja.pedidos.values() if p["status"] not in ("CANCELADO", "AGUARDANDO PAGAMENTO"))
    assert r["vendido"] == round(certo, 2)


async def test_registro_que_nao_existe_vira_explicacao(tray):
    r = await pedir(criar(tray), "ver_pedido", {"pedido_id": 1})
    assert r.is_error and "não encontrou" in r.content[0].text


# ---------------------------------------------------------------- mudar

async def test_com_o_sim_o_preco_muda(tray, loja, modo):
    d, quem = Diario(), pessoa()
    r = await pedir(criar(tray, d), "mudar_preco", {"produto_id": 103, "preco": 17.9, "motivo": "igualar ao concorrente"}, quem, **modo)
    assert r.structured_content["fim"] == "feita" and loja.produtos[103]["price"] == "17.90"
    assert quem.vistas == ["Barbante cru nº 6 600 g\nPreço: R$ 19,90 → R$ 17,90\nMotivo que a IA deu: igualar ao concorrente"]
    assert [m.fim for m in d.linhas] == ["feita"]


@pytest.mark.parametrize("quem", [pessoa("decline"), pessoa("cancel"), pessoa("accept", marcou=False)])
async def test_sem_o_sim_nada_muda(tray, loja, modo, quem):
    r = await pedir(criar(tray), "mudar_preco", {"produto_id": 103, "preco": 17.9, "motivo": "teste"}, quem, **modo)
    assert r.structured_content["fim"] == "recusada" and loja.produtos[103]["price"] == "19.90"
    assert not [c for c in loja.chamadas if c[0] == "PUT"]


async def test_cliente_que_nao_pergunta_nao_muda(tray, loja, modo):
    r = await pedir(criar(tray), "mudar_preco", {"produto_id": 103, "preco": 17.9, "motivo": "teste"}, None, **modo)
    assert r.is_error and "nada foi mudado" in r.content[0].text and loja.produtos[103]["price"] == "19.90"


@pytest.mark.parametrize("ferramenta,dados,porque", [
    ("mudar_preco", {"produto_id": 103, "preco": 13}, "passa de 30%"),
    ("mudar_preco", {"produto_id": 103, "preco": 35}, "passa de 50%"),
    ("mudar_preco", {"produto_id": 111, "preco": 20}, "abaixo do custo"),
    ("mudar_estoque", {"produto_id": 103, "estoque": -1}, "negativo"),
    ("mudar_estoque", {"produto_id": 103, "estoque": 5000}, "limite de estoque"),
    ("mudar_situacao", {"pedido_id": 2060, "situacao": "VOANDO"}, "não existe na loja"),
])
async def test_o_limite_barra_antes_de_perguntar(tray, loja, modo, ferramenta, dados, porque):
    quem, d = pessoa(), Diario()
    r = await pedir(criar(tray, d), ferramenta, {**dados, "motivo": "teste"}, quem, **modo)
    assert r.is_error and porque in r.content[0].text and not quem.vistas and d.linhas[0].fim == "barrada"
    assert not [c for c in loja.chamadas if c[0] == "PUT"]


async def test_se_mudou_no_meio_do_caminho_nao_grava_por_cima(tray, loja):
    def outra_pessoa(): loja.produtos[103]["price"] = "18.50"
    r = await pedir(criar(tray), "mudar_preco", {"produto_id": 103, "preco": 17.9, "motivo": "teste"}, pessoa(antes=outra_pessoa), mode="legacy")
    assert r.structured_content["fim"] == "recusada" and "mudou enquanto" in r.structured_content["explica"] and loja.produtos[103]["price"] == "18.50"


async def test_no_protocolo_novo_ele_pergunta_de_novo_com_o_valor_certo(tray, loja):
    vezes = []

    def outra_pessoa():
        if not vezes: loja.produtos[103]["price"] = "18.50"
        vezes.append(1)
    quem = pessoa(antes=outra_pessoa)
    r = await pedir(criar(tray), "mudar_preco", {"produto_id": 103, "preco": 17.9, "motivo": "teste"}, quem, mode="2026-07-28")
    assert "R$ 19,90 → R$ 17,90" in quem.vistas[0] and "R$ 18,50 → R$ 17,90" in quem.vistas[1]
    assert r.structured_content["fim"] == "feita" and r.structured_content["antes"] == "R$ 18,50"


async def test_confere_se_gravou_mesmo(tray, loja, monkeypatch):
    async def finge(*_): return {"code": 200}
    monkeypatch.setattr(tray, "mudar", finge)
    r = await pedir(criar(tray), "mudar_estoque", {"produto_id": 103, "estoque": 7, "motivo": "contagem"}, pessoa())
    assert r.structured_content["fim"] == "não confirmada"


async def test_muda_a_situacao_do_pedido(tray, loja, modo):
    i = next(i for i, p in loja.pedidos.items() if p["status"] == "A ENVIAR")
    r = await pedir(criar(tray), "mudar_situacao", {"pedido_id": i, "situacao": "enviado", "motivo": "saiu hoje"}, pessoa(), **modo)
    assert r.structured_content["fim"] == "feita" and loja.pedidos[i]["status"] == "ENVIADO"


async def test_ritmo_de_mudancas_tem_teto(tray):
    s, quem = criar(tray, limites=Limites(por_hora=2)), pessoa()
    fins = []
    for n in (7, 8, 9):
        r = await pedir(s, "mudar_estoque", {"produto_id": 103, "estoque": n, "motivo": "contagem"}, quem)
        fins.append("barrada" if r.is_error else r.structured_content["fim"])
    assert fins == ["feita", "feita", "barrada"]


async def test_diario_fica_no_disco(tray, tmp_path):
    arquivo = tmp_path / "diario.jsonl"
    await pedir(criar(tray, Diario(arquivo)), "mudar_estoque", {"produto_id": 103, "estoque": 7, "motivo": "contagem"}, pessoa())
    assert [m.depois for m in Diario(arquivo).linhas] == ["7"]


async def test_so_leitura_nao_tem_ferramenta_de_mudanca(tray):
    async with Client(criar(tray, so_leitura=True)) as c:
        nomes = [f.name for f in (await c.list_tools()).tools]
    assert "buscar_pedidos" in nomes and not [n for n in nomes if n.startswith("mudar")]


async def test_a_ia_nao_ve_a_pergunta_nem_responde_no_lugar_da_pessoa(tray):
    """O sim não é um dado que a IA possa mandar: ele não aparece no formulário da ferramenta."""
    async with Client(criar(tray)) as c:
        f = {f.name: f for f in (await c.list_tools()).tools}["mudar_preco"]
    assert set(f.input_schema["properties"]) == {"produto_id", "preco", "motivo"}


async def test_programa_de_verdade_pela_entrada_padrao():
    async with Client(StdioServerParameters(command=sys.executable, args=["-m", "mcp_tray", "--demo"]), elicitation_callback=pessoa()) as c:
        r = await c.call_tool("mudar_preco", {"produto_id": 103, "preco": 18.9, "motivo": "teste"})
        assert r.structured_content["fim"] == "feita"
        assert (await c.call_tool("diario_de_mudancas", {})).structured_content["result"][0]["depois"] == "R$ 18,90"
