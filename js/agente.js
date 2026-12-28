/* Portfólio Matheus Mandelli · perguntas rápidas e testes de resposta
   As respostas ficam em js/dados.js. Não há IA rodando aqui: a página procura a resposta pronta
   que combina com a pergunta. */
(function () {
  'use strict';

  var MM = window.MM = window.MM || {};
  var raiz = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };

  function pausado() { return raiz.classList.contains('pausado'); }
  function suave() { return pausado() ? 'auto' : 'smooth'; }
  function focar(alvo) { if (alvo) { try { alvo.focus({ preventScroll: true }); } catch (e) { /* sem foco */ } } }

  var VER = { servicos: 'o que eu faço', projetos: 'projetos', agente: 'um agente decidindo', como: 'o método', pratica: 'os testes', ferramentas: 'a stack', sobre: 'minha história', contato: 'contatos' };
  var el = {}, parar = null;

  /* ---------- perguntas rápidas ---------- */

  function normal(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  function procurar(pergunta) {
    /* "aí" sai antes de tirar os acentos, senão viraria "ai" e cairia em inteligência artificial */
    var n = normal(String(pergunta || '').normalize('NFC').replace(/(^|[^a-zà-ÿ])a[íì](?![a-zà-ÿ])/gi, '$1 '));
    var palavras = n.split(/[^a-z0-9-]+/).filter(Boolean), melhor = null, pontos = 0;
    MM.respostas.forEach(function (r) {
      var p = 0;
      r.chaves.forEach(function (c) {
        if (c.indexOf(' ') > -1) { if (n.indexOf(c) > -1) p += 2; }
        else if (c.slice(-1) === '*') { var ini = c.slice(0, -1); if (palavras.some(function (f) { return f.indexOf(ini) === 0; })) p += 1; }
        else if (palavras.indexOf(c) > -1) p += 1;
      });
      if (p > pontos) { pontos = p; melhor = r; }
    });
    return melhor || { secao: 'contato', texto: MM.semResposta };
  }

  function escrever(alvo, texto, aoFim, aoPulso) {
    if (pausado()) {
      alvo.textContent = texto;
      var unico = setTimeout(aoFim, 0);
      return function () { clearTimeout(unico); };
    }
    var i = 0, t = setInterval(function () {
      i = pausado() ? texto.length : Math.min(texto.length, i + 4);
      alvo.textContent = texto.slice(0, i);
      if (aoPulso) aoPulso();
      if (i >= texto.length) { clearInterval(t); aoFim(); }
    }, 24);
    return function () { clearInterval(t); };
  }

  function rolarFim() { el.msgs.scrollTop = el.msgs.scrollHeight; }

  function novaMsg(quem, texto) {
    var d = document.createElement('div'), t = document.createElement('p');
    d.className = 'msg msg--' + quem; t.className = 'msg__txt'; t.textContent = texto || '';
    d.appendChild(t); el.msgs.appendChild(d); rolarFim();
    return { caixa: d, txt: t };
  }

  function perguntar(texto, rolar) {
    texto = String(texto || '').replace(/\s+/g, ' ').trim().slice(0, 240);
    if (rolar) $('console').scrollIntoView({ behavior: suave(), block: 'start' });
    if (!texto) { if (rolar) setTimeout(function () { focar(el.entrada); }, pausado() ? 0 : 500); return; }
    if (parar) parar();
    var r = procurar(texto);
    novaMsg('voce', texto);
    var m = novaMsg('agente', '');
    m.caixa.classList.add('msg--digitando');
    if (MM.fx && MM.fx.orbe) MM.fx.orbe('falando');

    function fim() {
      parar = null;
      m.txt.textContent = r.texto;
      m.caixa.classList.remove('msg--digitando');
      var a = document.createElement('a'); a.className = 'msg__acao'; a.href = '#' + r.secao;
      a.textContent = 'Ver ' + VER[r.secao] + ' →';
      m.caixa.appendChild(a); rolarFim();
      if (MM.fx && MM.fx.orbe) MM.fx.orbe('ocioso');
      el.voz.textContent = r.texto;
    }
    var cancelar = escrever(m.txt, r.texto, fim, rolarFim);
    parar = function () { cancelar(); fim(); };
  }

  /* ---------- testes de resposta: o mesmo produto, dois prompts ---------- */

  var EXEMPLOS = {
    a: '🔥 GARRAFA TÉRMICA INCRÍVEL!!! 🔥\n\nA melhor garrafa térmica do mercado chegou! Mantém a sua bebida na temperatura ideal por muito mais tempo. Perfeita para academia, trabalho e viagens. Material de altíssima qualidade, com garantia e alça prática.\n\nAproveite agora, estoque limitado!',
    b: 'Título: Garrafa térmica de aço inox 1 litro com parede dupla\n- Aço inox com parede dupla e capacidade de 1 litro\n- Mantém bebidas quentes por 12 h e frias por 24 h\n- Tampa com trava'
  };

  /* seis conferências feitas na hora sobre o texto da resposta */
  function avaliar(texto) {
    texto = String(texto || '');
    var linhas = texto.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var reTitulo = /^[*_#\s]*t[ií]tulo[*_\s]*:/i;
    var lt = linhas.filter(function (l) { return reTitulo.test(l); })[0];
    /* o título conta sem aspas nem asteriscos em volta (o modelo às vezes enfeita) */
    var titulo = lt ? lt.replace(reTitulo, '').replace(/^["'“”‘’«»*_\s]+|["'“”‘’«»*_\s]+$/g, '') : '';
    var bullets = linhas.filter(function (l) { return /^[-•*]\s+/.test(l); }).map(function (l) { return l.replace(/^[-•*]\s+/, '').trim(); });
    var emoji = false;
    try { emoji = new RegExp('\\p{Extended_Pictographic}', 'u').test(texto); }
    catch (e) { emoji = /[\u203C\u2049⌚-⏿⬀-⯿]|[\uD83C-\uD83E]/.test(texto); }
    emoji = emoji || /[☀-➿]/.test(texto);
    /* palavra inteira: "realça" e "calça" não contam como "alça" */
    var proibidas = /(^|[^a-zà-ÿ])(al[cç]as?|garantias?|bpa|fretes?|descontos?)(?![a-zà-ÿ])/i;
    return [
      { nome: 'Tem título e tópicos', ok: !!lt && bullets.length > 0 },
      { nome: 'Título com até 60 letras', ok: !!titulo && titulo.length <= 60 },
      { nome: 'Título começa com o nome do produto', ok: /^garrafa t[eé]rmica/i.test(titulo) },
      { nome: 'Três tópicos curtos', ok: bullets.length === 3 && bullets.every(function (b) { return b.length <= 80; }) },
      { nome: 'Sem emoji e sem exclamação', ok: !emoji && texto.indexOf('!') === -1 },
      { nome: 'Sem alucinação: nada inventado sobre o produto', ok: !proibidas.test(texto) }
    ];
  }

  function mostrarTestes(lado, texto, calado) {
    var ul = $('lab-' + lado + '-testes'), placar = $('lab-' + lado + '-placar'), testes = avaliar(texto), ok = 0;
    ul.textContent = '';
    testes.forEach(function (t, i) {
      var li = document.createElement('li'), s = document.createElement('span');
      li.style.setProperty('--i', i);
      if (t.ok) { li.className = 'passou'; ok++; }
      s.className = 'so-leitor'; s.textContent = t.ok ? 'Sim: ' : 'Não: ';
      li.appendChild(s); li.appendChild(document.createTextNode(t.nome)); ul.appendChild(li);
    });
    placar.textContent = '';
    var b = document.createElement('b'); b.textContent = ok + ' de ' + testes.length;
    placar.appendChild(b);
    placar.appendChild(document.createTextNode(' testes passaram'));
    if (!calado) {
      var p = document.createElement('p'); p.textContent = 'Resposta ' + lado.toUpperCase() + ': passou em ' + ok + ' de ' + testes.length + ' testes.';
      el.labVoz.appendChild(p);
    }
    return ok;
  }

  var labParadas = [];

  function rodarLado(lado) {
    var cartao = $('lab-' + lado), saida = $('lab-' + lado + '-saida');
    travarEdicao(lado);
    cartao.classList.add('rodando'); saida.classList.remove('vazio');
    $('lab-' + lado + '-testes').textContent = ''; $('lab-' + lado + '-placar').textContent = '';
    return new Promise(function (r) {
      var cancelar = escrever(saida, EXEMPLOS[lado], function () { r(true); });
      labParadas.push(function () { cancelar(); r(false); });
    }).then(function (inteiro) {
      cartao.classList.remove('rodando');
      if (!inteiro) return null;
      liberarEdicao(lado);
      return mostrarTestes(lado, EXEMPLOS[lado]);
    });
  }

  /* depois da primeira rodada, a resposta vira um campo: mudou o texto, os testes rodam de novo */
  function liberarEdicao(lado) {
    var saida = $('lab-' + lado + '-saida');
    if (saida.isContentEditable) return;
    saida.setAttribute('contenteditable', 'plaintext-only');
    if (!saida.isContentEditable) saida.setAttribute('contenteditable', 'true');
    saida.setAttribute('role', 'textbox'); saida.setAttribute('aria-multiline', 'true');
    saida.setAttribute('aria-label', 'Resposta ' + lado.toUpperCase() + ', editável');
    saida.spellcheck = false;
    if (saida.getAttribute('data-ouvindo')) return;
    saida.setAttribute('data-ouvindo', '1');
    saida.addEventListener('input', function () { mostrarTestes(lado, saida.innerText, true); el.labResumo.hidden = true; });
  }
  function travarEdicao(lado) { $('lab-' + lado + '-saida').removeAttribute('contenteditable'); }

  function rodarLab() {
    var tinhaFoco = document.activeElement === el.labRodar;
    labParadas = []; el.labVoz.textContent = '';
    el.labResumo.hidden = true; el.labParar.hidden = false; el.labRodar.disabled = true;
    if (tinhaFoco) focar(el.labParar);
    Promise.all([rodarLado('a'), rodarLado('b')]).then(function (r) {
      var focoNoParar = document.activeElement === el.labParar;
      el.labRodar.disabled = false; el.labParar.hidden = true;
      if (focoNoParar) focar(el.labRodar);
      el.labRodar.querySelector('span').textContent = 'Rodar de novo';
      if (r[0] === null || r[1] === null) return;
      el.labResumo.textContent = '';
      [['Prompt solto: ', r[0]], [' de 6. Com contexto e regra: ', r[1]]].forEach(function (par) {
        var b = document.createElement('b'); b.textContent = par[1];
        el.labResumo.appendChild(document.createTextNode(par[0])); el.labResumo.appendChild(b);
      });
      el.labResumo.appendChild(document.createTextNode(' de 6.'));
      el.labResumo.hidden = false;
      el.labNota.textContent = 'Agora mexe no texto de uma resposta: os testes rodam de novo na hora.';
    });
  }

  /* ---------- partida ---------- */

  function iniciar() {
    el = {
      msgs: $('ag-msgs'), form: $('ag-form'), entrada: $('ag-entrada'), limpar: $('ag-limpar'), voz: $('ag-voz'),
      labRodar: $('lab-rodar'), labParar: $('lab-parar'), labResumo: $('lab-resumo'), labNota: $('lab-nota'), labVoz: $('lab-voz')
    };
    ['lab-a-saida', 'lab-b-saida'].forEach(function (id) { $(id).classList.add('vazio'); });

    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = el.entrada.value; el.entrada.value = '';
      if (t.trim()) perguntar(t); else focar(el.entrada);
    });
    el.limpar.addEventListener('click', function () {
      if (parar) parar();
      while (el.msgs.children.length > 1) el.msgs.removeChild(el.msgs.lastChild);
    });
    /* qualquer botão com data-pergunta pergunta; fora do quadro, a página rola até ele */
    document.addEventListener('click', function (e) {
      var f = e.target.closest ? e.target.closest('[data-pergunta]') : null;
      if (!f) return;
      var fora = !f.closest('#console');
      perguntar(f.getAttribute('data-pergunta'), fora);
      if (fora) setTimeout(function () { focar(el.msgs); }, pausado() ? 0 : 700);
    });
    $('heroi-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var campo = $('heroi-entrada'), t = campo.value.trim();
      campo.value = '';
      perguntar(t, true);
      if (t) setTimeout(function () { focar(el.msgs); }, pausado() ? 0 : 700);
    });
    el.labRodar.addEventListener('click', rodarLab);
    el.labParar.addEventListener('click', function () { labParadas.forEach(function (p) { p(); }); });
  }

  MM.agente = { perguntar: perguntar, procurar: procurar, avaliar: avaliar };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
