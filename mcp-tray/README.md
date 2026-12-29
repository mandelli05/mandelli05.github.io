# mcp-tray

[![Uma requisição de mudança de preço numa mesa verde, com o carimbo Autorizado](img/capa.png)](https://mandelli05.github.io/mcp-tray/)

**[Abrir a demonstração](https://mandelli05.github.io/mcp-tray/)** · dá pra carimbar pelo celular

Servidor MCP que liga a IA numa loja da [Tray](https://www.tray.com.br/). Ela consulta produtos, pedidos e vendas à vontade. Pra mudar preço, estoque ou situação de pedido, precisa do sim de uma pessoa.

> **In English.** An MCP server for Tray, a Brazilian e-commerce platform. Reads are free and stripped of personal data. Writes go through three gates: hard limits set by the store owner, human approval via MCP elicitation, and a read-back check. 47 tests run it with a real MCP client on both protocol generations. Comes with a fake store, so you can try it without an account.

## Experimentar

```bash
pip install "git+https://github.com/mandelli05/mandelli05.github.io#subdirectory=mcp-tray"
claude mcp add tray -- mcp-tray --demo
```

Funciona em qualquer cliente MCP. O comando é `mcp-tray --demo`, pela entrada e saída padrão. Depois é só pedir: *"quais pedidos estão parados?"* ou *"baixa o barbante cru pra 17,90"*.

## Ferramentas

| Ferramenta | O que faz |
| --- | --- |
| `buscar_produtos` | Procura por nome ou referência, com preço e estoque |
| `estoque_baixo` | O que está à venda e está acabando |
| `buscar_pedidos` · `ver_pedido` | Pedidos por situação e período, e um pedido inteiro |
| `pedidos_parados` | Pedidos pagos que ainda não saíram |
| `resumo_de_vendas` | Vendas do período, por canal e por situação |
| `diario_de_mudancas` | O que foi feito, recusado ou barrado, com o motivo |
| `mudar_preco` · `mudar_estoque` · `mudar_situacao` | Só com autorização |

Com `mcp-tray --so-leitura`, as três últimas nem existem pra IA.

## As três portas de uma mudança

1. **O limite.** Preço abaixo do custo, desconto de mais de 30%, aumento de mais de 50%, estoque negativo ou acima de 1.000, mais de 20 mudanças por hora: para ali, sem nem perguntar. Os números são do dono da loja, nas variáveis `TRAY_QUEDA_MAX`, `TRAY_SUBIDA_MAX`, `TRAY_ESTOQUE_MAX` e `TRAY_POR_HORA`.
2. **A pessoa.** O servidor manda a pergunta pelo [elicitation](https://modelcontextprotocol.io/specification/latest/client/elicitation) do MCP, com o valor de antes, o de depois e o motivo. O sim não é um campo da ferramenta, então a IA não tem como mandar junto. Se o cliente não sabe perguntar, nada muda.
3. **A conferência.** O servidor lê de novo antes de gravar. Se o valor mudou enquanto a pessoa decidia, ele não grava por cima. Depois de gravar, lê outra vez e só então diz que fez.

## Outros cuidados

- **Dado pessoal não sai.** CPF, e-mail, telefone e rua ficam no servidor. A IA recebe o primeiro nome, a inicial do último e a cidade.
- **Chave não passa pela conversa.** `mcp-tray entrar` pede as chaves no terminal. O token fica num arquivo que só você lê e não aparece em mensagem de erro.
- **Leitura repete, mudança não.** Se a Tray tropeça numa leitura, ele tenta de novo. Numa mudança, nunca: ela pode já ter valido.
- **Limite de chamadas.** A Tray aceita 180 por minuto. Ele para em 170 e espera a vez.
- **Texto da loja é dado.** Uma ordem escrita na observação de um pedido não abre nenhuma porta: o limite e a pergunta estão no código.

## Ligar na sua loja

Você precisa de um aplicativo no programa de parceiros da Tray, que dá o `consumer_key`, o `consumer_secret` e o `code`.

```bash
mcp-tray entrar                  # uma vez só, no terminal
claude mcp add tray -- mcp-tray
```

## Como está feito

| Arquivo | Papel |
| --- | --- |
| `mcp_tray/servidor.py` | As ferramentas e as três portas |
| `mcp_tray/trava.py` | Os limites e o diário |
| `mcp_tray/tray.py` | A conversa com a API: token, ritmo, repetição e páginas |
| `mcp_tray/loja_demo.py` | A loja de mentira, com os caminhos e nomes da documentação |
| `testes/` | 47 testes, com cliente MCP de verdade, nas gerações 2025-11-25 e 2026-07-28 do protocolo |
| `index.html`, `pagina/` | A demonstração. As respostas vêm de `pagina/gravar.py`, que roda o servidor |

```bash
pip install -e ".[testes]"
pytest
```

## Limites

- Ainda não rodou numa loja real. Os testes usam a loja de mentira, feita a partir da [documentação da API](https://developers.tray.com.br/).
- Quem mostra a pergunta é o programa que você usa. O servidor confia que ele leva a pergunta até uma pessoa.
- Produto com variação muda o preço e o estoque do produto principal, não de cada variação.

Projeto independente, sem ligação com a Tray. Feito por **Matheus Mandelli**, engenheiro de IA, com o Claude · [LinkedIn](https://www.linkedin.com/in/matheusmandelli) · [Portfólio](https://mandelli05.github.io)
