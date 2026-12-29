"""O que sai da máquina. Tudo aqui acontece antes de a imagem chegar na IA.

1. as zonas que o dono marcou ficam pretas;
2. cada rosto achado vira um quadriculado que não dá para desfazer;
3. a imagem encolhe.

Se o nível pede rosto borrado e não há detector, nenhuma imagem sai. Detector de rosto erra,
principalmente com rosto pequeno, de lado ou no escuro: ele é uma camada, não uma garantia.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Literal

import cv2
import numpy as np

from .camera import Caixa, Camera

Nivel = Literal["rosto", "nenhuma"]
Detector = Callable[[np.ndarray], list[Caixa]]
MODELO = "face_detection_yunet_2023mar.onnx"
ORIGEM = "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/" + MODELO


class SemDetector(Exception):
    """O nível pede rosto borrado e não há detector. Sem ele, nenhuma imagem sai."""


@dataclass
class Protecao:
    rostos: int = 0
    zonas: int = 0
    nivel: str = "rosto"
    detector: str = ""


class Rostos:
    """O detector YuNet, que roda no OpenCV. O arquivo do modelo é baixado uma vez, com `mcp-cftv preparar`."""

    nome = "YuNet"

    def __init__(self, modelo: Path, certeza: float = 0.5):
        if not modelo.exists():
            raise SemDetector(f"falta o detector de rosto em {modelo}. Rode: mcp-cftv preparar")
        self.det = cv2.FaceDetectorYN.create(str(modelo), "", (320, 320), certeza, 0.3, 5000)

    def __call__(self, img: np.ndarray) -> list[Caixa]:
        h, w = img.shape[:2]
        self.det.setInputSize((w, h))
        _, achados = self.det.detect(img)
        return [] if achados is None else [(int(x), int(y), int(x + bw), int(y + bh)) for x, y, bw, bh, *_ in achados]


def quadricular(img: np.ndarray, caixa: Caixa, folga: float = 0.3) -> None:
    """Troca a região por poucos blocos de cor média. O detalhe some de verdade, não fica escondido."""
    h, w = img.shape[:2]
    x1, y1, x2, y2 = caixa
    fx, fy = int((x2 - x1) * folga), int((y2 - y1) * folga)
    x1, y1, x2, y2 = max(0, x1 - fx), max(0, y1 - fy), min(w, x2 + fx), min(h, y2 + fy)
    if x2 - x1 < 2 or y2 - y1 < 2:
        return
    pouco = cv2.resize(img[y1:y2, x1:x2], (4, 4), interpolation=cv2.INTER_AREA)
    img[y1:y2, x1:x2] = cv2.resize(pouco, (x2 - x1, y2 - y1), interpolation=cv2.INTER_NEAREST)


def proteger(img: np.ndarray, c: Camera, nivel: Nivel, detector: Detector | None, largura: int = 960) -> tuple[np.ndarray, Protecao]:
    """Devolve a imagem que pode sair e a conta do que foi tapado. A original não é guardada em lugar nenhum."""
    if nivel == "rosto" and detector is None and c.cena is None:
        raise SemDetector("o nível de privacidade pede rosto borrado e o detector não está instalado. Rode: mcp-cftv preparar")
    img = img.copy()
    h, w = img.shape[:2]
    p = Protecao(nivel=nivel)
    for x1, y1, x2, y2 in c.zonas:
        cv2.rectangle(img, (int(x1 * w), int(y1 * h)), (int(x2 * w), int(y2 * h)), (0, 0, 0), -1)
        p.zonas += 1
    if nivel == "rosto":
        acha = c.cena.rostos if c.cena is not None else detector  # na câmera de mentira, quem diz onde está o rosto é a própria cena
        p.detector = "cena de mentira" if c.cena is not None else getattr(detector, "nome", "próprio")
        for caixa in acha(img):
            quadricular(img, caixa)
            p.rostos += 1
    if w > largura:
        img = cv2.resize(img, (largura, round(h * largura / w)), interpolation=cv2.INTER_AREA)
    return img, p


def jpeg(img: np.ndarray, qualidade: int = 80) -> bytes:
    ok, dados = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, qualidade])
    if not ok:
        raise ValueError("não consegui montar o JPEG")
    return dados.tobytes()
