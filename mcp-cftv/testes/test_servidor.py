"""O servidor visto por um cliente MCP de verdade, nas duas gerações do protocolo."""
import base64
import json
from datetime import datetime, time

import cv2
import numpy as np
import pytest
from mcp import Client
from mcp_types import ElicitResult

from mcp_cftv import Camera, Diario, criar

pytestmark = pytest.mark.anyio


@pytest.fixture(params=["legacy", "2026-07-28"])
def modo(request):
    return {"mode": request.param}


def pessoa(acao="accept", marcou=True):
    """Quem responde a pergunta. `vistas` guarda o que ela leu."""
    vistas = []

    async def responde(_, p):
        vistas.append(p.message)
        return ElicitResult(action=acao, content={"autorizo": marcou} if acao == "accept" else None)
    responde.vistas = vistas
    return responde


async def pedir(servidor, nome, dados=None, responde=None, **modo):
    async with Client(servidor, elicitation_callback=responde, **modo) as c:
        return await c.call_tool(nome, dados or {})


def imagem(r) -> np.ndarray:
    bloco = next(b for b in r.content if b.type == "image")
    assert bloco.mime_type == "image/jpeg"
    return cv2.imdecode(np.frombuffer(base64.b64decode(bloco.data), np.uint8), cv2.IMREAD_COLOR)


def conta(r) -> dict:
    return json.loads(next(b for b in r.content if b.type == "text").text)


def erro(r) -> str:
    assert r.is_error
    return r.content[0].text


def foto(tmp_path, nome="cena.png") -> Camera:
    """Uma câmera que não é de mentira: lê um arquivo, como leria um gravador."""
    img = np.full((720, 1280, 3), 120, np.uint8)
    cv2.circle(img, (640, 300), 60, (150, 180, 225), -1)
    cv2.circle(img, (620, 290), 8, (20, 20, 20), -1)
    cv2.circle(img, (660, 290), 8, (20, 20, 20), -1)
    cv2.imwrite(str(tmp_path / nome), img)
    return Camera("Arquivo", str(tmp_path / nome))


# ---------------------------------------------------------------- olhar

async def test_lista_sem_endereco_e_sem_imagem(cams, modo):
    r = await pedir(criar(cams), "listar_cameras", **modo)
    texto = json.dumps(r.structured_content, ensure_ascii=False)
    assert [c["nome"] for c in r.structured_content["result"]] == ["Balcão", "Estoque", "Portaria"]
    assert r.structured_content["result"][2]["reservada"] is True
    assert "demo:" not in texto and all(b.type != "image" for b in r.content)


async def test_olhar_devolve_a_imagem_protegida(cams, relogio, modo):
    relogio.t = 35  # atendente e cliente na cena
    diario = Diario()
    r = await pedir(criar(cams, diario=diario), "olhar", {"camera": "balcão", "motivo": "ver se tem cliente esperando"}, **modo)
    img, c = imagem(r), conta(r)
    assert img.shape[1] == 960 and c["rostos_borrados"] == 2 and c["zonas_tapadas"] == 1
    h, w = img.shape[:2]
    assert img[int(.55 * h):int(.59 * h), int(.83 * w):int(.905 * w)].mean() < 12  # o visor do caixa saiu preto
    assert [(o.fim, o.camera, o.motivo) for o in diario.linhas] == [("mostrada", "Balcão", "ver se tem cliente esperando")]
    assert len(diario.linhas[0].impressao) == 16


