import httpx2
import pytest

from mcp_tray import Cofre, Tray
from mcp_tray.loja_demo import LojaDemo


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def loja():
    return LojaDemo()


@pytest.fixture
async def tray(loja):
    async def sem_espera(_): ...
    t = Tray(Cofre(None), transporte=httpx2.ASGITransport(app=loja.app), dormir=sem_espera)
    await t.entrar("https://loja.demo", loja.CHAVE, loja.SEGREDO, loja.CODIGO)
    loja.chamadas.clear()
    return t
