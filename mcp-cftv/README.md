# mcp-cftv

Liga o Claude nas câmeras de segurança. Você pergunta "tem alguém na portaria?" e ele olha a câmera e responde. Só olha: não mexe em câmera, gravador nem gravação.

![À esquerda, a câmera do balcão com uma cliente e o atendente, os dois com o rosto quadriculado e o visor do caixa tapado. À direita, a portaria com a porta aberta e uma pessoa entrando.](img/olhar.jpg)

As imagens acima vêm das câmeras de mentira que acompanham o projeto. São desenhos, ninguém foi filmado.

## Como o Claude foi ligado na câmera

O Claude não enxerga a rede onde as câmeras estão. Quem enxerga é este programa, que roda no computador do lado das câmeras e fala com o Claude pelo [MCP](https://modelcontextprotocol.io). O caminho de uma olhada:

1. Você pergunta no Claude.
2. O Claude chama a ferramenta `olhar`, com o nome da câmera e o motivo.
3. O programa confere o limite: horário daquela câmera e olhadas por hora.
4. Se a câmera é reservada, o programa pergunta a você. A IA não responde no seu lugar.
5. Ele pede um quadro ao gravador, por RTSP, ou uma foto, por HTTP.
6. Antes de sair do computador, a imagem perde as zonas que você marcou, tem os rostos quadriculados e encolhe.
7. A imagem protegida vai para o Claude, e a olhada entra no diário, com o motivo.
8. O Claude conta o que viu.

A senha das câmeras fica num arquivo do seu computador. Ela não passa pela conversa nem aparece em mensagem de erro.

## Testar em um minuto, sem câmera

```
pip install "git+https://github.com/mandelli05/mandelli05.github.io#subdirectory=mcp-cftv"
claude mcp add cftv -- mcp-cftv --demo
```

No aplicativo do Claude, o mesmo servidor entra no arquivo de configuração:

```json
{ "mcpServers": { "cftv": { "command": "mcp-cftv", "args": ["--demo"] } } }
```

As três câmeras de mentira seguem um roteiro de dois minutos. Experimente:

- "Faz uma ronda nas câmeras."
- "Guarda como o estoque está agora." E, um minuto depois: "Mudou alguma coisa no estoque?"
- "Quem está na portaria?" (essa câmera é reservada, então ele pede a sua autorização)

![O estoque antes, em cima, e agora, embaixo. Em amarelo, o lugar vazio na prateleira e a caixa caída no chão.](img/comparar.jpg)

## Ligar nas suas câmeras

```
mcp-cftv exemplo      # cria ~/.mcp-cftv/cameras.toml, com modelos de endereço
mcp-cftv preparar     # baixa o detector de rosto, uma vez
mcp-cftv testar       # tenta cada câmera e salva a foto como a IA receberia
claude mcp add cftv -- mcp-cftv
```

Abra as fotos que o `testar` salva em `~/.mcp-cftv/teste`. É exatamente aquilo que a IA recebe. Se aparecer um rosto sem borrão, marque uma zona ou não ligue aquela câmera.

Endereços que costumam funcionar:

| Equipamento | Endereço |
|---|---|
| Gravador Intelbras ou Dahua | `rtsp://usuario:senha@IP:554/cam/realmonitor?channel=1&subtype=1` |
| Gravador Hikvision | `rtsp://usuario:senha@IP:554/Streaming/Channels/102` |
| Câmera Wi-Fi Tapo | `rtsp://usuario:senha@IP:554/stream2` (crie a conta da câmera no aplicativo) |
| Foto por HTTP | `http://usuario:senha@IP/cgi-bin/snapshot.cgi?channel=1` |
| Webcam | `0` |

Câmera que só funciona pelo aplicativo do fabricante, sem RTSP, não tem como ligar.

Cada câmera aceita três travas no `cameras.toml`:

```toml
[[camera]]
nome = "Caixa"
endereco = "rtsp://usuario:senha@192.168.1.64:554/Streaming/Channels/202"
reservada = true                      # só mostra com o seu sim, a cada vez
zonas = [[0.60, 0.10, 0.95, 0.40]]    # este pedaço nunca sai do computador
horario = "08:00-18:30"               # fora disso a IA não olha
```

## As ferramentas

| Ferramenta | O que faz |
|---|---|
| `listar_cameras` | Nome, local e se é reservada. Sem imagem e sem endereço. |
| `olhar` | Como a câmera está agora. |
| `olhar_todas` | Todas as câmeras comuns numa imagem só. |
| `comparar` | A última imagem vista e a de agora, uma embaixo da outra, com o que mudou marcado. |
| `vigiar` | Acompanha de 3 a 30 segundos e mostra até quatro momentos. |
| `diario_de_olhadas` | O que foi olhado, quando, por quê, e o que foi barrado. |

A conta de "o que mudou" é feita aqui, comparando os dois quadros, sem IA. O Claude recebe as duas imagens e as áreas marcadas, e diz o que são.

## O que foi testado e o que falta

São 38 testes, com um cliente MCP de verdade, nas duas gerações do protocolo.

Testado:
- as seis ferramentas, nas câmeras de mentira;
- câmera reservada: sem o sim, recusada ou sem marcar, nada aparece;
- horário, limite por hora e diário em disco, que não guarda imagem;
- senha da câmera fora de erro, lista e diário;
- sem detector de rosto, nenhuma imagem de câmera real sai;
- arquivo de vídeo como câmera e foto por HTTP com senha.

Falta:
- **rodar num gravador de verdade**. O RTSP usa o OpenCV, que é o caminho comum, mas ainda não foi ligado em equipamento nenhum;
- **medir o detector de rosto**. Ele é o YuNet, do OpenCV. O quadriculado foi testado com caixas postas à mão. O detector em si ainda não rodou em rosto de verdade. Nas câmeras de mentira, quem diz onde está a cabeça é a própria cena;
- senha HTTP do tipo digest, que os gravadores usam: o código existe e não foi testado;
- o `vigiar` abre a câmera de novo a cada quadro. Num gravador de verdade isso pode ficar lento.

Detector de rosto erra com rosto pequeno, de lado ou no escuro. Ele é uma camada. As outras são a zona tapada, a imagem pequena e a câmera reservada.

## Antes de ligar na câmera de um cliente

- Quem decide é o dono das câmeras. Peça por escrito.
- Quando a IA olha, a imagem protegida vai para o provedor da IA, como qualquer anexo de conversa. O dono precisa saber disso.
- Câmera filma cliente e funcionário. Avise quem é filmado e siga a LGPD.
- O programa foi feito para contar o que acontece na cena, não para dizer quem é a pessoa. Ele não tem reconhecimento facial e não deve ganhar.
- Não use em lugar onde ninguém pode ser filmado, como banheiro e vestiário.

## Licença

MIT. O detector de rosto YuNet é de Shiqi Yu e colaboradores, também MIT, e é baixado do repositório `opencv_zoo` pelo comando `mcp-cftv preparar`.

Projeto independente, sem ligação com fabricante de câmera. Feito por **Matheus Mandelli**, engenheiro de IA · [LinkedIn](https://www.linkedin.com/in/matheusmandelli) · [Portfólio](https://mandelli05.github.io)