async def test_o_rosto_some_de_verdade(cams, relogio, modo):
    relogio.t = 5
    cru = cams[0].cena.quadro()
    x1, y1, x2, y2 = cams[0].cena.cabecas[0]
    olho = (y1 + (y2 - y1) * 5 // 12, (x1 + x2) // 2 - (x2 - x1) // 6)  # onde o desenho pôs o olho esquerdo
    r = await pedir(criar(cams, largura=1280), "olhar", {"camera": "Balcão", "motivo": "teste do borrão"}, **modo)
    assert cru[olho].max() < 60  # o olho estava lá, escuro
    assert imagem(r)[olho].min() > 100  # e virou cor de pele, misturado no bloco
    miolo = lambda img: cv2.Laplacian(cv2.cvtColor(img[y1 + 8:y2 - 8, x1 + 8:x2 - 8], cv2.COLOR_BGR2GRAY), cv2.CV_64F).var()
    assert miolo(imagem(r)) < miolo(cru) / 3  # o detalhe de dentro da cabeça sumiu


async def test_sem_detector_nenhuma_imagem_sai(tmp_path, modo):
    diario = Diario()
    r = await pedir(criar([foto(tmp_path)], diario=diario), "olhar", {"camera": "Arquivo", "motivo": "olhar sem detector"}, **modo)
    assert "Barrada" in erro(r) and "mcp-cftv preparar" in erro(r)
    assert all(b.type != "image" for b in r.content) and diario.linhas[0].fim == "barrada"


async def test_com_detector_o_que_ele_acha_vira_quadriculado(tmp_path, modo):
    detector = lambda img: [(580, 240, 700, 360)]
    r = await pedir(criar([foto(tmp_path)], detector=detector, largura=1280), "olhar", {"camera": "Arquivo", "motivo": "teste do detector"}, **modo)
    assert conta(r)["rostos_borrados"] == 1 and imagem(r)[250:350, 590:690].min() > 90


async def test_privacidade_nenhuma_e_escolha_escrita_do_dono(tmp_path, modo):
    r = await pedir(criar([foto(tmp_path)], nivel="nenhuma", largura=1280), "olhar", {"camera": "Arquivo", "motivo": "dono desligou o borrão"}, **modo)
    assert conta(r)["privacidade"] == "nenhuma" and imagem(r)[250:350, 590:690].min() < 60


# ---------------------------------------------------------------- as travas

async def test_camera_reservada_so_com_o_sim_da_pessoa(cams, relogio, modo):
    relogio.t = 35
    diario, pedido = Diario(), {"camera": "Portaria", "motivo": "o interfone tocou"}
    s = criar(cams, diario=diario)
    assert "não sabe pedir" in erro(await pedir(s, "olhar", pedido, **modo))
    assert "Recusada" in erro(await pedir(s, "olhar", pedido, pessoa("decline"), **modo))
    assert "Recusada" in erro(await pedir(s, "olhar", pedido, pessoa(marcou=False), **modo))
    sim = pessoa()
    r = await pedir(s, "olhar", pedido, sim, **modo)
    assert imagem(r).shape[1] == 960 and conta(r)["rostos_borrados"] == 1
    assert "Portaria" in sim.vistas[0] and "o interfone tocou" in sim.vistas[0]
    assert [o.fim for o in diario.linhas] == ["barrada", "recusada", "recusada", "mostrada"]


async def test_fora_do_horario_nem_pergunta(cams, modo):
    cams[2].horario = (time(8), time(18, 30))
    sim, hora = pessoa(), [datetime(2026, 12, 29, 21, 0)]
    s = criar(cams, agora=lambda: hora[0])
    assert "só pode ser olhada das 08:00 às 18:30" in erro(await pedir(s, "olhar", {"camera": "Portaria", "motivo": "ver a rua de noite"}, sim, **modo))
    assert sim.vistas == []
    hora[0] = datetime(2026, 12, 29, 10, 0)
    assert not (await pedir(s, "olhar", {"camera": "Portaria", "motivo": "ver a rua de dia"}, sim, **modo)).is_error


async def test_limite_de_olhadas_por_hora(cams, modo):
    s, pedido = criar(cams, por_hora=2), {"camera": "Estoque", "motivo": "conferir o estoque"}
    assert not (await pedir(s, "olhar", pedido, **modo)).is_error
    assert not (await pedir(s, "olhar", pedido, **modo)).is_error
    assert "já foram 2 olhadas na última hora" in erro(await pedir(s, "olhar", pedido, **modo))


async def test_senha_da_camera_nao_aparece_em_lugar_nenhum(modo):
    diario = Diario()
    cams = [Camera("Gravador", "rtsp://admin:segredo123@127.0.0.1:9/cam/realmonitor?channel=1"), Camera("Foto", "http://admin:segredo123@127.0.0.1:9/snapshot.cgi")]
    s = criar(cams, nivel="nenhuma", diario=diario)
    tudo = json.dumps((await pedir(s, "listar_cameras", **modo)).structured_content)
    for c in cams:
        tudo += erro(await pedir(s, "olhar", {"camera": c.nome, "motivo": "câmera fora do ar"}, **modo))
    tudo += json.dumps((await pedir(s, "diario_de_olhadas", **modo)).structured_content, ensure_ascii=False)
    assert "não respondeu" in tudo and [o.fim for o in diario.linhas] == ["falhou", "falhou"]
    assert "segredo123" not in tudo and "admin" not in tudo and "127.0.0.1" not in json.dumps((await pedir(s, "listar_cameras", **modo)).structured_content)


# ---------------------------------------------------------------- o que mudou

async def test_comparar_acha_a_caixa_que_caiu(cams, relogio, modo):
    s = criar(cams)
    relogio.t = 5
    primeira = conta(await pedir(s, "comparar", {"camera": "Estoque", "motivo": "guardar a referência"}, **modo))
    assert "referência" in primeira["aviso"]
    relogio.t = 60  # a caixa já caiu
    r = await pedir(s, "comparar", {"camera": "Estoque", "motivo": "ouvi um barulho no estoque"}, **modo)
    c = conta(r)
    assert 0.5 < c["mudou_pct"] < 20 and imagem(r).shape[:2] == (1080, 960)
    dentro = lambda x, y: any(x1 <= x <= x2 and y1 <= y <= y2 for x1, y1, x2, y2 in c["onde_mudou"])
    assert dentro(0.30, 0.89), "a caixa no chão"
    assert dentro(0.30, 0.13), "o lugar vazio na prateleira"


async def test_cena_parada_nao_acusa_mudanca(cams, relogio, modo):
    s, pedido = criar(cams), {"camera": "Estoque", "motivo": "conferir se está tudo parado"}
    relogio.t = 5
    await pedir(s, "olhar", pedido, **modo)
    relogio.t = 20  # o chuvisco da imagem muda, a cena não
    c = conta(await pedir(s, "comparar", pedido, **modo))
    assert c["mudou_pct"] == 0 and c["onde_mudou"] == []


async def test_vigiar_mostra_ate_quatro_momentos(cams, relogio, modo):
    diario = Diario()
    s = criar(cams, diario=diario, passo=0)
    relogio.t = 14
    cena = cams[0].cena
    original = cena.quadro
    def anda():
        relogio.t += 3  # cada quadro, três segundos de cena: a cliente entrando
        return original()
    cena.quadro = anda
    r = await pedir(s, "vigiar", {"camera": "Balcão", "motivo": "ver quem está entrando", "segundos": 6}, **modo)
    c = conta(r)
    assert len(c["momentos_mostrados"]) == 4 and len(c["mudanca_por_segundo_pct"]) == 6 and max(c["mudanca_por_segundo_pct"]) > 1
    assert imagem(r).shape[:2] == (720, 1280) and len(diario.linhas) == 1


async def test_olhar_todas_deixa_a_reservada_de_fora(cams, modo):
    diario = Diario()
    r = await pedir(criar(cams, diario=diario), "olhar_todas", {"motivo": "ronda da manhã"}, **modo)
    c = conta(r)
    assert [x["camera"] for x in c["cameras"]] == ["Balcão", "Estoque"] and c["fora"][0]["camera"] == "Portaria"
    assert imagem(r).shape[:2] == (360, 1280) and [o.camera for o in diario.linhas] == ["Balcão", "Estoque"]


async def test_diario_fica_no_disco_sem_imagem(cams, tmp_path, modo):
    arquivo = tmp_path / "diario.jsonl"
    s = criar(cams, diario=Diario(arquivo))
    await pedir(s, "olhar", {"camera": "Estoque", "motivo": "primeira olhada"}, **modo)
    await pedir(s, "olhar", {"camera": "Portaria", "motivo": "segunda olhada"}, pessoa("decline"), **modo)
    linhas = [json.loads(x) for x in arquivo.read_text(encoding="utf-8").splitlines()]
    assert [x["fim"] for x in linhas] == ["mostrada", "recusada"] and "/9j/" not in arquivo.read_text()
    lido = (await pedir(criar(cams, diario=Diario(arquivo)), "diario_de_olhadas", **modo)).structured_content["result"]
    assert [x["motivo"] for x in lido] == ["segunda olhada", "primeira olhada"]
