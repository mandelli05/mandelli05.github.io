/* Matheus Mandelli portfolio · quick answers in English (used by /en)
   Same rules as js/dados.js: "chaves" are the words that lead to each answer (no accents; a trailing *
   matches the start of a word; a key with a space matches the whole expression). First in the list wins ties. */
(function () {
  'use strict';

  var MM = window.MM = window.MM || {};

  var ouvintes = {};
  MM.on = function (nome, fn) { (ouvintes[nome] = ouvintes[nome] || []).push(fn); };
  MM.emit = function (nome, dado) {
    (ouvintes[nome] || []).forEach(function (fn) { try { fn(dado); } catch (e) { console.error(e); } });
  };

  MM.respostas = [
    { secao: 'projetos', chaves: ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening'],
      texto: 'Hi! Go ahead. You can ask what runs in production, what my stack is or what happens when the AI gets it wrong.' },
    { secao: 'contato', chaves: ['cost', 'costs', 'price', 'prices', 'pricing', 'rate', 'rates', 'charge', 'budget', 'how much'],
      texto: 'It depends on what needs to be done. Message me on WhatsApp, tell me the case and I will give you a price.' },
    { secao: 'agente', chaves: ['wrong', 'mistake', 'mistakes', 'error', 'errors', 'fail', 'fails', 'failure', 'hallucinat*', 'trust', 'safe', 'safety', 'risk', 'risks', 'limit', 'limits', 'guardrail', 'guardrails', 'gets it wrong'],
      texto: 'It stops and calls someone. Each agent has a written limit and checks the data before acting. When it gets something wrong, the fix becomes a rule and I test it again. There is a working example on this page.' },
    { secao: 'pratica', chaves: ['test', 'tests', 'testing', 'evaluate', 'evaluation', 'eval', 'evals', 'quality', 'prompt', 'prompts'],
      texto: 'Every prompt goes through real cases before it joins the routine. There is a sample on this page: two prompts, six tests in code and a score for each answer.' },
    { secao: 'projetos', chaves: ['mcp', 'model context protocol', 'gmail', 'integrat*'],
      texto: 'MCP is an open standard to connect AI to other systems. I use it, for example, so the routine that checks order due dates can send the alert through the store Gmail.' },
    { secao: 'sobre', chaves: ['eurorevolution', 'euro revolution', 'revolution'],
      texto: 'It is the company where I work as an AI Engineer, remotely. I automate applications with AI and build projects, websites and automations for companies in other states.' },
    { secao: 'orquestra', chaves: ['orchestra', 'orchestration', 'orchestrate', 'conductor', 'robots', 'twelve', 'multi-agent', 'multiagent'],
      texto: 'It is a 3D scene with the twelve agents I look after. Each thread is the work of one of them. When something does not match, the thread ties a knot, only that agent stops and a person decides. The code is open on GitHub.' },
    { secao: 'machadinho', chaves: ['machadinho', 'machado', 'from scratch', 'train', 'trained', 'training', 'neural network', 'neurons', 'transformer', 'machine learning', 'deep learning'],
      texto: 'Machadinho is a small language model trained from scratch on the books of Machado de Assis. It has 2 million parameters, fits in 2 MB and runs in the browser. The code is open on GitHub.' },
    { secao: 'escritorio', chaves: ['office', 'room', '3d'],
      texto: 'It is a 3D room with the store agents at work. Each person is a task: pick one and follow its steps.' },
    { secao: 'projetos', chaves: ['production', 'runs', 'running', 'project', 'projects', 'portfolio', 'built', 'agent', 'agents', 'example', 'examples'],
      texto: 'Agents that publish listings on five marketplaces, reply to customers on three channels, take care of invoices across two ERPs and watch delivery dates. You can see all twelve together in the Orchestra of Agents, in the projects section.' },
    { secao: 'ferramentas', chaves: ['code', 'coding', 'program', 'programming', 'programmer', 'developer', 'python', 'fastapi', 'api', 'apis', 'backend', 'back-end', 'javascript', 'docker', 'git', 'github', 'sql', 'language', 'languages', 'do you code'],
      texto: 'I code in Python and JavaScript. On the back end I use FastAPI, SQLAlchemy and Pydantic, with Docker. There is open source code on my GitHub: github.com/mandelli05.' },
    { secao: 'ferramentas', chaves: ['n8n', 'make', 'zapier', 'power automate', 'automat*', 'playwright', 'rpa', 'workflow', 'workflows'],
      texto: 'I use n8n, Make, Zapier and Power Automate, and Playwright when I need to drive the browser from code. I have also run n8n on my own server.' },
    { secao: 'ferramentas', chaves: ['stack', 'tool', 'tools', 'technology', 'technologies', 'ai', 'llm', 'llms', 'model', 'models', 'chatgpt', 'gpt', 'claude', 'codex', 'openai', 'anthropic', 'your stack'],
      texto: 'Claude, Claude Code, ChatGPT and Codex on the AI side. Python with FastAPI on the back end, MCP to integrate, n8n and Playwright to automate and Docker to package it.' },
    { secao: 'sobre', chaves: ['english', 'portuguese', 'speak'],
      texto: 'I am a native Portuguese speaker. My English is basic to intermediate.' },
    { secao: 'como', chaves: ['start', 'begin', 'how does it work', 'process', 'method', 'steps', 'how long', 'how do we start'],
      texto: 'With a conversation. You show me the task that keeps repeating, I follow how it is done today and tell you whether an agent is worth it.' },
    { secao: 'ferramentas', chaves: ['marketplace', 'marketplaces', 'mercado livre', 'shopee', 'tiktok', 'amazon', 'magalu'],
      texto: 'My agents work on Mercado Livre, Shopee, Amazon, Magalu and TikTok Shop.' },
    { secao: 'ferramentas', chaves: ['store', 'ecommerce', 'e-commerce', 'platform', 'platforms', 'tray', 'nuvemshop', 'shopify', 'vtex', 'erp', 'erps', 'tiny', 'totvs', 'consinco'],
      texto: 'For ERPs, Tiny and TOTVS Consinco. For online stores, Tray, Nuvemshop, Shopify and VTEX.' },
    { secao: 'ferramentas', chaves: ['excel', 'spreadsheet', 'spreadsheets', 'data', 'analytics', 'report', 'reports', 'dashboard', 'dashboards', 'numbers', 'ads', 'traffic', 'campaign', 'campaigns', 'google ads'],
      texto: 'I use Google Analytics, Google Sheets and Excel, and build dashboards when a spreadsheet is not enough. I also run Google Ads campaigns.' },
    { secao: 'sobre', chaves: ['degree', 'college', 'university', 'study', 'studies', 'education', 'certific*'],
      texto: 'I study Systems Analysis and Development at FAESA and keep studying AI.' },
    { secao: 'contato', chaves: ['live', 'city', 'where', 'remote', 'on-site', 'onsite', 'relocate', 'country'],
      texto: 'I am in Espírito Santo, Brazil, and already work remotely at EuroRevolution. If it is on-site, message me and we work it out.' },
    { secao: 'contato', chaves: ['contact', 'talk', 'whatsapp', 'email', 'e-mail', 'phone', 'number', 'linkedin', 'hire'],
      texto: 'WhatsApp is the fastest: +55 27 99717-9437. If you prefer email, it is matheusmandelli05@gmail.com.' },
    { secao: 'servicos', chaves: ['service', 'services', 'what do you do', 'help', 'offer'],
      texto: 'I build AI agents that do repetitive work with the team, with limits, checks and people approving. I also write the code side, with Python and APIs.' },
    { secao: 'sobre', chaves: ['who', 'story', 'about', 'role', 'job', 'company', 'central', 'career', 'experience', 'background'],
      texto: 'I started as a shipping assistant at Central de Aviamentos. Today I lead the store e-commerce, build the agents that work with the team and am an AI Engineer at EuroRevolution.' }
  ];

  MM.semResposta = 'I do not have that one ready here. Message me on WhatsApp, +55 27 99717-9437, and I will answer you.';
})();
