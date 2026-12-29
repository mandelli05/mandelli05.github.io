"""De onde vem a imagem: gravador ou câmera IP (RTSP), foto por HTTP, webcam, arquivo de vídeo ou câmera de mentira.

Aqui só se lê. Não existe função que mexa na câmera, mude configuração ou apague gravação.
"""
from __future__ import annotations

import os
import re
import time
from dataclasses import dataclass, field
from datetime import datetime
from datetime import time as Hora
from typing import Any
from urllib.parse import unquote, urlsplit, urlunsplit

import cv2
import httpx2 as httpx
import numpy as np

Caixa = tuple[int, int, int, int]  # x1, y1, x2, y2 em pixels


class ErroCamera(Exception):
    """A câmera não entregou imagem. O texto nunca leva usuário nem senha."""


def sem_senha(texto: str) -> str:
    """Tira usuário e senha de qualquer endereço que apareça num texto."""
    return re.sub(r"(\w+://)[^/@\s]+@", r"\1***@", str(texto))


@dataclass
class Camera:
    nome: str
    endereco: str
    local: str = ""
    reservada: bool = False  # só mostra com o sim de uma pessoa, a cada vez
    zonas: list[tuple[float, float, float, float]] = field(default_factory=list)  # x1, y1, x2, y2 de 0 a 1: nunca saem
    horario: tuple[Hora, Hora] | None = None  # fora dele a IA não olha
    cena: Any = None  # só nas câmeras de mentira

    def aberta(self, agora: datetime) -> bool:
        if not self.horario:
            return True
        a, b = self.horario
        h = agora.time()
        return a <= h <= b if a <= b else (h >= a or h <= b)


def pegar(c: Camera, espera: float = 8.0) -> np.ndarray:
    """Um quadro da câmera, do jeito que ela mandou. A proteção vem depois, em privacidade.py."""
    e = c.endereco.strip()
    try:
        if c.cena is not None:
            img = c.cena.quadro()
        elif e.startswith(("http://", "https://")):
            img = _foto(e, espera)
        else:
            img = _video(int(e) if e.isdigit() else e, espera)
    except ErroCamera as x:
        raise ErroCamera(sem_senha(f"{c.nome}: {x}")) from None
    except Exception as x:  # nenhum erro de biblioteca sai daqui com o endereço dentro
        raise ErroCamera(sem_senha(f"{c.nome}: {type(x).__name__}: {x}")) from None
    if img is None or img.size == 0:
        raise ErroCamera(f"{c.nome}: a câmera respondeu, mas sem imagem")
    return img


def _video(fonte: int | str, espera: float) -> np.ndarray:
    os.environ.setdefault("OPENCV_FFMPEG_CAPTURE_OPTIONS", "rtsp_transport;tcp")
    ms = int(espera * 1000)
    cap = cv2.VideoCapture(fonte, cv2.CAP_ANY, [cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, ms, cv2.CAP_PROP_READ_TIMEOUT_MSEC, ms])
    try:
        if not cap.isOpened():
            raise ErroCamera("não consegui abrir. Confira o endereço, o usuário, a senha e se a câmera está ligada na rede")
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        if isinstance(fonte, str) and total > 1 and "://" not in fonte:  # arquivo de vídeo: anda com o relógio, como se fosse ao vivo
            fps = cap.get(cv2.CAP_PROP_FPS) or 25
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(time.time() * fps) % total)
        img, fim = None, time.monotonic() + espera
        for _ in range(4):  # os primeiros quadros de um gravador costumam vir velhos ou quebrados
            ok, q = cap.read()
            if ok:
                img = q
            if time.monotonic() > fim:
                break
        if img is None:
            raise ErroCamera("abriu, mas não mandou imagem")
        return img
    finally:
        cap.release()


def _foto(endereco: str, espera: float) -> np.ndarray:
    u = urlsplit(endereco)
    limpo = urlunsplit((u.scheme, u.hostname + (f":{u.port}" if u.port else ""), u.path, u.query, ""))
    usuario, senha = unquote(u.username or ""), unquote(u.password or "")
    with httpx.Client(timeout=espera, follow_redirects=False) as h:
        r = h.get(limpo)
        if r.status_code == 401 and usuario:
            pede = r.headers.get("www-authenticate", "").lower()
            r = h.get(limpo, auth=httpx.DigestAuth(usuario, senha) if "digest" in pede else httpx.BasicAuth(usuario, senha))
    if r.status_code == 401:
        raise ErroCamera("usuário ou senha recusados")
    if r.status_code != 200:
        raise ErroCamera(f"a câmera respondeu {r.status_code}")
    img = cv2.imdecode(np.frombuffer(r.content, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ErroCamera("a resposta não é uma imagem")
    return img
