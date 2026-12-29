"""Lê o cameras.toml. Usuário e senha das câmeras ficam só nesse arquivo, na máquina de quem instalou."""
from __future__ import annotations

import os
import stat
import tomllib
from dataclasses import dataclass, field
from datetime import time as Hora
from pathlib import Path

from .camera import Camera

EXEMPLO = '''# Câmeras que a IA pode olhar. Este arquivo tem senha: deixe só nesta máquina.

privacidade = "rosto"      # "rosto" borra os rostos antes de a imagem sair. "nenhuma" manda como veio.
largura = 960              # tamanho máximo da imagem que sai daqui, em pixels
olhadas_por_hora = 60

[[camera]]
nome = "Portaria"
local = "entrada do prédio"
# Gravador Intelbras ou Dahua: canal 1, fluxo extra (mais leve)
endereco = "rtsp://USUARIO:SENHA@192.168.1.108:554/cam/realmonitor?channel=1&subtype=1"

[[camera]]
nome = "Caixa"
local = "frente do caixa"
# Gravador Hikvision: canal 2, fluxo extra
endereco = "rtsp://USUARIO:SENHA@192.168.1.64:554/Streaming/Channels/202"
reservada = true                      # só mostra com o sim de uma pessoa, a cada vez
zonas = [[0.60, 0.10, 0.95, 0.40]]    # x1, y1, x2, y2 de 0 a 1: este pedaço nunca sai
horario = "08:00-18:30"               # fora deste horário a IA não olha

[[camera]]
nome = "Garagem"
# Câmera Wi-Fi Tapo: crie a "conta da câmera" no aplicativo e use aqui
endereco = "rtsp://USUARIO:SENHA@192.168.1.50:554/stream2"
'''


class ErroConfig(Exception): ...


@dataclass
class Ajustes:
    cameras: list[Camera] = field(default_factory=list)
    privacidade: str = "rosto"
    largura: int = 960
    por_hora: int = 60


def _horario(texto: str, nome: str) -> tuple[Hora, Hora]:
    try:
        a, b = (Hora.fromisoformat(x.strip()) for x in texto.split("-"))
        return a, b
    except ValueError:
        raise ErroConfig(f'Câmera "{nome}": o horário precisa ser assim: "08:00-18:30".') from None


def carregar(caminho: Path) -> Ajustes:
    if not caminho.exists():
        raise ErroConfig(f"Não achei {caminho}. Rode `mcp-cftv exemplo` para criar um modelo, ou `mcp-cftv --demo` para usar câmeras de mentira.")
    try:
        d = tomllib.loads(caminho.read_text(encoding="utf-8"))
    except tomllib.TOMLDecodeError as e:
        raise ErroConfig(f"{caminho} está com erro de escrita: {e}") from None
    if os.name == "posix" and stat.S_IMODE(caminho.stat().st_mode) & 0o077:
        caminho.chmod(0o600)  # tem senha dentro: só o dono lê
    a = Ajustes(privacidade=d.get("privacidade", "rosto"), largura=int(d.get("largura", 960)), por_hora=int(d.get("olhadas_por_hora", 60)))
    if a.privacidade not in ("rosto", "nenhuma"):
        raise ErroConfig('privacidade precisa ser "rosto" ou "nenhuma".')
    if not 320 <= a.largura <= 1920:
        raise ErroConfig("largura precisa ficar entre 320 e 1920.")
    nomes = set()
    for c in d.get("camera", []):
        nome, endereco = str(c.get("nome", "")).strip(), str(c.get("endereco", "")).strip()
        if not nome or not endereco:
            raise ErroConfig("Toda câmera precisa de nome e endereco.")
        if nome.lower() in nomes:
            raise ErroConfig(f'Há duas câmeras chamadas "{nome}".')
        if "USUARIO:SENHA" in endereco:
            raise ErroConfig(f'Câmera "{nome}": troque USUARIO e SENHA pelos da câmera.')
        nomes.add(nome.lower())
        zonas = [tuple(float(v) for v in z) for z in c.get("zonas", [])]
        if any(len(z) != 4 or not (0 <= z[0] < z[2] <= 1 and 0 <= z[1] < z[3] <= 1) for z in zonas):
            raise ErroConfig(f'Câmera "{nome}": cada zona são quatro números de 0 a 1: x1, y1, x2, y2.')
        a.cameras.append(Camera(nome, endereco, str(c.get("local", "")), bool(c.get("reservada", False)), zonas, _horario(c["horario"], nome) if c.get("horario") else None))
    if not a.cameras:
        raise ErroConfig(f"{caminho} não tem nenhuma câmera.")
    return a
