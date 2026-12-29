"""Três câmeras de mentira, para testar sem câmera nenhuma e sem filmar ninguém.

As cenas são desenhos que seguem um roteiro de dois minutos e depois recomeçam.
Como desenho não tem rosto de verdade, é a própria cena que diz onde estão as cabeças.
"""
from __future__ import annotations

import time
from datetime import datetime, timedelta
from typing import Callable

import cv2
import numpy as np

from .camera import Caixa, Camera

L, A = 1280, 720
VOLTA = 120.0
PELE, ROUPAS = (150, 180, 225), [(120, 70, 40), (60, 110, 60), (60, 60, 150), (90, 90, 90)]
CORES = [(60, 60, 200), (60, 160, 220), (70, 170, 90), (190, 120, 60), (170, 80, 150), (220, 220, 220), (40, 40, 40)]


def entre(t: float, a: float, b: float) -> float:
    """0 antes de a, 1 depois de b, e o caminho no meio."""
    return min(1.0, max(0.0, (t - a) / (b - a)))


class Cena:
    nome, rotulo = "", ""

    def __init__(self, relogio: Callable[[], float] | None = None, inicio: datetime | None = None):
        zero = time.monotonic()
        self.relogio = relogio or (lambda: time.monotonic() - zero)
        self.inicio = inicio or datetime(2026, 12, 29, 8, 40, 0)
        self.cabecas: list[Caixa] = []

    def desenhar(self, img: np.ndarray, t: float) -> None: ...

    def pessoa(self, img: np.ndarray, x: int, pe: int, altura: int, roupa: int) -> None:
        cab = altura // 7
        topo = pe - altura
        cv2.rectangle(img, (x - altura // 9, pe - altura * 4 // 9), (x - 3, pe), (50, 50, 60), -1)
        cv2.rectangle(img, (x + 3, pe - altura * 4 // 9), (x + altura // 9, pe), (50, 50, 60), -1)
        cv2.rectangle(img, (x - altura // 6, topo + cab * 2), (x + altura // 6, pe - altura * 4 // 9), ROUPAS[roupa % len(ROUPAS)], -1)
        cv2.circle(img, (x, topo + cab), cab, PELE, -1)
        cv2.circle(img, (x - cab // 3, topo + cab - cab // 6), max(2, cab // 8), (30, 30, 30), -1)
        cv2.circle(img, (x + cab // 3, topo + cab - cab // 6), max(2, cab // 8), (30, 30, 30), -1)
        cv2.ellipse(img, (x, topo + cab + cab // 3), (cab // 3, cab // 6), 0, 0, 180, (40, 40, 90), 2)
        self.cabecas.append((x - cab, topo, x + cab, topo + 2 * cab))

    def quadro(self) -> np.ndarray:
        t = self.relogio()
        img = np.zeros((A, L, 3), np.uint8)
        self.cabecas = []
        self.desenhar(img, t % VOLTA)
        ruido = np.random.default_rng(int(t * 10)).normal(0, 3, (A // 4, L // 4, 1))
        img = np.clip(img.astype(np.int16) + cv2.resize(ruido, (L, A))[..., None].astype(np.int16), 0, 255).astype(np.uint8)
        quando = (self.inicio + timedelta(seconds=t)).strftime("%d/%m/%Y %H:%M:%S")
        for texto, x in ((quando, 16), (self.rotulo, L - 16 - 17 * len(self.rotulo))):
            cv2.putText(img, texto, (x, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 5, cv2.LINE_AA)
            cv2.putText(img, texto, (x, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2, cv2.LINE_AA)
        return img

    def rostos(self, _img: np.ndarray) -> list[Caixa]:
        return list(self.cabecas)


class Balcao(Cena):
    """Atendente no balcão. Uma cliente chega, deixa um pacote e vai embora sem ele."""
    nome, rotulo = "Balcão", "CAM 01 BALCAO"

    def desenhar(self, img, t):
        img[:] = (205, 210, 215)
        for linha in range(3):  # prateleiras com carretéis de linha
            y = 110 + linha * 95
            cv2.rectangle(img, (60, y + 60), (1220, y + 72), (90, 110, 140), -1)
            for i in range(26):
                cv2.rectangle(img, (80 + i * 44, y + 6), (80 + i * 44 + 30, y + 60), CORES[(i * 3 + linha * 2) % len(CORES)], -1)
                cv2.rectangle(img, (76 + i * 44, y), (114 + i * 44, y + 8), (190, 190, 180), -1)
        self.pessoa(img, 930, 560, 300, 1)  # atendente, atrás do balcão
        cv2.rectangle(img, (0, 470), (L, A), (70, 100, 140), -1)
        cv2.rectangle(img, (0, 470), (L, 492), (95, 130, 175), -1)
        cv2.rectangle(img, (1040, 380), (1180, 470), (60, 60, 60), -1)  # caixa registradora
        cv2.rectangle(img, (1056, 392), (1164, 430), (190, 230, 200), -1)
        if 50 <= t < 112:  # o pacote que fica
            cv2.rectangle(img, (470, 410), (590, 470), (110, 150, 190), -1)
            cv2.line(img, (530, 410), (530, 470), (80, 110, 150), 4)
        if 15 <= t < 92:  # cliente
            x = int(-80 + 500 * entre(t, 15, 30) - 520 * entre(t, 76, 92))
            self.pessoa(img, x, 700, 430, 2)


class Estoque(Cena):
    """Estoque parado. Uma caixa cai da prateleira e, mais tarde, alguém passa."""
    nome, rotulo = "Estoque", "CAM 02 ESTOQUE"

    def desenhar(self, img, t):
        img[:] = (150, 150, 145)
        cv2.rectangle(img, (0, 560), (L, A), (110, 112, 115), -1)
        caiu = t >= 40
        for e in range(2):
            x0 = 90 + e * 620
            for y in (140, 280, 420, 555):
                cv2.rectangle(img, (x0, y), (x0 + 480, y + 12), (60, 70, 80), -1)
            for i, (col, lin) in enumerate((c, l) for l in range(3) for c in range(4)):
                if e == 0 and (col, lin) == (2, 0) and caiu:
                    continue
                x, y = x0 + 16 + col * 116, 140 + lin * 140 - 96
                cv2.rectangle(img, (x, y), (x + 100, y + 96), (95 + 12 * (i % 3), 140 + 8 * (i % 2), 185), -1)
                cv2.rectangle(img, (x + 28, y + 30), (x + 72, y + 54), (235, 235, 235), -1)
        if caiu:  # a caixa no chão, torta
            pts = cv2.boxPoints(((390, 640), (100, 96), 24)).astype(np.int32)
            cv2.fillPoly(img, [pts], (107, 148, 185))
            cv2.fillPoly(img, [cv2.boxPoints(((390, 640), (44, 24), 24)).astype(np.int32)], (235, 235, 235))
        if 70 <= t < 96:
            self.pessoa(img, int(1380 - 1500 * entre(t, 70, 96)), 705, 400, 3)


class Portaria(Cena):
    """Porta da rua. Ela abre, uma pessoa entra, e depois uma moto para do lado de fora."""
    nome, rotulo = "Portaria", "CAM 03 PORTARIA"

    def desenhar(self, img, t):
        img[:] = (175, 185, 190)
        cv2.rectangle(img, (0, 600), (L, A), (120, 125, 130), -1)
        aberta = 25 <= t < 62
        cv2.rectangle(img, (440, 110), (840, 600), (40, 45, 50), -1)
        if aberta:
            cv2.rectangle(img, (460, 130), (820, 600), (235, 225, 200), -1)  # a rua
            cv2.rectangle(img, (460, 470), (820, 600), (150, 150, 150), -1)
            cv2.rectangle(img, (820, 130), (880, 600), (60, 80, 110), -1)  # a folha da porta, de lado
            if 30 <= t < 50:
                self.pessoa(img, int(640 - 420 * entre(t, 36, 50)), int(590 + 100 * entre(t, 30, 44)), int(300 + 110 * entre(t, 30, 44)), 0)
        else:
            cv2.rectangle(img, (460, 130), (820, 600), (60, 80, 110), -1)
            cv2.rectangle(img, (490, 170), (790, 330), (150, 190, 205), -1)  # o vidro
            cv2.circle(img, (790, 380), 12, (200, 200, 200), -1)
            if t >= 80:  # a moto, vista pelo vidro
                cv2.circle(img, (560, 305), 22, (30, 30, 30), 6)
                cv2.circle(img, (690, 305), 22, (30, 30, 30), 6)
                cv2.line(img, (560, 305), (620, 262), (40, 40, 160), 9)
                cv2.line(img, (620, 262), (690, 305), (40, 40, 160), 9)
                cv2.line(img, (610, 250), (660, 250), (30, 30, 30), 9)
        cv2.rectangle(img, (940, 230), (1010, 330), (230, 230, 230), -1)  # interfone


def cameras(relogio: Callable[[], float] | None = None) -> list[Camera]:
    """As três câmeras de mentira. A Portaria é reservada e o visor do caixa do Balcão é uma zona tapada."""
    b, e, p = Balcao(relogio), Estoque(relogio), Portaria(relogio)
    return [Camera(b.nome, "demo:balcao", "loja, de frente para o balcão", zonas=[(0.82, 0.54, 0.915, 0.60)], cena=b),
            Camera(e.nome, "demo:estoque", "fundos, corredor das prateleiras", cena=e),
            Camera(p.nome, "demo:portaria", "entrada da rua", reservada=True, cena=p)]
