"""Liga o servidor.

    mcp-cftv             liga nas suas câmeras, pela entrada e saída padrão
    mcp-cftv --demo      liga em três câmeras de mentira, sem configurar nada
    mcp-cftv exemplo     cria um cameras.toml de modelo
    mcp-cftv preparar    baixa o detector de rosto, uma vez só
    mcp-cftv testar      tenta cada câmera e salva a foto exatamente como a IA receberia
"""
import argparse
import hashlib
import os
import sys
from pathlib import Path

import cv2

from .camera import ErroCamera, pegar
from .config import EXEMPLO, Ajustes, ErroConfig, carregar
from .privacidade import MODELO, ORIGEM, Rostos, SemDetector, jpeg, proteger
from .servidor import criar
from .trava import Diario

PASTA = Path(os.environ.get("MCP_CFTV_PASTA", Path.home() / ".mcp-cftv"))


def detector(a: Ajustes):
    return Rostos(PASTA / MODELO) if a.privacidade == "rosto" else None


def exemplo() -> None:
    alvo = PASTA / "cameras.toml"
    if alvo.exists():
        sys.exit(f"{alvo} já existe. Não mexi nele.")
    PASTA.mkdir(parents=True, exist_ok=True, mode=0o700)
    alvo.write_text(EXEMPLO, encoding="utf-8")
    if os.name == "posix":
        alvo.chmod(0o600)
    print(f"Criei {alvo}. Abra, troque os endereços pelos das suas câmeras e rode: mcp-cftv testar")


def preparar() -> None:
    import httpx2 as httpx

    alvo = PASTA / MODELO
    PASTA.mkdir(parents=True, exist_ok=True, mode=0o700)
    if not alvo.exists():
        print(f"Baixando o detector de rosto YuNet, do repositório oficial do OpenCV:\n{ORIGEM}")
        r = httpx.get(ORIGEM, follow_redirects=True, timeout=60)
        r.raise_for_status()
        alvo.write_bytes(r.content)
    Rostos(alvo)  # se o arquivo veio errado, o OpenCV reclama aqui
    print(f"Pronto: {alvo}\n{alvo.stat().st_size} bytes, sha256 {hashlib.sha256(alvo.read_bytes()).hexdigest()}\nAgora rode: mcp-cftv testar")


def testar() -> None:
    a = carregar(PASTA / "cameras.toml")
    det, saida = detector(a), PASTA / "teste"
    saida.mkdir(parents=True, exist_ok=True, mode=0o700)
    for c in a.cameras:
        try:
            img, p = proteger(pegar(c), c, a.privacidade, det, a.largura)
        except ErroCamera as e:
            print(f"FALHOU  {e}")
            continue
        foto = saida / f"{''.join(x if x.isalnum() else '_' for x in c.nome)}.jpg"
        foto.write_bytes(jpeg(img))
        print(f"OK      {c.nome}: {img.shape[1]}x{img.shape[0]}, {p.rostos} rosto(s) borrado(s), {p.zonas} zona(s) tapada(s) -> {foto}")
    print("\nAbra as fotos e confira: é exatamente isso que a IA recebe. Se aparecer um rosto sem borrão, marque uma zona ou não ligue essa câmera.")


def main() -> None:
    a = argparse.ArgumentParser(prog="mcp-cftv", description="Liga a sua IA nas suas câmeras de segurança, só para olhar.")
    a.add_argument("acao", nargs="?", choices=["exemplo", "preparar", "testar"])
    a.add_argument("--demo", action="store_true", help="usa três câmeras de mentira")
    a = a.parse_args()
    try:
        if a.acao:
            return {"exemplo": exemplo, "preparar": preparar, "testar": testar}[a.acao]()
        if a.demo:
            from .demo import cameras
            return criar(cameras()).run("stdio")
        aj = carregar(PASTA / "cameras.toml")
        criar(aj.cameras, nivel=aj.privacidade, detector=detector(aj), largura=aj.largura, por_hora=aj.por_hora, diario=Diario(PASTA / "diario.jsonl")).run("stdio")
    except (ErroConfig, SemDetector, cv2.error) as e:
        sys.exit(str(e))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
