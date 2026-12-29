"""Baixa e limpa a obra de Machado de Assis (domínio público) para o treino.

Fonte: corpus "machado" do NLTK, montado a partir de machado.mec.gov.br.
Ficam de fora a pasta de traduções, porque ali a voz é de outros autores, os textos de FORA
e todo parágrafo com alguma palavra da TRAVA.
"""
import io
import re
import sys
import urllib.request
import zipfile
from pathlib import Path

URL = "https://raw.githubusercontent.com/nltk/nltk_data/gh-pages/packages/corpora/machado.zip"
PASTA = Path(__file__).parent / "dados"
# começos de palavra que o modelo não lê e não escreve: assuntos que eu quis deixar de fora e os termos
# racistas da época. A página usa esta mesma lista na hora de escrever
TRAVA = ("brux feitiç feitic diab endiab demôn demoni satan satã lúcif lucif belzeb capeta infern cartoman sortíl sortil "
         "crioul mulat mucam negrinh").split()

# contos que ficaram fora do treino: (título, onde começa o próximo)
FORA = {
    "macn003.txt": [("NA ARCA", "D. BENEDITA")],
    "macn004.txt": [("A IGREJA DO DIABO", "O LAPSO"), ("A SEGUNDA VIDA", "NOITE DE ALMIRANTE")],
    "macn005.txt": [("A CARTOMANTE", "ENTRE SANTOS"), ("ADÃO E EVA", "O ENFERMEIRO")],
    "macr21.txt": [("O SERMÃO DO DIABO", "CANÇÃO DE PIRATAS")],
}
GENEROS = ["romance", "contos", "cronica", "teatro", "critica", "miscelanea", "poesia"]

# sinais tipográficos raros viram o equivalente comum; o que sobrar fora da lista é descartado
TROCAS = {"“": '"', "”": '"', "«": '"', "»": '"', "‘": "'", "’": "'", "´": "'", "`": "'",
          "—": "--", "–": "--", "\x96": "--", "\x97": "--", "\x93": '"', "\x94": '"',
          "\x91": "'", "\x92": "'", "\x85": "...", "…": "...", "\xa0": " ", "\t": " ", "\r": ""}
LETRAS = "abcdefghijklmnopqrstuvwxyzáàâãäéèêëíìîïóòôõöúùûüçñ"
PERMITIDOS = set(LETRAS + LETRAS.upper() + "0123456789 \n.,;:!?-'\"()ºª")


def limpar(texto: str, verso: bool = False) -> str:
    for de, para in TROCAS.items():
        texto = texto.replace(de, para)
    linhas = [re.sub(r" +", " ", l).strip() for l in texto.split("\n")]
    # cabeçalho de edição, notas e linhas só de número ou traço saem
    ruim = re.compile(r"(edi[cç][aã]o de refer|publica(do|da) originalmente|obra completa|nova aguilar|jackson|literatura brasileira"
                      r"|textos liter[aá]rios|www\.|http|minist[eé]rio|^\W*\d*\W*$|^[ivxlc]+\.?$)", re.I)
    linhas = ["" if ruim.search(l) else l for l in linhas]
    if verso:
        texto = "\n".join(linhas)
    else:
        # o arquivo quebra a linha no meio da frase; o parágrafo termina na linha em branco
        texto = "\n".join(" ".join(p.split("\n")) for p in re.split(r"\n{2,}", "\n".join(linhas)))
    texto = "".join(c for c in texto if c in PERMITIDOS)
    texto = re.sub(r"-{3,}", "--", texto)
    texto = re.sub(r" +", " ", texto)
    return re.sub(r"\s*\n\s*", "\n", texto).strip()


def escolher(texto: str, arquivo: str) -> str:
    """Tira os textos de FORA e os parágrafos com palavra da TRAVA."""
    for titulo, proximo in FORA.get(arquivo, []):
        ini, fim = ("\n" + texto).rindex(f"\n{titulo}\n"), texto.rindex(f"\n{proximo}\n")  # o título também aparece no índice
        assert 0 < ini < fim, titulo
        texto = texto[:ini] + texto[fim + 1:]
    travado = lambda p: any(w.startswith(t) for w in re.findall(r"\w+", p.lower()) for t in TRAVA)
    return "\n".join(p for p in texto.split("\n") if not travado(p))


def carregar():
    """Devolve (treino, validação). Um em cada vinte arquivos vai inteiro para a validação."""
    if not PASTA.exists():
        dados = urllib.request.urlopen(URL).read()
        zipfile.ZipFile(io.BytesIO(dados)).extractall(PASTA)
    arquivos = []
    for genero in GENEROS:
        arquivos += sorted((PASTA / "machado" / genero).glob("*.txt"))
    treino, valida = [], []
    for i, arq in enumerate(arquivos):
        texto = limpar(arq.read_text(encoding="latin-1"), verso=arq.parent.name == "poesia")
        (valida if i % 20 == 13 else treino).append(escolher(texto, arq.name))
    return "\n".join(treino), "\n".join(valida), len(arquivos)


if __name__ == "__main__":
    t, v, n = carregar()
    print(f"{n} arquivos | treino {len(t):,} letras | validação {len(v):,} letras", file=sys.stderr)
    print(t[200_000:200_800])
