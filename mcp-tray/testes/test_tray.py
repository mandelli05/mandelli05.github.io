"""A conversa com a API: token, limite de chamadas, repetição e páginas."""
import stat

import httpx2
import pytest

from mcp_tray import Cofre, Tray
from mcp_tray.tray import POR_MINUTO, ErroTray

pytestmark = pytest.mark.anyio


async def test_token_fica_num_arquivo_que_so_o_dono_le(loja, tmp_path):
    arquivo = tmp_path / "pasta" / "loja.json"
    t = Tray(Cofre(arquivo), transporte=httpx2.ASGITransport(app=loja.app))
    await t.entrar("https://loja.demo/", loja.CHAVE, loja.SEGREDO, loja.CODIGO)
    assert stat.S_IMODE(arquivo.stat().st_mode) == 0o600
    texto = arquivo.read_text()
    assert "token-1" in texto and loja.SEGREDO not in texto and loja.CODIGO not in texto
    assert Cofre(arquivo).dados["endereco"] == "https://loja.demo"


async def test_codigo_errado_nao_entra(loja):
    with pytest.raises(ErroTray, match="não liberou"):
        await Tray(Cofre(None), transporte=httpx2.ASGITransport(app=loja.app)).entrar("https://loja.demo", "x", "y", "z")


async def test_renova_o_token_vencido(tray, loja):
    tray.cofre.guardar(date_expiration_access_token="2020-01-01 00:00:00")
    await tray.ler("/products/101")
    assert loja.chamadas == [("GET", "/auth"), ("GET", "/products/101")]


async def test_renova_quando_a_tray_recusa(tray, loja):
    loja.valido = "token-9"; loja.emitidos = 1
    assert (await tray.ler("/products/101"))["Product"]["id"] == "101"
    assert loja.chamadas == [("GET", "/products/101"), ("GET", "/auth"), ("GET", "/products/101")]


async def test_leitura_repete_quando_a_tray_tropeca(tray, loja):
    loja.falhas = [500, 429]
    assert (await tray.ler("/products/101"))["Product"]["id"] == "101"
    assert len(loja.chamadas) == 3


async def test_mudanca_nunca_repete(tray, loja):
    loja.falhas = [500]
    with pytest.raises(ErroTray):
        await tray.mudar("/products/101", {"Product": {"price": "5.00"}})
    assert loja.chamadas == [("PUT", "/products/101")]


async def test_erro_nao_mostra_token_nem_endereco(tray, loja):
    loja.falhas = [500, 500, 500]
    with pytest.raises(ErroTray) as e:
        await tray.ler("/products/101")
    assert "token" not in str(e.value) and "loja.demo" not in str(e.value) and e.value.__cause__ is None


async def test_espera_a_vez_quando_o_minuto_enche(tray):
    agora, esperas = [0.0], []

    async def dormir(s):
        esperas.append(s); agora[0] += s
    tray.relogio, tray.dormir = (lambda: agora[0]), dormir
    tray.chamadas.clear()
    for _ in range(POR_MINUTO):
        await tray._vez()
    assert not esperas
    await tray._vez()
    assert esperas == [60]


async def test_junta_as_paginas(tray, loja):
    itens, total = await tray.lista("/orders", "Orders", "Order", 100)
    assert len(itens) == total == 64 and len({p["id"] for p in itens}) == 64 and len(loja.chamadas) == 2


async def test_sem_loja_conectada_explica_o_que_fazer():
    with pytest.raises(ErroTray, match="mcp-tray entrar"):
        await Tray(Cofre(None)).ler("/products")
