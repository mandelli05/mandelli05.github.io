"""Liga o servidor.

    mcp-tray                liga na sua loja, pela entrada e saída padrão
    mcp-tray --demo         liga numa loja de mentira, sem chave nenhuma
    mcp-tray --so-leitura   some com as ferramentas de mudança
    mcp-tray entrar         conecta a sua loja, uma vez só
"""
import argparse
import asyncio
import os
import sys
from getpass import getpass
from pathlib import Path

import httpx2 as httpx

from .servidor import criar
from .trava import Diario, Limites
from .tray import Cofre, ErroTray, Tray

PASTA = Path(os.environ.get("MCP_TRAY_PASTA", Path.home() / ".mcp-tray"))


async def entrar() -> None:
    """As chaves são digitadas no terminal. Nunca passam pela conversa com a IA nem pela configuração dela."""
    print("Crie um aplicativo no painel de parceiros da Tray para ter estes dados.\n")
    endereco = input("Endereço da API (https://sualoja.com.br/web_api): ").strip()
    chave, segredo, codigo = (getpass(f"{x}: ").strip() for x in ("consumer_key", "consumer_secret", "code"))
    tray = Tray(Cofre(PASTA / "loja.json"))
    await tray.entrar(endereco, chave, segredo, codigo)
    produtos, total = await tray.lista("/products", "Products", "Product", 1)
    print(f"\nPronto. A loja tem {total} produtos. O acesso ficou guardado em {PASTA / 'loja.json'}, que só você lê.")


async def demo() -> Tray:
    from .loja_demo import LojaDemo

    loja = LojaDemo()
    tray = Tray(Cofre(None), transporte=httpx.ASGITransport(app=loja.app))
    await tray.entrar("https://loja.demo", loja.CHAVE, loja.SEGREDO, loja.CODIGO)
    return tray


def main() -> None:
    a = argparse.ArgumentParser(prog="mcp-tray", description="Liga a sua IA na sua loja da Tray.")
    a.add_argument("acao", nargs="?", choices=["entrar"], help="conecta a loja uma vez")
    a.add_argument("--demo", action="store_true", help="usa uma loja de mentira")
    a.add_argument("--so-leitura", action="store_true", help="tira as ferramentas de mudança")
    a = a.parse_args()
    try:
        if a.acao == "entrar":
            return asyncio.run(entrar())
        tray = asyncio.run(demo()) if a.demo else Tray(Cofre(PASTA / "loja.json"))
        criar(tray, Diario(None if a.demo else PASTA / "diario.jsonl"), Limites.do_ambiente(), a.so_leitura).run("stdio")
    except ErroTray as e:
        sys.exit(str(e))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
