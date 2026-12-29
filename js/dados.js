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
    { secao: 'projetos', chaves: ['oi', 'ola', 'opa', 'eae', 'bom dia', 'boa tarde', 'boa noite'],
      texto: 'Oi! Pode perguntar. Dá pra saber o que roda em produção, qual é a minha stack ou o que acontece quando a IA erra.' },
    { secao: 'contato', chaves: ['custa', 'preco', 'precos', 'valor', 'valores', 'orcamento', 'cobra', 'quanto custa', 'quanto fica'],
      texto: 'Depende do que precisa ser feito. Me chama no WhatsApp, conta o caso e eu te passo um valor.' },
    { secao: 'agente', chaves: ['erra', 'errar', 'erro', 'erros', 'errou', 'falha', 'falhar', 'alucina*', 'inventa', 'inventar', 'confiar', 'confianca', 'seguro', 'segura', 'seguranca', 'risco', 'riscos', 'limite', 'limites', 'guardrail', 'guardrails', 'ia erra'],
      texto: 'Ele para e chama alguém. Cada agente tem um limite escrito e confere os dados antes de agir. Quando erra, a correção vira regra e eu testo de novo. Tem um exemplo funcionando aqui na página.' },
    { secao: 'pratica', chaves: ['teste', 'testes', 'testar', 'testa', 'avaliar', 'avaliacao', 'avalia', 'eval', 'evals', 'qualidade', 'prompt', 'prompts'],
      texto: 'Todo prompt passa por caso real antes de entrar na rotina. Aqui na página tem uma amostra: dois prompts, seis testes em código e a nota de cada resposta.' },
    { secao: 'projetos', chaves: ['mcp', 'model context protocol', 'gmail', 'integra', 'integrar', 'integracao', 'integracoes'],
      texto: 'MCP é um padrão aberto pra ligar a IA em outros sistemas. Eu uso, por exemplo, pra rotina que confere o prazo dos pedidos mandar o alerta pelo Gmail da loja.' },
    { secao: 'sobre', chaves: ['eurorevolution', 'euro revolution', 'revolution'],
      texto: 'É a empresa onde eu sou engenheiro de IA, trabalhando de longe. Automatizo aplicações com IA e crio projetos, sites e automações para empresas de fora do estado.' },
    { secao: 'orquestra', chaves: ['orquestra', 'orquestracao', 'orquestrar', 'maestro', 'robos', 'doze', 'multiagente', 'multiagentes'],
      texto: 'É uma cena em 3D com os doze agentes que eu cuido. Cada fio é o trabalho de um deles. Quando algo não bate, o fio dá um nó, só aquele agente para e uma pessoa decide. O código está aberto no GitHub.' },
    { secao: 'machadinho', chaves: ['machadinho', 'machado', 'machado de assis', 'gpt do zero', 'treinar', 'treinou', 'treino', 'rede neural', 'neuronio', 'neuronios', 'transformer', 'machine learning', 'deep learning'],
      texto: 'O Machadinho é um modelo de linguagem pequeno, treinado do zero com os livros de Machado de Assis. Tem 2 milhões de parâmetros, cabe em 2 MB e roda no navegador. O código está aberto no GitHub.' },
    { secao: 'escritorio', chaves: ['escritorio', 'sala', '3d', 'bonecos'],
      texto: 'É uma sala em 3D com os agentes da loja trabalhando. Cada pessoa é uma tarefa: escolhe uma e acompanha os passos dela.' },
    { secao: 'projetos', chaves: ['producao', 'roda', 'rodando', 'rodam', 'projeto', 'projetos', 'portfolio', 'criou', 'agente', 'agentes', 'exemplo', 'exemplos', 'trabalhos', 'ja fez', 'em producao'],
      texto: 'Agentes que cadastram anúncio em cinco marketplaces, respondem cliente em três canais, cuidam de nota fiscal em dois ERPs e acompanham prazo de entrega. Dá pra ver os doze juntos na Orquestra de Agentes, na parte de projetos.' },
    { secao: 'ferramentas', chaves: ['programa', 'programar', 'programacao', 'programador', 'codigo', 'python', 'fastapi', 'api', 'apis', 'backend', 'back-end', 'javascript', 'docker', 'git', 'github', 'sql', 'linguagem', 'linguagens', 'voce programa'],
      texto: 'Programo em Python e JavaScript. No back-end uso FastAPI, SQLAlchemy e Pydantic, com Docker. Tem código aberto no meu GitHub: github.com/mandelli05.' },
    { secao: 'ferramentas', chaves: ['n8n', 'make', 'zapier', 'power automate', 'automat*', 'automac*', 'playwright', 'rpa', 'fluxo', 'fluxos'],
      texto: 'Uso n8n, Make, Zapier e Power Automate, e Playwright quando preciso controlar o navegador por código. O n8n eu também já administrei em servidor próprio.' },
    { secao: 'ferramentas', chaves: ['stack', 'ferramenta*', 'tecnologia', 'tecnologias', 'ia', 'ias', 'ai', 'llm', 'llms', 'modelo', 'modelos', 'inteligencia', 'chatgpt', 'gpt', 'claude', 'codex', 'openai', 'anthropic', 'sua stack'],
      texto: 'Claude, Claude Code, ChatGPT e Codex na parte de IA. Python com FastAPI no back-end, MCP pra integrar, n8n e Playwright pra automatizar e Docker pra empacotar.' },
    { secao: 'como', chaves: ['comeca', 'comecar', 'comecamos', 'funciona', 'como funciona', 'processo', 'metodo', 'etapas', 'passos', 'prazo', 'demora', 'a gente comeca'],
      texto: 'Com uma conversa. Você me mostra a tarefa que se repete, eu acompanho como ela é feita hoje e te digo se vale colocar um agente.' },
    { secao: 'como', chaves: ['preciso', 'entender', 'dificil', 'preciso entender', 'preciso saber', 'nao entendo', 'nao sei'],
      texto: 'Não precisa. Essa parte fica comigo. O que eu preciso de você é entender como o trabalho é feito hoje. Depois eu mostro pra equipe como usar.' },
    { secao: 'ferramentas', chaves: ['marketplace', 'marketplaces', 'mercado livre', 'shopee', 'tiktok', 'amazon', 'magalu'],
      texto: 'Meus agentes trabalham no Mercado Livre, Shopee, Amazon, Magalu e TikTok Shop.' },
    { secao: 'ferramentas', chaves: ['site', 'loja virtual', 'plataforma', 'plataformas', 'tray', 'nuvemshop', 'shopify', 'vtex', 'erp', 'erps', 'tiny', 'totvs', 'consinco'],
      texto: 'De ERP, Tiny e TOTVS Consinco. De loja virtual, Tray, Nuvemshop, Shopify e VTEX.' },
    { secao: 'ferramentas', chaves: ['excel', 'planilha', 'planilhas', 'dados', 'analytics', 'relatorio', 'relatorios', 'painel', 'dashboard', 'numeros', 'ads', 'trafego', 'campanha', 'campanhas', 'google ads'],
      texto: 'Uso Google Analytics, Google Sheets e Excel, e monto painéis quando a planilha não dá conta. Também cuido de campanha no Google Ads.' },
    { secao: 'sobre', chaves: ['curso', 'cursos', 'faculdade', 'formacao', 'estud*', 'certific*'],
      texto: 'Faço Análise e Desenvolvimento de Sistemas na FAESA e estou sempre estudando IA.' },
    { secao: 'contato', chaves: ['mora', 'cidade', 'onde', 'remoto', 'presencial', 'onde voce mora'],
      texto: 'Sou do Espírito Santo e já trabalho de longe, na EuroRevolution. Se for presencial, me chama que a gente combina.' },
    { secao: 'contato', chaves: ['contato', 'falar', 'whatsapp', 'zap', 'email', 'e-mail', 'telefone', 'numero', 'linkedin', 'contratar', 'atende'],
      texto: 'O mais rápido é o WhatsApp: (27) 99717-9437. Se preferir e-mail, é matheusmandelli05@gmail.com.' },
    { secao: 'servicos', chaves: ['servico', 'servicos', 'voce faz', 'ajuda', 'ajudar', 'oferece'],
      texto: 'Crio agentes de IA que fazem trabalho repetido junto com a equipe, com limite, conferência e gente aprovando. Também desenvolvo a parte de código, com Python e APIs.' },
    { secao: 'sobre', chaves: ['quem', 'historia', 'sobre', 'cargo', 'trabalha', 'empresa', 'central', 'carreira', 'experiencia', 'comecou', 'trajetoria'],
      texto: 'Comecei como auxiliar de expedição na Central de Aviamentos. Hoje lidero o e-commerce da loja, crio os agentes que trabalham com a equipe e sou engenheiro de IA na EuroRevolution.' }
  ];

  MM.semResposta = 'Essa eu não deixei pronta aqui. Me manda no WhatsApp, (27) 99717-9437, que eu te respondo.';
})();
