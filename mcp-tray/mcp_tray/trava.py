"""As travas de uma mudança: o limite que a IA não passa e o diário que ela não apaga."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass
from datetime import datetime, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Literal

from pydantic import BaseModel

Campo = Literal["preço", "estoque", "situação"]


class Mudanca(BaseModel):
    """Uma linha do diário."""

    numero: int
    quando: datetime
    campo: Campo
    alvo: int
    nome: str
    antes: str
    depois: str
    motivo: str
    fim: Literal["feita", "recusada", "barrada", "não confirmada"]
    explica: str = ""


class Diario:
    def __init__(self, caminho: Path | None = None):
        self.caminho, self.linhas = caminho, []
        if caminho and caminho.exists():
            self.linhas = [Mudanca.model_validate_json(x) for x in caminho.read_text(encoding="utf-8").splitlines() if x.strip()]

    def anotar(self, **k) -> Mudanca:
        m = Mudanca(numero=len(self.linhas) + 1, quando=datetime.now().replace(microsecond=0), **k)
        self.linhas.append(m)
        if self.caminho:
            self.caminho.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            with open(self.caminho, "a", encoding="utf-8") as f:
                f.write(m.model_dump_json() + "\n")
        return m

    def feitas_na_hora(self) -> int:
        corte = datetime.now() - timedelta(hours=1)
        return sum(m.fim == "feita" and m.quando >= corte for m in self.linhas)


@dataclass(frozen=True)
class Limites:
    """O que a IA nem chega a perguntar. Quem muda estes números é o dono da loja, nas variáveis de ambiente."""

    queda: Decimal = Decimal("30")  # maior desconto de uma vez, em %
    subida: Decimal = Decimal("50")  # maior aumento de uma vez, em %
    estoque: int = 1000  # maior estoque que dá para lançar
    por_hora: int = 20

    @classmethod
    def do_ambiente(cls) -> "Limites":
        e = os.environ
        return cls(Decimal(e.get("TRAY_QUEDA_MAX", "30")), Decimal(e.get("TRAY_SUBIDA_MAX", "50")), int(e.get("TRAY_ESTOQUE_MAX", "1000")), int(e.get("TRAY_POR_HORA", "20")))

    def preco(self, antes: Decimal, depois: Decimal, custo: Decimal) -> str | None:
        if depois <= 0:
            return "o preço precisa ser maior que zero"
        if custo and depois < custo:
            return "ficaria abaixo do custo"
        if antes and (antes - depois) / antes * 100 > self.queda:
            return f"o desconto passa de {self.queda}% de uma vez"
        if antes and (depois - antes) / antes * 100 > self.subida:
            return f"o aumento passa de {self.subida}% de uma vez"
        return None

    def quantidade(self, depois: int) -> str | None:
        if depois < 0:
            return "estoque não pode ser negativo"
        return f"o limite de estoque é {self.estoque}" if depois > self.estoque else None

    def ritmo(self, diario: Diario) -> str | None:
        return f"já foram {self.por_hora} mudanças na última hora" if diario.feitas_na_hora() >= self.por_hora else None


def reais(v: Decimal | float | str) -> str:
    return "R$ " + f"{Decimal(str(v)):,.2f}".replace(",", "§").replace(".", ",").replace("§", ".")
