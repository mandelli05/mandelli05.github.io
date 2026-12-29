/* Portfólio Matheus Mandelli · agente ao vivo
   Simulação do agente que cancela notas fiscais. As vendas e as notas são inventadas; as cinco
   conferências são as do agente da loja, aqui em uma versão simples.
   O código que aparece na tela é o próprio podeCancelar, lido com toString(): o que se lê é o que roda. */
(function () {
  'use strict';

  var raiz = document.documentElement;
  var EN = raiz.lang === 'en';
  var $ = function (id) { return document.getElementById(id); };
  function pausado() { return raiz.classList.contains('pausado'); }

  /* ---------- a regra ---------- */

  function podeCancelar(venda, nota) {
    const conferencias = {
      empresa: nota.empresa === venda.empresa,
      status: venda.status === 'cancelada',
      cliente: nota.cliente === venda.cliente,
      valor: nota.valor === venda.valor,
      prazo: nota.horas <= 24
    };

    // uma falha já basta para parar
    const liberado = Object
      .values(conferencias)
      .every(Boolean);

    return { liberado, conferencias };
  }

  /* a mesma regra, como aparece na página em inglês */
  function canCancel(sale, invoice) {
    const checks = {
      company: invoice.company === sale.company,
      status: sale.status === 'canceled',
      customer: invoice.customer === sale.customer,
      amount: invoice.amount === sale.amount,
      deadline: invoice.hours <= 24
    };

    // a single failure is enough to stop
    const allowed = Object
      .values(checks)
      .every(Boolean);

    return { allowed, checks };
  }

  var NOMES = { company: 'empresa', status: 'status', customer: 'cliente', amount: 'valor', deadline: 'prazo' };
  function decidir(v, n) {
    if (!EN) return podeCancelar(v, n);
    var r = canCancel({ company: v.empresa, status: v.status, customer: v.cliente, amount: v.valor }, { company: n.empresa, customer: n.cliente, amount: n.valor, hours: n.horas });
    var c = {};
    Object.keys(NOMES).forEach(function (k) { c[NOMES[k]] = r.checks[k]; });
    return { liberado: r.allowed, conferencias: c };
  }

  /* ---------- casos de exemplo ---------- */

  function caso(venda, nota) {
    var v = { empresa: EN ? 'Store 1' : 'Loja 1', status: EN ? 'canceled' : 'cancelada', cliente: 'Ana Souza', valor: 89.9 };
    var n = { empresa: v.empresa, cliente: 'Ana Souza', valor: 89.9, horas: 3 };
    Object.keys(venda).forEach(function (k) { v[k] = venda[k]; });
    Object.keys(nota).forEach(function (k) { n[k] = nota[k]; });
    return { venda: v, nota: n };
  }

  var CASOS = {
    certo: caso({}, {}),
    prazo: caso({}, { horas: 31 }),
    valor: caso({}, { valor: 98.9 }),
    ativa: caso({ status: EN ? 'shipped' : 'enviada' }, {}),
    loja: caso({}, { empresa: EN ? 'Store 2' : 'Loja 2' })
  };

  var CAMPOS = ['empresa', 'status', 'cliente', 'valor', 'prazo'];
  /* o que aparece ao lado de cada linha: quando passa e quando falha */
  var SINAL = EN ? {
    empresa: ['same store', 'other store'],
    status: ['canceled', 'still active'],
    cliente: ['same name', 'other name'],
    valor: ['match', 'mismatch'],
    prazo: ['in time', 'expired']
  } : {
    empresa: ['mesma loja', 'outra loja'],
    status: ['cancelada', 'ainda ativa'],
    cliente: ['mesmo nome', 'outro nome'],
    valor: ['valor igual', 'não bate'],
    prazo: ['no prazo', 'vencido']
  };
  /* o motivo que aparece no resultado quando a conferência falha */
  var MOTIVO = EN ? {
    empresa: 'the invoice belongs to another store',
    status: 'the sale is still active',
    cliente: 'the invoice has another customer',
    valor: 'the invoice amount does not match the sale',
    prazo: 'the 24 hours to cancel are over'
  } : {
    empresa: 'a nota é de outra loja',
    status: 'a venda ainda está ativa',
    cliente: 'o cliente da nota é outro',
    valor: 'o valor da nota não bate com o da venda',
    prazo: 'já passaram as 24 horas para cancelar'
  };

  /* o que o painel vai dizendo */
  var FALA = EN
    ? { conferindo: 'Checking…', compara: 'The agent reads both systems and compares line by line.', venda: 'reading the sale in Tiny', nota: 'reading the invoice in Consinco', campo: 'checking ',
        campos: { empresa: 'company', status: 'status', cliente: 'customer', valor: 'amount', prazo: 'deadline' },
        cancela: 'Cancels the invoice.', passou: 'All five checks passed. Only now does the agent click cancel.', nao: 'Does not cancel.', parou: 'It stopped because ', e: ' and ', gente: '. A person takes it from here.', pode: 'decided: can cancel', precisa: 'decided: needs a person' }
    : { conferindo: 'Conferindo…', compara: 'O agente lê os dois sistemas e compara linha por linha.', venda: 'lendo a venda no Tiny', nota: 'lendo a nota no Consinco', campo: 'conferindo ', campos: {},
        cancela: 'Cancela a nota.', passou: 'As cinco conferências passaram. Só agora o agente clica em cancelar.', nao: 'Não cancela.', parou: 'Parou porque ', e: ' e ', gente: '. O caso fica pra uma pessoa olhar.', pode: 'decidido: pode cancelar', precisa: 'decidido: precisa de gente' };

  function reais(v) { return 'R$ ' + (EN ? v.toFixed(2) : v.toFixed(2).replace('.', ',')); }

  function valores(c, campo) {
    var v = c.venda, n = c.nota;
    if (campo === 'status') return [v.status, EN ? 'authorized' : 'autorizada'];
    if (campo === 'valor') return [reais(v.valor), reais(n.valor)];
    if (campo === 'prazo') return EN ? ['up to 24 h', 'issued ' + n.horas + ' h ago'] : ['até 24 h', 'emitida há ' + n.horas + ' h'];
    return [v[campo], n[campo]];
  }

  /* ---------- a tela ---------- */

  var el = {}, linhas = {}, codigo = {}, relogios = [], atual = 'certo', rodou = false;

  function limpar() { relogios.forEach(clearTimeout); relogios = []; }
  function depois(ms, fn) { relogios.push(setTimeout(fn, pausado() ? 0 : ms)); }

  function estado(texto, classe) {
    el.estado.textContent = texto;
    el.painel.classList.remove('lendo', 'liberado', 'barrado');
    if (classe) el.painel.classList.add(classe);
  }

  function resultado(campo, ok) {
    var td = linhas[campo].r;
    td.textContent = '';
    if (ok === null) return;
    var i = document.createElement('i'), s = document.createElement('span');
    i.setAttribute('aria-hidden', 'true');
    s.textContent = SINAL[campo][ok ? 0 : 1];
    td.appendChild(i); td.appendChild(s);
  }

  function veredito(titulo, texto) {
    el.veredito.textContent = '';
    [['veredito__t', titulo], ['veredito__d', texto]].forEach(function (par) {
      var p = document.createElement('p'); p.className = par[0]; p.textContent = par[1];
      el.veredito.appendChild(p);
    });
  }

  /* cada chave guarda as linhas do código que ela acende (a decisão ocupa três) */
  function acender(nome) {
    Object.keys(codigo).forEach(function (k) { codigo[k].forEach(function (l) { l.classList.toggle('agora', k === nome); }); });
  }
  function marcar(nome, ok) {
    (codigo[nome] || []).forEach(function (l) { l.classList.add(ok ? 'passou' : 'falhou'); });
  }

  function preencher(c) {
    CAMPOS.forEach(function (campo) {
      var l = linhas[campo], v = valores(c, campo);
      l.tr.className = ''; l.venda.textContent = v[0]; l.nota.textContent = v[1];
      resultado(campo, null);
    });
    Object.keys(codigo).forEach(function (k) { codigo[k].forEach(function (l) { l.classList.remove('agora', 'passou', 'falhou'); }); });
  }

  function rodar(nome) {
    limpar();
    atual = nome; rodou = true;
    var c = CASOS[nome], r = decidir(c.venda, c.nota);
    el.botoes.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-caso') === nome ? 'true' : 'false'); });
    preencher(c);
    veredito(FALA.conferindo, FALA.compara);
    estado(FALA.venda, 'lendo');

    depois(700, function () { estado(FALA.nota, 'lendo'); });

    CAMPOS.forEach(function (campo, i) {
      depois(1400 + i * 520, function () {
        estado(FALA.campo + (FALA.campos[campo] || campo), 'lendo');
        linhas[campo].tr.className = 'agora'; acender(campo);
      });
      depois(1400 + i * 520 + 380, function () {
        var ok = r.conferencias[campo];
        linhas[campo].tr.className = ok ? 'passou' : 'falhou';
        resultado(campo, ok);
        marcar(campo, ok);
      });
    });

    depois(1400 + CAMPOS.length * 520 + 200, function () {
      acender('liberado');
      marcar('liberado', r.liberado);
      var titulo, texto;
      if (r.liberado) {
        titulo = FALA.cancela;
        texto = FALA.passou;
      } else {
        var falhas = CAMPOS.filter(function (k) { return !r.conferencias[k]; }).map(function (k) { return MOTIVO[k]; });
        titulo = FALA.nao;
        texto = FALA.parou + falhas.join(FALA.e) + FALA.gente;
      }
      veredito(titulo, texto);
      estado(r.liberado ? FALA.pode : FALA.precisa, r.liberado ? 'liberado' : 'barrado');
      el.voz.textContent = titulo + ' ' + texto;
      depois(900, function () { acender(null); });
    });
  }

  /* ---------- o código na tela ---------- */

  /* tira o recuo que a função tem neste arquivo e colore o básico; tudo entra como texto, nunca como HTML */
  function mostrarCodigo() {
    var fonte = (EN ? canCancel : podeCancelar).toString().split('\n');
    var recuo = Math.min.apply(null, fonte.slice(1).filter(function (l) { return l.trim(); }).map(function (l) { return l.match(/^\s*/)[0].length; }));
    codigo.liberado = [];
    fonte.forEach(function (linha, i) {
      var texto = i ? linha.slice(recuo) : linha;
      var span = document.createElement('span'); span.className = 'codigo__l';
      var pedacos = /^\s*\/\//.test(texto) ? [texto] : texto.split(/('[^']*'|\b(?:function|const|return)\b|\b\d+\b)/);
      pedacos.forEach(function (p) {
        if (!p) return;
        var classe = /^\s*\/\//.test(p) ? 'c' : /^'/.test(p) ? 't' : /^(function|const|return)$/.test(p) ? 'k' : /^\d+$/.test(p) ? 'n' : '';
        if (!classe) { span.appendChild(document.createTextNode(p)); return; }
        var s = document.createElement('span'); s.className = classe; s.textContent = p; span.appendChild(s);
      });
      span.appendChild(document.createTextNode('\n'));
      el.codigo.appendChild(span);
      var chave = texto.match(/^\s+(empresa|status|cliente|valor|prazo|company|customer|amount|deadline):/);
      if (chave) codigo[NOMES[chave[1]] || chave[1]] = [span];
      else if (/const liberado|const allowed|\.values\(|\.every\(/.test(texto)) codigo.liberado.push(span);
    });
    el.regra.hidden = false;
  }

  /* ---------- partida ---------- */

  function iniciar() {
    el = {
      painel: $('sim-painel'), estado: $('sim-estado'), veredito: $('sim-veredito'), voz: $('sim-voz'),
      codigo: $('sim-codigo'), regra: $('sim-regra'), secao: $('agente'),
      botoes: Array.prototype.slice.call(document.querySelectorAll('[data-caso]'))
    };
    if (!el.painel || !el.codigo) return;
    CAMPOS.forEach(function (campo) {
      var tr = document.querySelector('#sim-linhas tr[data-campo="' + campo + '"]'), td = tr.querySelectorAll('td');
      linhas[campo] = { tr: tr, venda: td[0], nota: td[1], r: td[2] };
    });
    mostrarCodigo();
    el.botoes.forEach(function (b) { b.addEventListener('click', function () { rodar(b.getAttribute('data-caso')); }); });
    /* o primeiro caso roda sozinho quando o quadro aparece na tela */
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (it) {
        if (!it[0].isIntersecting) return;
        io.disconnect();
        if (!rodou) rodar(atual);
      }, { threshold: .35 });
      io.observe(el.painel);
    }
  }

  window.MM = window.MM || {};
  window.MM.simulador = { rodar: rodar, podeCancelar: podeCancelar, casos: CASOS };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
