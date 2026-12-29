"""As travas de uma olhada: o que o dono proibiu nem vira pergunta, e tudo fica escrito num diário que a IA não apaga."""
from __future__ import annotations

from datetime import datetime, timedelta
from pathlib import Path
from typing import Callable, Literal

from pydantic import BaseModel

Fim = Literal["mostrada", "barrada", "recusada", "falhou"]


class Olhada(BaseModel):
    """Uma linha do diário. A imagem não é guardada: fica só a impressão digital dela."""

    numero: int
    quando: datetime
    ferramenta: str
    camera: str
    motivo: str
    fim: Fim
    explica: str = ""
    rostos_borrados: int = 0
    zonas_tapadas: int = 0
    impressao: str = ""


class Diario:
    def __init__(self, caminho: Path | None = None, agora: Callable[[], datetime] = datetime.now):
        self.caminho, self.agora, self.linhas = caminho, agora, []
        if caminho and caminho.exists():
            self.linhas = [Olhada.model_validate_json(x) for x in caminho.read_text(encoding="utf-8").splitlines() if x.strip()]

    def anotar(self, **k) -> Olhada:
        o = Olhada(numero=len(self.linhas) + 1, quando=self.agora().replace(microsecond=0), **k)
        self.linhas.append(o)
        if self.caminho:
            self.caminho.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            with open(self.caminho, "a", encoding="utf-8") as f:
                f.write(o.model_dump_json() + "\n")
        return o

    def mostradas_na_hora(self) -> int:
        corte = self.agora() - timedelta(hours=1)
        return sum(o.fim == "mostrada" and o.quando >= corte for o in self.linhas)
