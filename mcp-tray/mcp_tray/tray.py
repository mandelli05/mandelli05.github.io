"""Conversa com a API da Tray (developers.tray.com.br).

Cuida do que é chato e perigoso: renovar o token, respeitar o limite de chamadas, repetir só o que pode ser
repetido e nunca deixar uma chave aparecer numa mensagem de erro.
"""
from __future__ import annotations

import asyncio
import json
import os
import time
from collections import deque
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import httpx2 as httpx

POR_MINUTO = 170  # a Tray aceita 180 por loja; sobra um pouco para os outros aplicativos
POR_PAGINA = 50  # o máximo que ela devolve de uma vez
TENTATIVAS = 3


class ErroTray(Exception):
    """Um erro que dá para mostrar: diz o que houve sem endereço, token ou chave."""


class Cofre:
    """Guarda o endereço da loja e os tokens num arquivo que só o dono do computador lê."""

    def __init__(self, caminho: Path | None):
        self.caminho = caminho
        self.dados: dict[str, Any] = json.loads(caminho.read_text(encoding="utf-8")) if caminho and caminho.exists() else {}

    def guardar(self, **novos: Any) -> None:
        self.dados.update({k: v for k, v in novos.items() if v is not None})
        if not self.caminho:
            return
        self.caminho.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        rascunho = self.caminho.with_suffix(".novo")
        with os.fdopen(os.open(rascunho, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f:
            json.dump(self.dados, f, ensure_ascii=False, indent=1)
        rascunho.replace(self.caminho)


class Tray:
    def __init__(self, cofre: Cofre, transporte: httpx.AsyncBaseTransport | None = None, relogio=time.monotonic, dormir=asyncio.sleep):
        self.cofre, self.relogio, self.dormir = cofre, relogio, dormir
        self.http = httpx.AsyncClient(transport=transporte, timeout=20)
        self.chamadas: deque[float] = deque()
        self.renovando = asyncio.Lock()

    # ------------------------------------------------------------------ token

    async def entrar(self, endereco: str, chave: str, segredo: str, codigo: str) -> dict[str, Any]:
        """Troca o código de autorização pelos tokens. Só acontece uma vez, na instalação."""
        self.cofre.guardar(endereco=endereco.rstrip("/"))
        r = await self._enviar("POST", "/auth", data={"consumer_key": chave, "consumer_secret": segredo, "code": codigo})
        return self._aceitar_tokens(r)

    def _aceitar_tokens(self, r: httpx.Response) -> dict[str, Any]:
        d = self._corpo(r)
        if r.status_code not in (200, 201) or "access_token" not in d:
            raise ErroTray(f"A Tray não liberou o acesso ({r.status_code}). Rode `mcp-tray entrar` de novo com um código novo.")
        self.cofre.guardar(**{k: d.get(k) for k in ("access_token", "refresh_token", "date_expiration_access_token", "date_expiration_refresh_token", "store_id")})
        return d

    def _vencido(self) -> bool:
        ate = self.cofre.dados.get("date_expiration_access_token")
        try:
            return bool(ate) and datetime.fromisoformat(ate) - timedelta(minutes=5) < datetime.now()
        except ValueError:
            return False

    async def _token(self, trocar: str | None = None) -> str:
        """O token de agora. `trocar` é o que acabou de ser recusado: se ninguém renovou ainda, renova."""
        async with self.renovando:
            d = self.cofre.dados
            if not d.get("access_token"):
                raise ErroTray("Falta conectar a loja. Rode `mcp-tray entrar` no terminal.")
            if self._vencido() or d["access_token"] == trocar:
                self._aceitar_tokens(await self._enviar("GET", "/auth", params={"refresh_token": d.get("refresh_token", "")}))
            return self.cofre.dados["access_token"]

    # ------------------------------------------------------------------ chamadas

    async def _vez(self) -> None:
        """Espera a vez quando o minuto encheu."""
        while True:
            agora = self.relogio()
            while self.chamadas and agora - self.chamadas[0] >= 60:
                self.chamadas.popleft()
            if len(self.chamadas) < POR_MINUTO:
                self.chamadas.append(agora)
                return
            await self.dormir(60 - (agora - self.chamadas[0]))

    async def _enviar(self, metodo: str, caminho: str, **k: Any) -> httpx.Response:
        endereco = self.cofre.dados.get("endereco")
        if not endereco:
            raise ErroTray("Falta conectar a loja. Rode `mcp-tray entrar` no terminal.")
        await self._vez()
        try:
            return await self.http.request(metodo, endereco + caminho, **k)
        except httpx.TransportError as e:
            raise ErroTray(f"Não consegui falar com a Tray ({type(e).__name__}).") from None

    @staticmethod
    def _corpo(r: httpx.Response) -> dict[str, Any]:
        try:
            d = r.json()
        except ValueError:
            raise ErroTray(f"A Tray respondeu algo que não é JSON ({r.status_code}).") from None
        return d if isinstance(d, dict) else {"lista": d}

    async def _pedir(self, metodo: str, caminho: str, params: dict[str, Any] | None = None, corpo: dict[str, Any] | None = None) -> dict[str, Any]:
        token, renovou = await self._token(), False
        for tentativa in range(1, TENTATIVAS + 1):
            r = await self._enviar(metodo, caminho, params={**(params or {}), "access_token": token}, **({"json": corpo} if corpo else {}))
            if r.status_code == 401 and not renovou:
                token, renovou = await self._token(trocar=token), True
                continue
            # leitura pode repetir; mudança não: se a resposta se perdeu, ela pode já ter valido
            if metodo == "GET" and (r.status_code == 429 or r.status_code >= 500) and tentativa < TENTATIVAS:
                await self.dormir(2 ** tentativa)
                continue
            break
        if r.status_code == 404:
            raise ErroTray("A Tray não encontrou esse registro.")
        if r.status_code >= 400:
            raise ErroTray(f"A Tray recusou o pedido ({r.status_code}).")
        return self._corpo(r)

    async def ler(self, caminho: str, **params: Any) -> dict[str, Any]:
        return await self._pedir("GET", caminho, {k: v for k, v in params.items() if v not in (None, "")})

    async def mudar(self, caminho: str, corpo: dict[str, Any]) -> dict[str, Any]:
        return await self._pedir("PUT", caminho, corpo=corpo)

    async def lista(self, caminho: str, plural: str, singular: str, limite: int, **params: Any) -> tuple[list[dict[str, Any]], int]:
        """Junta as páginas até `limite`. Devolve os registros, já sem o embrulho da Tray, e o total que existe."""
        itens: list[dict[str, Any]] = []
        pagina = total = 1
        while len(itens) < limite and (pagina == 1 or len(itens) < total):
            d = await self.ler(caminho, page=pagina, limit=min(POR_PAGINA, limite), **params)
            novos = [x.get(singular, x) for x in d.get(plural, [])]
            total = int(d.get("paging", {}).get("total", len(novos)))
            itens += novos
            pagina += 1
            if not novos:
                break
        return itens[:limite], total
