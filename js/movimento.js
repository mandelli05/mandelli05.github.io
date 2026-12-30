/* Portfólio Matheus Mandelli · movimento e navegação
   Abertura, entrada dos elementos na rolagem, títulos fatiados, contadores, faixa,
   topo, barra fixa, cursor, botões magnéticos, cartões que inclinam, filtros dos cursos,
   copiar contato, menu do celular, troca de língua, pausa das animações e código QR.
   As animações entram sempre, em computador e celular. Quem precisar pausa no topo,
   no menu do celular ou no rodapé; pausado, tudo o que é novo aparece na hora, sem movimento. */
(function () {
  'use strict';

  var MM = window.MM = window.MM || {};
  var raiz = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var EN = raiz.lang === 'en';
  function pausado() { return raiz.classList.contains('pausado'); }
  /* rolagem animada só com as animações ligadas */
  function suave() { return pausado() ? 'auto' : 'smooth'; }

  /* ---------- avisos curtos ---------- */

  MM.avisar = function (texto) {
    var caixa = $('#avisos');
    if (!caixa) return;
    var p = document.createElement('p');
    p.className = 'aviso'; p.textContent = texto;
    caixa.appendChild(p);
    setTimeout(function () { p.classList.add('sai'); setTimeout(function () { p.remove(); }, 260); }, 2400);
  };

  /* ---------- grão de filme ---------- */

  function grao() {
    try {
      var c = document.createElement('canvas'); c.width = c.height = 180;
      var x = c.getContext('2d'), d = x.createImageData(180, 180), p = d.data;
      for (var i = 0; i < p.length; i += 4) { var v = Math.random() * 255 | 0; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
      x.putImageData(d, 0, 0);
      raiz.style.setProperty('--grao-img', 'url(' + c.toDataURL('image/png') + ')');
    } catch (e) { /* sem grão, sem problema */ }
  }

  /* ---------- títulos fatiados em palavras ---------- */

  function fatiar(el) {
    var texto = el.textContent.replace(/\s+/g, ' ').trim();
    var visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    var n = 0;
    function andar(origem, destino) {
      Array.prototype.forEach.call(origem.childNodes, function (no) {
        if (no.nodeType === 3) {
          no.nodeValue.split(/(\s+)/).forEach(function (parte) {
            if (!parte) return;
            if (/^\s+$/.test(parte)) { destino.appendChild(document.createTextNode(' ')); return; }
            var pal = document.createElement('span'); pal.className = 'pal';
            var i = document.createElement('i'); i.textContent = parte; i.style.setProperty('--p', n++);
            pal.appendChild(i); destino.appendChild(pal);
          });
        } else if (no.nodeType === 1) {
          var copia = no.cloneNode(false);
          destino.appendChild(copia); andar(no, copia);
        }
      });
    }
    andar(el, visual);
    var leitor = document.createElement('span');
    leitor.className = 'so-leitor'; leitor.textContent = texto;
    el.textContent = '';
    el.appendChild(leitor); el.appendChild(visual);
  }

  /* ---------- entrada na rolagem ---------- */

  function observarEntradas() {
    var alvos = $$('[data-revelar], [data-dividir]');
    if (!('IntersectionObserver' in window)) { alvos.forEach(function (a) { a.classList.add('visto'); }); return; }
    var io = new IntersectionObserver(function (itens) {
      itens.forEach(function (it) {
        if (!it.isIntersecting) return;
        it.target.classList.add('visto');
        io.unobserve(it.target);
        if (it.target.classList.contains('contas')) contar(it.target);
      });
    }, { threshold: .14, rootMargin: '0px 0px -7% 0px' });
    alvos.forEach(function (a) { io.observe(a); });
  }

  function contar(grupo) {
    $$('[data-contar]', grupo).forEach(function (el, i) {
      var alvo = Number(el.getAttribute('data-contar')), inicio = Date.now() + 350 + i * 120, dur = 1400;
      if (pausado()) { el.textContent = String(alvo); return; }
      el.textContent = '0';
      var t = setInterval(function () {
        var p = pausado() ? 1 : Math.min(1, Math.max(0, (Date.now() - inicio) / dur));
        el.textContent = String(Math.round(alvo * (1 - Math.pow(1 - p, 3))));
        if (p >= 1) clearInterval(t);
      }, 40);
    });
  }

  /* ---------- abertura ---------- */

  function abertura() {
    /* quem acabou de trocar de língua entra direto, sem contagem */
    if (MM.troca) { chegada(MM.troca); return; }
    var num = $('#abertura-num'), fio = $('#abertura-fio'), itens = $$('#abertura-log li');
    var inicio = Date.now(), dur = 1500, contou = false, fontes = false, entrou = false;

    function entrar() {
      if (entrou || !contou || !fontes) return;
      entrou = true;
      setTimeout(function () {
        raiz.classList.remove('carregando'); raiz.classList.add('pronto');
        if (MM.fx && MM.fx.revelarRetrato) MM.fx.revelarRetrato();
        MM.emit('pronto');
        setTimeout(function () { var a = $('#abertura'); if (a) a.style.display = 'none'; }, 1500);
      }, 200);
    }

    var passo = setInterval(function () {
      var p = Math.min(1, (Date.now() - inicio) / dur), e = 1 - Math.pow(1 - p, 2.4);
      if (num) num.textContent = String(Math.round(e * 100));
      if (fio) fio.style.setProperty('--p', e.toFixed(3));
      itens.forEach(function (li, i) {
        if (e > i / 3 + .03) li.classList.add('on');
        if (e > (i + 1) / 3 - .02) li.classList.add('feito');
      });
      if (p >= 1) { clearInterval(passo); contou = true; entrar(); }
    }, 40);

    var pronto = function () { fontes = true; entrar(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(pronto, pronto);
    setTimeout(pronto, 2400);
  }

  /* ---------- topo, progresso, barra fixa, seção atual ---------- */

  function navegacao() {
    var topo = $('#topo'), barra = $('#barra'), prog = $('#progresso'), marca = $('#menu-marca'), menu = $('#menu');
    var contato = $('#contato');
    var links = $$('#menu a'), porId = {}, secoes = $$('main > section[id]');
    links.forEach(function (a) { porId[a.getAttribute('href').slice(1)] = a; });
    var contatoVisivel = false, consoleVisivel = false, digitando = false, sujo = true, atual = null;

    function marcar(id) {
      atual = id;
      links.forEach(function (a) { a.removeAttribute('aria-current'); });
      var a = porId[id];
      if (!a) { if (marca) marca.style.opacity = 0; return; }
      a.setAttribute('aria-current', 'true');
      if (marca && menu) {
        /* o risco fica sob o texto do link, descontado o respiro lateral que o link tiver nesta largura */
        var r = a.getBoundingClientRect(), m = menu.getBoundingClientRect();
        var folga = parseFloat(getComputedStyle(a).paddingLeft) || 0;
        marca.style.width = Math.max(0, r.width - 2 * folga) + 'px';
        marca.style.transform = 'translateX(' + (r.left - m.left + folga) + 'px)';
        marca.style.opacity = 1;
      }
    }

    /* seção atual = a que cruza uma linha a 47% da altura da tela. É conta de geometria, e não um
       IntersectionObserver com rootMargin, porque a margem não vale quando a página roda embutida
       em outro site (caso do artefato) e o menu passaria a marcar a seção seguinte cedo demais. */
    function secaoAtual() {
      var linha = window.innerHeight * .47;
      for (var i = 0; i < secoes.length; i++) {
        var r = secoes[i].getBoundingClientRect();
        if (r.top <= linha && r.bottom > linha) return secoes[i].id;
      }
      return null;
    }

    if ('IntersectionObserver' in window) {
      if (contato) new IntersectionObserver(function (it) { contatoVisivel = it[0].isIntersecting; sujo = true; }, { threshold: .12 }).observe(contato);
      /* a barra fixa sai de cena para não cobrir o campo de pergunta do agente */
      var consoleEl = $('#console');
      if (consoleEl) new IntersectionObserver(function (it) { consoleVisivel = it[0].isIntersecting; sujo = true; }, { threshold: .3 }).observe(consoleEl);
    }
    document.addEventListener('focusin', function (e) { digitando = !!(e.target.matches && e.target.matches('input, textarea, [contenteditable]')); sujo = true; });
    document.addEventListener('focusout', function () { digitando = false; sujo = true; });

    function atualizar() {
      var y = window.scrollY || 0, vh = window.innerHeight, total = Math.max(1, raiz.scrollHeight - vh);
      var id = secaoAtual();
      if (id && id !== atual) marcar(id);
      if (topo) topo.classList.toggle('rolou', y > 24);
      if (prog) prog.style.setProperty('--pg', Math.min(1, y / total).toFixed(4));
      if (barra) barra.classList.toggle('visivel', y > vh * .72 && !contatoVisivel && !consoleVisivel && !digitando);
    }

    window.addEventListener('scroll', function () { sujo = true; }, { passive: true });
    /* ao mudar o tamanho da janela, o risco do menu volta para baixo do link certo */
    window.addEventListener('resize', function () { sujo = true; if (atual) marcar(atual); });
    (function laco() { if (sujo) { sujo = false; atualizar(); } requestAnimationFrame(laco); })();
    /* rede de segurança: se os quadros de animação não estiverem rodando (aba ou painel em segundo plano), atualiza assim mesmo */
    setInterval(function () { if (sujo) { sujo = false; atualizar(); } }, 400);
    atualizar();
  }

  /* ---------- faixa de palavras ---------- */

  function faixas() {
    $$('[data-marquee]').forEach(function (trilho) {
      var filhos = $$(':scope > *', trilho);
      filhos.forEach(function (f) { trilho.appendChild(f.cloneNode(true)); });
      /* a rolagem acelera a faixa por um instante */
      var anim = trilho.getAnimations ? trilho.getAnimations()[0] : null, alvo = 1, taxa = 1, aplicada = 1, ultimoY = window.scrollY;
      var faixa = trilho.closest('.faixa');
      if (!anim) return;
      window.addEventListener('scroll', function () {
        var y = window.scrollY; alvo = 1 + Math.min(5, Math.abs(y - ultimoY) / 14); ultimoY = y;
      }, { passive: true });
      setInterval(function () {
        /* pausada ou fora da tela, a faixa não gasta nada */
        if (pausado() || (faixa && faixa.classList.contains('dormindo'))) { alvo = 1; return; }
        alvo += (1 - alvo) * .12; taxa += (alvo - taxa) * .2;
        var nova = Math.abs(taxa - 1) < .02 ? 1 : Math.round(taxa * 50) / 50;
        if (nova !== aplicada) { aplicada = nova; anim.playbackRate = nova; }
      }, 50);
    });
  }

  /* ---------- cursor, botões magnéticos, cartões que inclinam ---------- */

  function ponteiro() {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var cursor = $('#cursor'), x = 0, y = 0, ax = 0, ay = 0, vivo = false;
    var seletor = 'a, button, summary, input, .projeto, .linha, .quadro__item';

    window.addEventListener('pointermove', function (e) {
      ax = e.clientX; ay = e.clientY;
      if (!vivo) { vivo = true; x = ax; y = ay; if (cursor) cursor.classList.add('vivo'); }
      if (cursor) cursor.classList.toggle('alvo', !!(e.target.closest && e.target.closest(seletor)));
    }, { passive: true });
    document.addEventListener('pointerleave', function () { if (cursor) cursor.classList.remove('vivo'); vivo = false; });
    window.addEventListener('pointerdown', function () { if (cursor) cursor.classList.add('aperto'); }, { passive: true });
    window.addEventListener('pointerup', function () { if (cursor) cursor.classList.remove('aperto'); }, { passive: true });

    if (cursor) (function laco() {
      x += (ax - x) * .22; y += (ay - y) * .22;
      cursor.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      requestAnimationFrame(laco);
    })();

    $$('[data-magnetico]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', ((e.clientX - r.left - r.width / 2) * .28).toFixed(1) + 'px');
        el.style.setProperty('--my', ((e.clientY - r.top - r.height / 2) * .32).toFixed(1) + 'px');
      });
      el.addEventListener('pointerleave', function () { el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px'); });
    });

    $$('.projeto').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', ((px - .5) * 12).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((.5 - py) * 10).toFixed(2) + 'deg');
        el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', function () {
        el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
        el.style.setProperty('--gx', '50%'); el.style.setProperty('--gy', '0%');
      });
    });
  }

  /* ---------- cursos: filtros e carrossel ---------- */

  function cursos() {
    var lista = $('#cursos'), conta = $('#cursos-conta'), antes = $('#cursos-antes'), depois = $('#cursos-depois');
    if (!lista) return;
    var itens = $$('.projeto', lista), total = itens.length;

    function botoes() {
      var max = lista.scrollWidth - lista.clientWidth - 6;
      if (antes) antes.disabled = lista.scrollLeft <= 6;
      if (depois) depois.disabled = lista.scrollLeft >= max;
    }
    function passo() { var c = itens.filter(function (i) { return !i.classList.contains('fora'); })[0]; return c ? (c.getBoundingClientRect().width + 16) * 2 : 320; }

    $$('.filtro').forEach(function (b) {
      b.addEventListener('click', function () {
        var area = b.getAttribute('data-area'), k = 0;
        $$('.filtro').forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        itens.forEach(function (it) {
          var fica = area === 'todas' || it.getAttribute('data-area') === area;
          it.classList.toggle('fora', !fica);
          it.classList.remove('entrou');
          if (fica) { it.style.setProperty('--k', k++); void it.offsetWidth; it.classList.add('entrou'); }
        });
        if (conta) conta.textContent = area === 'todas' ? total + ' cursos' : k + ' de ' + total + ' cursos';
        lista.scrollTo({ left: 0, behavior: suave() });
        setTimeout(botoes, 400);
      });
    });

    if (antes) antes.addEventListener('click', function () { lista.scrollBy({ left: -passo(), behavior: suave() }); });
    if (depois) depois.addEventListener('click', function () { lista.scrollBy({ left: passo(), behavior: suave() }); });
    lista.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); lista.scrollBy({ left: passo() / 2, behavior: suave() }); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); lista.scrollBy({ left: -passo() / 2, behavior: suave() }); }
    });
    lista.addEventListener('scroll', botoes, { passive: true });
    window.addEventListener('resize', botoes);
    botoes();
  }

  /* ---------- copiar contato ---------- */

  function copiar() {
    var erro = EN ? 'Could not copy. Select the text and copy it.' : 'Não deu para copiar. Selecione o texto e copie.';
    $$('.copiar').forEach(function (b) {
      var rotulo = $('span', b), original = rotulo ? rotulo.textContent : '';
      b.addEventListener('click', function () {
        var texto = b.getAttribute('data-copiar');
        function feito() {
          b.classList.add('copiado'); if (rotulo) rotulo.textContent = EN ? 'Copied' : 'Copiado';
          MM.avisar((EN ? 'Copied: ' : 'Copiado: ') + texto);
          setTimeout(function () { b.classList.remove('copiado'); if (rotulo) rotulo.textContent = original; }, 1700);
        }
        function reserva() {
          try {
            var t = document.createElement('textarea'); t.value = texto; t.setAttribute('readonly', '');
            t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
            var ok = document.execCommand('copy'); t.remove();
            if (ok) feito(); else MM.avisar(erro);
          } catch (e) { MM.avisar(erro); }
        }
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(feito, reserva);
          else reserva();
        } catch (e) { reserva(); }
      });
    });
  }

  /* ---------- menu do celular ---------- */

  function gaveta() {
    var d = $('#gaveta'), abrir = $('#abrir-gaveta'), fechar = $('#fechar-gaveta');
    if (!d || !abrir || !d.showModal) return;
    abrir.addEventListener('click', function () { d.showModal(); });
    if (fechar) fechar.addEventListener('click', function () { d.close(); });
    $$('a:not([data-fora])', d).forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault(); d.close();
        var alvo = document.getElementById(a.getAttribute('href').slice(1));
        if (!alvo) return;
        /* o foco acompanha: quem navega por teclado ou leitor de tela continua da seção escolhida */
        if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1');
        alvo.focus({ preventScroll: true });
        alvo.scrollIntoView({ behavior: suave(), block: 'start' });
        try { history.replaceState(null, '', a.getAttribute('href')); } catch (er) { /* sem histórico */ }
      });
    });
  }

  /* ---------- troca de língua ---------- */

  /* O site abre sempre em português e a outra língua é outra página (en/). Para a troca parecer um
     botão, e não uma visita nova, o clique deixa um recado para a página de destino: em que seção a
     pessoa estava e em que altura dela. O <head> da página de destino lê o recado; ela então pula a
     abertura e entra direto naquele ponto. O recado vale só para aquele clique. */

  function alturaDoTopo() { var t = $('#topo'); return t ? t.offsetHeight : 64; }
  /* posição na página pelo desenho da página, sem contar o deslocamento de quem está entrando em cena */
  function topoDe(el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }

  function ondeEstou() {
    var recado = { quando: Date.now(), secao: null, parte: 0 };
    var rolado = window.scrollY || 0;
    if (rolado < 8) return recado;
    var linha = rolado + alturaDoTopo();
    /* vale a última seção que começa acima da linha logo abaixo do topo */
    $$('main > section[id]').forEach(function (s) {
      var y = topoDe(s);
      if (y <= linha) { recado.secao = s.id; recado.parte = (linha - y) / Math.max(1, s.offsetHeight); }
    });
    return recado;
  }

  function lingua() {
    var adiantou = false;
    $$('a.idioma, a.gaveta__idioma').forEach(function (a) {
      /* a pessoa apontou para o botão: o navegador já vai buscando a outra página */
      function adiantar() {
        if (adiantou) return;
        adiantou = true;
        var l = document.createElement('link');
        l.rel = 'prefetch'; l.href = a.href;
        document.head.appendChild(l);
      }
      a.addEventListener('pointerenter', adiantar);
      a.addEventListener('focus', adiantar);
      a.addEventListener('click', function (e) {
        /* abrir em outra aba ou janela é visita nova: sem recado */
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var recado = ondeEstou();
        /* clique sem mouse nem dedo: a pessoa está no teclado */
        recado.teclado = e.detail === 0;
        try { sessionStorage.setItem('mm-troca', JSON.stringify(recado)); } catch (er) { /* sem o recado, a outra página abre do começo */ }
      });
    });
  }

  function chegada(recado) {
    var mexeu = false, entrou = false, deixei = null;
    var a = $('#abertura'); if (a) a.style.display = 'none';
    /* a pessoa encostou na página: daí em diante quem manda na rolagem é ela */
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (ev) {
      window.addEventListener(ev, function () { mexeu = true; }, { passive: true });
    });
    /* leva a página ao ponto do recado. As seções mudam de altura enquanto as fontes e as imagens
       chegam, então a conta é refeita algumas vezes. Para de vez se a página não estiver mais onde
       foi deixada: ou a pessoa rolou, ou o navegador já segurou o trecho no lugar */
    function ir() {
      var s = recado.secao ? document.getElementById(String(recado.secao)) : null;
      if (mexeu || !s) return;
      if (deixei !== null && Math.abs((window.scrollY || 0) - deixei) > 2) { mexeu = true; return; }
      var y = topoDe(s) + (Number(recado.parte) || 0) * s.offsetHeight - alturaDoTopo();
      raiz.style.scrollBehavior = 'auto';
      window.scrollTo(0, Math.max(0, Math.round(y)));
      raiz.style.scrollBehavior = '';
      deixei = window.scrollY || 0;
    }
    function entrar() {
      if (entrou) return;
      entrou = true;
      ir();
      raiz.classList.remove('carregando'); raiz.classList.add('pronto');
      if (MM.fx && MM.fx.revelarRetrato) MM.fx.revelarRetrato();
      MM.emit('pronto');
      /* quem trocou pelo teclado continua com o foco no botão da língua, e o próximo Tab segue dali */
      var botao = recado.teclado ? $('a.idioma') : null;
      if (botao) botao.focus({ preventScroll: true });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(ir, ir);
      window.addEventListener('load', ir);
      setTimeout(ir, 500); setTimeout(ir, 1400);
    }
    /* as seções só têm a altura certa depois que os outros scripts montam a página */
    document.addEventListener('DOMContentLoaded', entrar);
    setTimeout(entrar, 1500);
  }

  /* ---------- pausar animações (botão no topo, no menu do celular e no rodapé) ---------- */

  function pausa() {
    var botoes = $$('[data-pausar]');
    if (!botoes.length) return;
    function pintar(p) {
      var rotulo = p ? 'Retomar animações' : 'Pausar animações';
      botoes.forEach(function (b) {
        var txt = $('span', b), ic = $('use', b);
        if (txt) txt.textContent = rotulo; else { b.setAttribute('aria-label', rotulo); b.title = rotulo; }
        if (ic) ic.setAttribute('href', p ? '#i-tocar' : '#i-pausa');
      });
    }
    botoes.forEach(function (b) {
      b.addEventListener('click', function () {
        var p = !pausado();
        raiz.classList.toggle('pausado', p);
        pintar(p);
        if (MM.fx && MM.fx.pausar) MM.fx.pausar(p);
        MM.avisar(p ? 'Animações pausadas.' : 'Animações retomadas.');
      });
    });
  }

  /* ---------- seção fora da tela descansa (as animações em laço dela param) ---------- */

  var sono = null;
  function dormir() {
    if (!('IntersectionObserver' in window)) return;
    sono = new IntersectionObserver(function (itens) {
      itens.forEach(function (it) { it.target.classList.toggle('dormindo', !it.isIntersecting); });
    }, { rootMargin: '120px 0px' });
    $$('main > section, .faixa').forEach(function (s) { sono.observe(s); });
  }

  /* ---------- vídeo da orquestra: baixa só quando chega na tela e para quando sai ---------- */

  function filme() {
    var v = $('#orq-video'), b = $('#orq-pausa');
    if (!v || !b) return;
    var rotulos = b.getAttribute('data-rotulos').split('|'), rede = navigator.connection;
    var quer = !pausado() && !(rede && rede.saveData) && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    function pintar() { $('use', b).setAttribute('href', v.paused ? '#i-tocar' : '#i-pausa'); b.setAttribute('aria-label', rotulos[v.paused ? 0 : 1]); }
    function tocar() { if (!v.getAttribute('src')) v.src = v.getAttribute('data-src'); var r = v.play(); if (r && r.catch) r.catch(pintar); }
    v.addEventListener('play', pintar); v.addEventListener('pause', pintar);
    b.addEventListener('click', function () { quer = v.paused; if (quer) tocar(); else v.pause(); });
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (it) { if (!it[it.length - 1].isIntersecting) v.pause(); else if (quer) tocar(); }, { threshold: .25 }).observe(v);
  }

  /* ---------- texto de exemplo que se escreve no campo do início ---------- */

  function exemplos() {
    var campo = $('#heroi-entrada'), heroi = $('#inicio');
    if (!campo) return;
    var frases = EN ? ['What runs in production?', 'What if the AI gets it wrong?', 'What is your stack?', 'What do you use MCP for?']
      : ['O que roda em produção?', 'E quando a IA erra?', 'Qual é a sua stack?', 'Pra que você usa MCP?'];
    var base = EN ? 'Type your question' : 'Escreva sua pergunta', f = 0, c = 0, apagando = false, espera = 28;
    setInterval(function () {
      /* pausado, em uso ou fora da tela: fica o texto fixo e o laço não mexe em nada */
      if (pausado() || document.activeElement === campo || campo.value || (heroi && heroi.classList.contains('dormindo'))) {
        if (campo.placeholder !== base) campo.placeholder = base;
        return;
      }
      if (espera > 0) { espera--; return; }
      var alvo = frases[f];
      if (!apagando) { c++; if (c >= alvo.length) { apagando = true; espera = 26; } }
      else { c -= 2; if (c <= 0) { c = 0; apagando = false; f = (f + 1) % frases.length; espera = 6; } }
      campo.placeholder = c ? alvo.slice(0, c) : base;
    }, 70);
  }

  /* ---------- plataformas e ferramentas em volta da foto ---------- */

  /* uma etiqueta troca de nome por vez, em rodízio; pausado ou fora da tela, nada muda */
  function etiquetas() {
    var heroi = $('#inicio'), vez = 0;
    var lista = $$('.orbitas li[data-nomes]').map(function (li) {
      return { el: $('span', li), nomes: li.getAttribute('data-nomes').split('|'), n: 0 };
    });
    if (!lista.length) return;
    setInterval(function () {
      if (pausado() || document.hidden || (heroi && heroi.classList.contains('dormindo'))) return;
      var e = lista[vez]; vez = (vez + 1) % lista.length;
      var antes = e.el.getBoundingClientRect().width;
      e.el.style.width = antes + 'px';
      e.el.classList.add('trocando');
      setTimeout(function () {
        e.n = (e.n + 1) % e.nomes.length;
        e.el.textContent = e.nomes[e.n];
        e.el.style.width = 'auto';
        var depois = Math.ceil(e.el.getBoundingClientRect().width);
        e.el.style.width = antes + 'px';
        void e.el.offsetWidth;
        e.el.style.width = depois + 'px';
        e.el.classList.remove('trocando');
      }, 280);
    }, 900);
  }

  /* ---------- código QR do WhatsApp ---------- */

  /* a caixa do código nasce escondida e só aparece com o código desenhado;
     se a biblioteca não chegar, a seção de contato fica completa sem ela */
  function qr() {
    var c = $('#qr'), caixa = c ? c.closest('.qr') : null;
    if (!c || !caixa || typeof window.qrcode !== 'function') return;
    try {
      var q = window.qrcode(0, 'M'); q.addData('https://wa.me/5527997179437'); q.make();
      var n = q.getModuleCount(), x = c.getContext('2d'), t = c.width / n;
      x.fillStyle = '#f1ede4'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#15120d';
      for (var l = 0; l < n; l++) for (var k = 0; k < n; k++) if (q.isDark(l, k)) x.fillRect(Math.floor(k * t), Math.floor(l * t), Math.ceil(t), Math.ceil(t));
      caixa.hidden = false;
    } catch (e) { caixa.hidden = true; }
  }

  /* ---------- partida ---------- */

  function iniciar() {
    grao();
    $$('[data-dividir]').forEach(fatiar);
    observarEntradas();
    navegacao();
    faixas();
    ponteiro();
    cursos();
    copiar();
    gaveta();
    lingua();
    pausa();
    dormir();
    filme();
    exemplos();
    etiquetas();
    abertura();
    if (document.readyState === 'complete') qr(); else window.addEventListener('load', qr);
  }

  /* para conferir a página sem esperar a rolagem */
  MM.depurar = {
    revelarTudo: function () {
      $$('[data-revelar], [data-dividir]').forEach(function (a) { a.classList.add('visto'); });
      $$('[data-contar]').forEach(function (el) { el.textContent = el.getAttribute('data-contar'); });
      /* com a aba em segundo plano o navegador não avisa quem entrou na tela: nada fica dormindo */
      if (sono) { sono.disconnect(); sono = null; }
      $$('.dormindo').forEach(function (s) { s.classList.remove('dormindo'); });
    },
    /* estado final de tudo, sem esperar transições (útil com a aba em segundo plano) */
    parado: function (segundos) {
      if (!$('#depurar-parado')) {
        var s = document.createElement('style'); s.id = 'depurar-parado';
        s.textContent = '*,*::before,*::after{transition:none!important}';
        document.head.appendChild(s);
      }
      this.revelarTudo();
      raiz.classList.remove('carregando'); raiz.classList.add('pronto');
      var a = $('#abertura'); if (a) a.style.display = 'none';
      return MM.fx && MM.fx.avancar ? MM.fx.avancar(segundos || 4, 1) : null;
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
