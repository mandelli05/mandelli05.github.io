"""As fontes de imagem e o arquivo de configuração, sem servidor no meio."""
import base64
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import cv2
import numpy as np
import pytest

from mcp_cftv.camera import Camera, ErroCamera, pegar, sem_senha
from mcp_cftv.config import EXEMPLO, ErroConfig, carregar
from mcp_cftv.movimento import mudou
from mcp_cftv.privacidade import SemDetector, proteger, quadricular


def test_sem_senha():
    assert sem_senha("rtsp://admin:abc@10.0.0.2:554/x e http://u:p@h/y") == "rtsp://***@10.0.0.2:554/x e http://***@h/y"


def test_arquivo_de_video_funciona_como_camera(tmp_path):
    caminho = str(tmp_path / "v.avi")
    v = cv2.VideoWriter(caminho, cv2.VideoWriter_fourcc(*"MJPG"), 10, (320, 240))
    for i in range(20):
        v.write(np.full((240, 320, 3), i * 10, np.uint8))
    v.release()
    assert pegar(Camera("Vídeo", caminho)).shape == (240, 320, 3)


def test_camera_que_nao_existe_avisa_sem_endereco(tmp_path):
    with pytest.raises(ErroCamera) as e:
        pegar(Camera("Sumida", str(tmp_path / "nada.mp4")))
    assert "Sumida" in str(e.value)


@pytest.fixture
def camera_http():
    """Uma câmera de foto por HTTP que só responde com usuário e senha certos."""
    ok, jpg = cv2.imencode(".jpg", np.full((90, 160, 3), 200, np.uint8))

    class H(BaseHTTPRequestHandler):
        def do_GET(self):
            certo = "Basic " + base64.b64encode(b"admin:s3nha").decode()
            if self.headers.get("Authorization") != certo:
                self.send_response(401); self.send_header("WWW-Authenticate", 'Basic realm="cam"'); self.end_headers()
                return
            self.send_response(200); self.send_header("Content-Type", "image/jpeg"); self.end_headers()
            self.wfile.write(jpg.tobytes())

        def log_message(self, *a): ...

    s = HTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    yield s.server_address[1]
    s.shutdown()


def test_foto_por_http_com_senha(camera_http):
    assert pegar(Camera("Foto", f"http://admin:s3nha@127.0.0.1:{camera_http}/snapshot.jpg")).shape == (90, 160, 3)
    with pytest.raises(ErroCamera) as e:
        pegar(Camera("Foto", f"http://admin:errada@127.0.0.1:{camera_http}/snapshot.jpg"))
    assert "recusados" in str(e.value) and "errada" not in str(e.value)


def test_quadricular_apaga_o_detalhe():
    img = np.random.default_rng(1).integers(0, 255, (200, 200, 3), dtype=np.uint8)
    quadricular(img, (50, 50, 150, 150), folga=0)
    assert len(np.unique(img[50:150, 50:150].reshape(-1, 3), axis=0)) <= 16


def test_proteger_falha_fechado():
    with pytest.raises(SemDetector):
        proteger(np.zeros((90, 160, 3), np.uint8), Camera("Real", "rtsp://x"), "rosto", None)


def test_mudou_ignora_chuvisco_e_pega_objeto():
    rng = np.random.default_rng(2)
    a = np.clip(120 + rng.normal(0, 4, (360, 640, 3)), 0, 255).astype(np.uint8)
    b = np.clip(120 + rng.normal(0, 4, (360, 640, 3)), 0, 255).astype(np.uint8)
    assert mudou(a, b) == (0.0, [])
    cv2.rectangle(b, (300, 100), (380, 200), (20, 20, 220), -1)
    pct, caixas = mudou(a, b)
    assert pct > 1 and caixas[0][0] <= 300 and caixas[0][2] >= 380


def test_config(tmp_path):
    arquivo = tmp_path / "cameras.toml"
    arquivo.write_text(EXEMPLO, encoding="utf-8")
    with pytest.raises(ErroConfig, match="troque USUARIO e SENHA"):
        carregar(arquivo)
    arquivo.write_text(EXEMPLO.replace("USUARIO:SENHA", "admin:abc"), encoding="utf-8")
    a = carregar(arquivo)
    assert [c.nome for c in a.cameras] == ["Portaria", "Caixa", "Garagem"] and a.privacidade == "rosto"
    caixa = a.cameras[1]
    assert caixa.reservada and caixa.zonas == [(0.60, 0.10, 0.95, 0.40)] and f"{caixa.horario[1]:%H:%M}" == "18:30"
    assert oct(arquivo.stat().st_mode)[-3:] == "600"
    with pytest.raises(ErroConfig, match="Não achei"):
        carregar(tmp_path / "outro.toml")
