/* Portfólio Matheus Mandelli · dados
   Tudo o que o agente sabe vem daqui. Só entram fatos do currículo.
   Para atualizar o site, edite este arquivo e os textos do index.html. */
(function () {
  'use strict';

  var MM = window.MM = window.MM || {};

  var ouvintes = {};
  MM.on = function (nome, fn) { (ouvintes[nome] = ouvintes[nome] || []).push(fn); };
  MM.emit = function (nome, dado) {
    (ouvintes[nome] || []).forEach(function (fn) { try { fn(dado); } catch (e) { console.error(e); } });
  };

  MM.dados = {
    nome: 'Matheus Mandelli',
    posicionamento: 'Especialista em IA aplicada a e-commerce e marketplaces',
    cargo: 'Analista de E-commerce Pleno e Líder da Operação',
    empresa: 'Central de Aviamentos',
    local: 'Espírito Santo, Brasil',
    resumo: 'Atua em operações multicanal, gestão de marketplaces, mídia paga e liderança de equipes. Organiza e otimiza operações digitais, acompanha indicadores e desenvolve automações com IA para aumentar a eficiência e reduzir custos operacionais.',
    contato: {
      whatsapp: '(27) 99717-9437',
      whatsappUrl: 'https://wa.me/5527997179437',
      email: 'matheusmandelli05@gmail.com',
      linkedin: 'linkedin.com/in/matheusmandelli',
      github: 'github.com/mandelli05'
    },
    experiencia: [
      { periodo: '01/2025 até hoje', cargo: 'Analista de E-commerce Pleno e Líder da Operação', onde: 'Central de Aviamentos',
        feitos: 'Lidera a operação de e-commerce, a equipe e as prioridades. Gerencia o orçamento de mídia paga. Acompanha conversão, ticket médio e ROAS. Automatizou rotinas de e-commerce e marketplaces com IA e usou essas automações para otimizar campanhas no Google Ads.' },
      { periodo: '08/2024 a 01/2025', cargo: 'Assistente de E-commerce', onde: 'Central de Aviamentos',
        feitos: 'Cuidou das rotinas de produtos, anúncios e pedidos.' },
      { periodo: '04/2024 a 08/2024', cargo: 'Auxiliar de Expedição de E-commerce', onde: 'Central de Aviamentos',
        feitos: 'Preparou e expediu pedidos e acompanhou o fluxo logístico.' },
      { periodo: '02/2024 a 06/2025', cargo: 'Consultoria e Projetos Digitais', onde: 'Autônomo', feitos: 'Atuação como autônomo, em paralelo.' }
    ],
    competencias: {
      'Inteligência artificial': ['ChatGPT', 'Codex', 'Claude', 'Claude Code', 'Engenharia de prompts'],
      'Marketplaces': ['Mercado Livre', 'Shopee', 'TikTok Shop', 'Amazon', 'Magalu'],
      'Plataformas e ERP': ['VTEX', 'Shopify', 'Tray', 'Nuvemshop', 'Tiny ERP'],
      'Mídia paga': ['Google Ads', 'Mercado Ads', 'Shopee Ads'],
      'Dados': ['GA4', 'Excel avançado', 'Google Sheets avançado']
    },
    formacao: 'Análise e Desenvolvimento de Sistemas, FAESA (em andamento)',
    idiomas: 'Português nativo; inglês básico a intermediário',
    cursos: [
      { nome: 'Claude Code 101', onde: 'Anthropic Academy', quando: '06/2026', area: 'ia' },
      { nome: 'Imersão Agentes IA', onde: 'Hashtag Treinamentos', quando: '05/2026', area: 'ia' },
      { nome: 'Fundamentos de IA Generativa', onde: 'Rocketseat', quando: '05/2026', area: 'ia' },
      { nome: 'Linguagem de Programação Python', onde: 'Fundação Bradesco', quando: '05/2026', area: 'ia' },
      { nome: 'Anúncios do Shopping no Google Ads', onde: 'Google Skillshop', quando: '2026', area: 'midia' },
      { nome: 'Análise de Resultados em Marketing Digital', onde: 'Sebrae ES', quando: '2026', area: 'midia' },
      { nome: 'Como Melhorar a Gestão da Sua Loja Virtual em Marketplace', onde: 'Sebrae ES', quando: '2026', area: 'gestao' },
      { nome: 'Gestão Financeira', onde: 'Sebrae ES', quando: '2026', area: 'gestao' },
      { nome: 'IA Aplicada a Negócios', onde: '', quando: '06/2025', area: 'ia' },
      { nome: 'E-commerce e Modelos de Negócios Digitais', onde: '', quando: '2025', area: 'gestao' },
      { nome: 'Ciências de Dados', onde: '', quando: '2025', area: 'dados' },
      { nome: 'Administração Estratégica', onde: '', quando: '2024', area: 'gestao' }
    ]
  };

  /* Texto dos fatos, do jeito que vai para o modelo e aparece em "Base de fatos". */
  MM.fatos = function () {
    var d = MM.dados, l = [];
    l.push('Nome: ' + d.nome);
    l.push('Posicionamento: ' + d.posicionamento);
    l.push('Cargo atual: ' + d.cargo + ', na ' + d.empresa);
    l.push('Local: ' + d.local);
    l.push('Resumo: ' + d.resumo);
    l.push('');
    l.push('EXPERIÊNCIA');
    d.experiencia.forEach(function (e) { l.push('- ' + e.periodo + ': ' + e.cargo + ' (' + e.onde + '). ' + e.feitos); });
    l.push('');
    l.push('COMPETÊNCIAS');
    Object.keys(d.competencias).forEach(function (k) { l.push('- ' + k + ': ' + d.competencias[k].join(', ')); });
    l.push('');
    l.push('FORMAÇÃO: ' + d.formacao);
    l.push('IDIOMAS: ' + d.idiomas);
    l.push('');
    l.push('CURSOS');
    d.cursos.forEach(function (c) { l.push('- ' + c.nome + (c.onde ? ' (' + c.onde + ')' : ' (instituição não informada)') + ', ' + c.quando); });
    l.push('');
    l.push('CONTATO');
    l.push('- WhatsApp: ' + d.contato.whatsapp);
    l.push('- E-mail: ' + d.contato.email);
    l.push('- LinkedIn: ' + d.contato.linkedin);
    l.push('- GitHub: ' + d.contato.github);
    return l.join('\n');
  };
})();
