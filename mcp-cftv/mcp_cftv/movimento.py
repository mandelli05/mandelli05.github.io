"""Conta de padaria para "mudou alguma coisa?": compara dois quadros, sem IA nenhuma."""
from __future__ import annotations

import unicodedata

import cv2
import numpy as np

from .camera import Caixa

AMARELO = (0, 220, 255)


def mudou(antes: np.ndarray, agora: np.ndarray, minimo: float = 0.0015) -> tuple[float, list[Caixa]]:
    """Quanto da imagem mudou, em %, e onde. As caixas vêm no tamanho de `agora`."""
    h, w = agora.shape[:2]
    lado = 480
    a, b = (cv2.GaussianBlur(cv2.cvtColor(cv2.resize(x, (lado, round(h * lado / w))), cv2.COLOR_BGR2GRAY), (9, 9), 0) for x in (antes, agora))
    dif = cv2.dilate(cv2.threshold(cv2.absdiff(a, b), 26, 255, cv2.THRESH_BINARY)[1], None, iterations=3)
    contornos, _ = cv2.findContours(dif, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    escala, caixas = w / lado, []
    for c in contornos:
        x, y, cw, ch = cv2.boundingRect(c)
        if cw * ch >= minimo * dif.size:
            caixas.append((int(x * escala), int(y * escala), int((x + cw) * escala), int((y + ch) * escala)))
    return round(float(np.count_nonzero(dif)) / dif.size * 100, 1), sorted(caixas, key=lambda k: -(k[2] - k[0]) * (k[3] - k[1]))[:8]


def marcar(img: np.ndarray, caixas: list[Caixa]) -> np.ndarray:
    img = img.copy()
    for x1, y1, x2, y2 in caixas:
        cv2.rectangle(img, (x1, y1), (x2, y2), AMARELO, 3)
    return img


def etiqueta(img: np.ndarray, texto: str) -> np.ndarray:
    """Escreve no canto de baixo, longe da data da câmera. A letra do OpenCV não tem acento, então o texto vai sem."""
    img = img.copy()
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().upper()
    (tw, th), _ = cv2.getTextSize(texto, cv2.FONT_HERSHEY_SIMPLEX, 0.8, 2)
    h = img.shape[0]
    cv2.rectangle(img, (0, h - th - 24), (tw + 24, h), (0, 0, 0), -1)
    cv2.putText(img, texto, (12, h - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2, cv2.LINE_AA)
    return img


def juntar(imgs: list[np.ndarray], colunas: int, lado: int = 640) -> np.ndarray:
    """Várias imagens numa só, em grade, para a IA gastar uma olhada em vez de várias."""
    alt = round(lado * 9 / 16)
    cel = [cv2.resize(i, (lado, alt), interpolation=cv2.INTER_AREA) for i in imgs]
    while len(cel) % colunas:
        cel.append(np.zeros((alt, lado, 3), np.uint8))
    return np.vstack([np.hstack(cel[i:i + colunas]) for i in range(0, len(cel), colunas)])
