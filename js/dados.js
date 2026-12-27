/* Portfólio Matheus Mandelli · respostas das perguntas rápidas
   Para mudar uma resposta, edite o texto entre aspas. "chaves" são as palavras que levam a ela
   (sem acento; com * no fim vale o começo da palavra; com espaço vale a expressão inteira).
   No empate ganha quem vem primeiro na lista. */
(function () {
  'use strict';

  var MM = window.MM = window.MM || {};

  var ouvintes = {};
  MM.on = function (nome, fn) { (ouvintes[nome] = ouvintes[nome] || []).push(fn); };
  MM.emit = function (nome, dado) {
    (ouvintes[nome] || []).forEach(function (fn) { try { fn(dado); } catch (e) { console.error(e); } });
  };

  MM.respostas = [
    { secao: 'contato', chaves: ['custa', 'preco', 'precos', 'valor', 'valores', 'orcamento', 'cobra', 'quanto custa', 'quanto fica'],
      texto: 'Depende do que a sua loja precisa. Me chama no WhatsApp, conta o que está acontecendo e eu te passo um valor.' },
    { secao: 'como', chaves: ['comeca', 'comecar', 'comecamos', 'funciona', 'como funciona', 'processo', 'etapas', 'passos', 'prazo', 'demora', 'a gente comeca'],
      texto: 'Com uma conversa. Você me conta como a loja funciona e o que está dando trabalho. Aí eu olho de perto e te digo por onde começaria.' },
    { secao: 'como', chaves: ['preciso', 'entender', 'dificil', 'preciso entender', 'preciso saber', 'nao entendo', 'nao sei'],
      texto: 'Não precisa. Essa parte fica comigo. O que eu preciso de você é entender como a loja funciona hoje. Depois eu mostro pra equipe como usar.' },
    { secao: 'projetos', chaves: ['projeto', 'projetos', 'portfolio', 'criou', 'automat*', 'automac*', 'agente', 'agentes', 'exemplo', 'exemplos', 'trabalhos', 'ja fez'],
      texto: 'Já criei agente que cadastra anúncio, gerador de imagens de produto, atendimento com IA, painel de margem e mensagem pra carrinho abandonado. Estão todos na parte de projetos.' },
    { secao: 'servicos', chaves: ['ads', 'anuncio', 'anuncios', 'campanha', 'campanhas', 'trafego', 'google ads', 'midia', 'roas'],
      texto: 'Trabalho com Google Ads, Mercado Ads e Shopee Ads. Cuido do orçamento e acompanho de perto se a campanha está se pagando.' },
    { secao: 'ferramentas', chaves: ['marketplace', 'marketplaces', 'mercado livre', 'shopee', 'tiktok', 'amazon', 'magalu'],
      texto: 'Mercado Livre, Shopee, Amazon, Magalu e TikTok Shop.' },
    { secao: 'ferramentas', chaves: ['site', 'loja virtual', 'plataforma', 'plataformas', 'tray', 'nuvemshop', 'shopify', 'vtex', 'erp', 'tiny'],
      texto: 'Pra site, trabalho com Tray, Nuvemshop, Shopify e VTEX. Na gestão, uso o Tiny ERP.' },
    { secao: 'ferramentas', chaves: ['ia', 'ias', 'ai', 'inteligencia', 'chatgpt', 'gpt', 'claude', 'codex', 'prompt', 'prompts'],
      texto: 'Uso Claude, Claude Code, ChatGPT e Codex. Escolho conforme o trabalho.' },
    { secao: 'ferramentas', chaves: ['excel', 'planilha', 'planilhas', 'dados', 'analytics', 'relatorio', 'relatorios', 'painel', 'numeros', 'ferramenta*'],
      texto: 'Pros números eu uso Google Analytics, Excel e Google Sheets, e monto painéis quando a planilha não dá conta.' },
    { secao: 'sobre', chaves: ['curso', 'cursos', 'faculdade', 'formacao', 'estud*', 'certific*'],
      texto: 'Faço Análise e Desenvolvimento de Sistemas na FAESA e estou sempre estudando IA e e-commerce.' },
    { secao: 'contato', chaves: ['mora', 'cidade', 'onde', 'remoto', 'presencial', 'onde voce mora'],
      texto: 'Sou do Espírito Santo. Sobre atender de longe ou pessoalmente, me chama que a gente combina.' },
    { secao: 'contato', chaves: ['contato', 'falar', 'whatsapp', 'zap', 'email', 'e-mail', 'telefone', 'numero', 'linkedin', 'contratar', 'atende'],
      texto: 'O mais rápido é o WhatsApp: (27) 99717-9437. Se preferir e-mail, é matheusmandelli05@gmail.com.' },
    { secao: 'servicos', chaves: ['servico', 'servicos', 'voce faz', 'ajuda', 'ajudar', 'oferece'],
      texto: 'Cuido de loja em marketplace, anúncios, tráfego pago e site, e uso IA pra automatizar o que é repetitivo. Também monto painéis pra você acompanhar os números.' },
    { secao: 'sobre', chaves: ['quem', 'historia', 'sobre', 'cargo', 'trabalha', 'empresa', 'central', 'carreira', 'experiencia', 'comecou', 'trajetoria'],
      texto: 'Comecei como auxiliar de expedição na Central de Aviamentos e hoje sou analista de e-commerce e lidero a operação da loja.' }
  ];

  MM.semResposta = 'Essa eu não deixei pronta aqui. Me manda no WhatsApp, (27) 99717-9437, que eu te respondo.';
})();
