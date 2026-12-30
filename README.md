# Portfólio de Matheus Mandelli

Site pessoal, no ar em [mandelli05.github.io](https://mandelli05.github.io/) e, em inglês, em [mandelli05.github.io/en](https://mandelli05.github.io/en/). HTML, CSS e JavaScript, sem framework e sem etapa de build.

## O que tem aqui

- **Escritório dos Agentes** (`js/escritorio.js`): sala em 3D desenhada em canvas 2D, sem biblioteca. Cada pessoa é um agente e repete os passos da tarefa dele. A cena é ilustrativa.
- **Agente ao vivo** (`js/simulador.js`): simulação do agente que cancela notas fiscais. A função `podeCancelar` faz cinco conferências e uma falha já barra o cancelamento. O código que aparece na página é lido da própria função, então o que se lê é o que roda. Os dados são inventados.
- **Testes de resposta** (`js/agente.js`): dois prompts para o mesmo produto e seis testes em código para cada resposta. Dá para editar o texto e ver os testes rodarem de novo.
- **Perguntas rápidas** (`js/dados.js` e `js/dados-en.js`): respostas escritas por mim, encontradas por palavra-chave. Não há modelo de IA rodando na página.
- **Machadinho** ([repositório](https://github.com/mandelli05/machadinho)): um modelo de linguagem de 2 MB, treinado do zero com Machado de Assis, que roda no navegador. O treino, os testes e as medidas estão lá.
- **Fundo em WebGL** (`js/aura.js`): luz, retrato e orbes desenhados na placa de vídeo, com versão em CSS para quem não tem WebGL.
- **Troca de língua** (`js/movimento.js`): o site abre sempre em português. O botão English do topo leva para a página em inglês sem tocar a abertura de novo, no mesmo trecho em que a pessoa estava. A página em inglês pede ao navegador para não ser traduzida: quem tem o Chrome ajustado para traduzir inglês veria tudo voltar para o português, por máquina.

## Rodar na sua máquina

```bash
git clone https://github.com/mandelli05/mandelli05.github.io.git
cd mandelli05.github.io
python -m http.server 8000
```

Depois é só abrir `http://localhost:8000`.
