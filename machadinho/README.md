# Machadinho

[![Um olho gravado em tinta preta. A íris é feita de pontos, e fios vermelhos saem da pupila até as palavras de um texto](img/capa.png)](https://mandelli05.github.io/machadinho/)

**[Abrir a página](https://mandelli05.github.io/machadinho/)** · roda no celular e no computador, sem instalar nada

Um GPT pequeno, escrito e treinado do zero, que aprendeu a escrever lendo Machado de Assis. São 2 milhões de parâmetros em 2 MB. Ele roda inteiro no navegador, sem servidor e sem API, e mostra por dentro como escolhe cada palavra.

> **In English.** A tiny GPT, written and trained from scratch on the public-domain works of the Brazilian novelist Machado de Assis. 2M parameters, 2 MB, running entirely in the browser with no libraries. The page shows its 3,072 neurons firing, where the attention goes and the options behind every word.

## Como ler a página

| Na página | No modelo |
| --- | --- |
| Ponto da íris | Um dos 3.072 neurônios (4 camadas de 768). O tamanho é a ativação. Vermelho, acabou de disparar |
| Fio vermelho | A atenção: as palavras que ele olha pra escolher a próxima |
| Barras | A chance de cada pedaço, antes do sorteio |
| Risco embaixo da palavra | A surpresa. Quanto mais grosso, menos provável era |
| Olho fechado | A memória de 128 pedaços encheu, e ele está relendo os últimos 64 |
| Ousadia | A temperatura do sorteio |

Dá pra tocar em qualquer palavra, ver o que mais ele pensou em escrever e trocar. A história muda dali pra frente.

## Resultado

Medido em 12 textos de Machado que ficaram fora do treino.

| Modelo | Perda por pedaço | Chance média no pedaço certo |
| --- | --- | --- |
| Chute | 6,93 | 0,1% |
| Trigramas, com os mesmos textos | 3,53 | 2,9% |
| **Machadinho** | **3,15** | **4,3%** |

- **Compressão:** de 8 MB para 2 MB (int8), e a perda foi de 3,1549 para 3,1553.
- **Cópia:** em 128 textos gerados, o maior trecho igual ao de Machado tem 4 palavras num texto típico. O recorde foi 6.
- **Palavras:** 97% das que ele escreve existem nos livros do treino. Num texto de Machado que ele nunca viu, são 99%.
- **Trava de palavras:** algumas palavras ele não leu e não escreve. A lista vale no treino e na hora de escrever. O teste gera 60 textos com a ousadia no máximo e não deixa passar nenhuma.
- **Navegador igual ao treino:** o teste compara as 1.024 notas do JavaScript com as do Python e aceita no máximo 0,00002 de diferença.

A mesma frase, ao longo do treino:

| Momento | Continuação de “Capitu olhou para mim e” |
| --- | --- |
| Antes de treinar | Qu algunseste então nos menela Que7 cergarsãogas rapaz ve6cess eÃviumaraçãolica mãeÕBcu acab conte cria ele logo priixo |
| 5 min | em bolida, talvez no mesmo que não é a profunaldade de hora. Aunciada. Nenhumadoula, |
| 10 min | por pesa. Valentou-se-se e ficou sem interesses, com o que não conheceu; a mostração |
| 19 min | vivamente para mim, e ficaram as palavras. — Mas a estranhem, disse-me o padre: — É a que eu não |
| 28 min | batendo-me tudo. Oliveira não pôde falar algum benévolo; mas o sangue fez-me o que lhe |
| 33 min | sorriu. Os oito dias depois, que lhe chegou no alto; e, com a mão e perguntou-lhe: — Não, |

## Como funciona

| Arquivo | Papel |
| --- | --- |
| `treino/corpus.py` | Baixa e limpa os textos, que são de domínio público |
| `treino/bpe.py` | Tokenizador BPE: 1.024 pedaços aprendidos nos próprios textos |
| `treino/modelo.py` | O GPT, só com contas de matriz: 4 camadas, 6 cabeças de atenção, largura 192 |
| `treino/treinar.py` | O treino, com AdamW escrito à mão. 33 minutos numa CPU de 2 núcleos |
| `treino/medir.py` | As medidas desta página: trigramas, cópia, hábito de cada cabeça e amostras |
| `treino/exportar.py` | Leva os pesos para int8, com uma escala por linha |
| `js/gpt.js` | O modelo no navegador: tokenizador, atenção com cache, sorteio e a trava de palavras, sem biblioteca |
| `js/olho.js` | O olho: a gravura e os 3.072 neurônios, em canvas |
| `js/pagina.js` | A escrita, os fios, as opções e a troca de palavra |
| `testes/testes.mjs` | Confere o JavaScript contra o Python e a trava de palavras |

### Abrir no seu computador

```bash
git clone https://github.com/mandelli05/mandelli05.github.io.git
cd mandelli05.github.io/machadinho
python -m http.server 8000
```

### Treinar de novo

```bash
pip install -r treino/requirements.txt
python treino/treinar.py    # baixa os textos na primeira vez
python treino/medir.py
python treino/exportar.py
node testes/testes.mjs
```

## Limites

- Ele escreve frases que soam como Machado, mas perde o assunto rápido: só enxerga os últimos 128 pedaços, umas 60 palavras.
- Não responde pergunta nem sabe de nada além dos textos.
- O vocabulário é o do século XIX. A lista do que ele não escreve está em `TRAVA`, no `treino/corpus.py`, e dá pra mudar.

## Créditos

Textos do corpus [Machado, do NLTK](https://www.nltk.org/nltk_data/), montado a partir de machado.mec.gov.br. Caminho aprendido com [nanoGPT](https://github.com/karpathy/nanoGPT), de Andrej Karpathy, e [LLMs-from-scratch](https://github.com/rasbt/LLMs-from-scratch), de Sebastian Raschka. Fontes Abril Fatface, Old Standard TT e Libre Franklin (SIL Open Font License).

O olho é o de Capitu, de Dom Casmurro, com os seus "olhos de ressaca". As ondas em volta são o mar.

Feito por **Matheus Mandelli**, engenheiro de IA, com o Claude · [LinkedIn](https://www.linkedin.com/in/matheusmandelli) · [Portfólio](https://mandelli05.github.io)
