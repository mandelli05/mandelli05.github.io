/* Portfólio Matheus Mandelli · fundo vivo (WebGL puro, sem biblioteca)
   Três peças desenhadas na placa de vídeo, todas baratas:
     1. aura     faixa de luz quente que corre atrás das seções escuras (baixa resolução, 30 quadros/s)
     2. retrato  a foto surge de blocos de ruído em 24 passos e depois ganha luz de contorno que segue o ponteiro
     3. orbes    o "núcleo" do agente; muda de ritmo quando o agente pensa ou responde
   Sem WebGL, a página continua inteira: a foto aparece como imagem comum e os orbes viram degradês de CSS. */
(function () {
  'use strict';

  var MM = window.MM = window.MM || {};
  var raiz = document.documentElement;
  var fx = MM.fx = { webgl: false, pausado: false };

  var VERT = 'attribute vec2 aP;varying vec2 vUv;void main(){vUv=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}';

  var CAB = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 vUv;',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float ruido(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}',
    'float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ruido(p);p=p*2.02+vec2(13.1,7.7);a*=.5;}return s;}'
  ].join('\n');

  var FRAG_AURA = CAB + [
    'uniform vec2 uRes;uniform float uT;uniform vec2 uP;uniform vec3 uM;',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;',
    ' vec2 p=vec2(uv.x*asp,uv.y);',
    ' float t=uT*.05;',
    ' vec2 w=vec2(fbm(p*1.15+vec2(t,-t*.6)),fbm(p*1.15+vec2(-t*.7,t)+5.2))-.5;',
    ' vec2 c=vec2(uM.x*asp,uM.y)+(uP-.5)*vec2(.10,.08);',
    ' vec2 d=p+w*.6-c;',
    ' float r=length(d*vec2(.86,1.));',
    ' float arco=exp(-pow((r-.52)*3.3,2.));',
    ' float trama=ruido(p*2.1+w*2.4-vec2(t*1.6,t));',
    ' float v=arco*(.5+.72*trama)*uM.z;',
    ' v+=exp(-r*r*3.4)*.14*uM.z;',
    ' vec3 tinta=vec3(.027,.031,.043);',
    ' vec3 vinho=vec3(.30,.045,.10);',
    ' vec3 brasa=vec3(.98,.34,.14);',
    ' vec3 ouro=vec3(.96,.70,.38);',
    ' vec3 creme=vec3(1.,.90,.74);',
    ' vec3 col=tinta;',
    ' col=mix(col,vinho,smoothstep(.05,.46,v));',
    ' col=mix(col,brasa,smoothstep(.40,.86,v));',
    ' col=mix(col,ouro,smoothstep(.80,1.08,v));',
    ' col=mix(col,creme,smoothstep(1.06,1.3,v)*.75);',
    ' float vin=smoothstep(1.25,.3,length((uv-.5)*vec2(1.05,1.2)));',
    ' col=mix(tinta,col,.45+.55*vin);',
    ' col=mix(col,tinta,smoothstep(.86,1.,uv.y)*.75);',
    ' col+=(hash(gl_FragCoord.xy+fract(uT)*91.)-.5)*.02;',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  var FRAG_RETRATO = CAB + [
    'uniform sampler2D uTex;uniform vec2 uRes;uniform float uProg;uniform float uT;uniform vec2 uLuz;uniform float uVivo;',
    'void main(){',
    ' float passos=24.;',
    ' float n=floor(uProg*passos);',
    ' float k=clamp(n/(passos-1.),0.,1.);',
    ' float bloco=mix(46.,1.,pow(k,.5));',
    ' vec2 px=vUv*uRes;',
    ' vec2 cel=floor(px/bloco);',
    ' vec2 uvq=(cel+.5)*bloco/uRes;',
    ' vec2 uv=mix(uvq,vUv,step(bloco,1.6));',
    ' vec4 tex=texture2D(uTex,uv);',
    ' float a=tex.a;',
    ' vec3 img=tex.rgb/max(a,.001);',
    ' img=pow(img,vec3(.82))*vec3(1.14,1.05,.96);',
    ' float r=hash(cel+n*17.3);',
    ' vec3 lat=mix(vec3(.12,.03,.05),vec3(1.,.46,.18),pow(r,2.4));',
    ' lat=mix(lat,vec3(1.,.9,.7),step(.965,r));',
    ' float m=smoothstep(0.,1.,k*1.3-r*.3);',
    ' vec3 col=mix(lat,img,m);',
    ' float af=a*smoothstep(-.05,.22,k*1.25-r*.32+.04);',
    ' float e=texture2D(uTex,vUv+uLuz*.011).a;',
    ' float borda=clamp(a-e,0.,1.);',
    ' col+=vec3(1.,.56,.22)*borda*.7*uVivo;',
    ' float fx=vUv.y+vUv.x*.35;',
    ' float brilho=exp(-pow((fx-fract(uT*.07)*2.2+.4)*7.,2.))*.10*uVivo;',
    ' col+=vec3(1.,.82,.6)*brilho;',
    ' gl_FragColor=vec4(col*af,af);',
    '}'
  ].join('\n');

  var FRAG_ORBE = CAB + [
    'uniform vec2 uRes;uniform float uT;uniform float uE;uniform float uB;',
    'void main(){',
    ' vec2 p=(gl_FragCoord.xy/uRes-.5)*2.;',
    ' float r=length(p);',
    ' float z=sqrt(max(0.,1.-r*r));',
    ' vec2 s=p/(1.+z)*1.7;',
    ' float t=uT;',
    ' float f1=fbm(s*1.7+vec2(t,-t*.7));',
    ' float f2=fbm(s*2.6+f1*2.2+vec2(-t*1.3,t*.9)+3.);',
    ' vec3 vinho=vec3(.30,.04,.09);',
    ' vec3 brasa=vec3(1.,.40,.17);',
    ' vec3 ouro=vec3(.96,.76,.42);',
    ' vec3 creme=vec3(1.,.95,.84);',
    ' vec3 col=mix(vinho,brasa,smoothstep(.2,.75,f1));',
    ' col=mix(col,ouro,smoothstep(.38,.74,f2));',
    ' col=mix(col,creme,smoothstep(.70,.95,f2)*(.45+uB));',
    ' col*=.38+.72*z;',
    ' float fres=pow(1.-z,2.4);',
    ' col+=ouro*fres*(.65+uE*.5);',
    ' col*=1.+uB*.4;',
    ' float a=smoothstep(1.,.95,r);',
    ' gl_FragColor=vec4(col*a,a);',
    '}'
  ].join('\n');

  function programa(canvas, frag, opcoes) {
    var gl;
    try {
      gl = canvas.getContext('webgl', {
        alpha: !!opcoes.alfa, antialias: false, depth: false, stencil: false,
        premultipliedAlpha: true, powerPreference: 'low-power', preserveDrawingBuffer: false
      });
    } catch (e) { gl = null; }
    if (!gl) return null;

    function compilar(tipo, fonte) {
      var s = gl.createShader(tipo);
      gl.shaderSource(s, fonte); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('shader', gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    var v = compilar(gl.VERTEX_SHADER, VERT), f = compilar(gl.FRAGMENT_SHADER, frag);
    if (!v || !f) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('programa', gl.getProgramInfoLog(prog)); return null; }
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'aP');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DEPTH_TEST);
    if (opcoes.alfa) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); }

    var unis = {};
    var peca = {
      gl: gl, canvas: canvas, vivo: true, visivel: true,
      u: function (nome) { return unis[nome] || (unis[nome] = gl.getUniformLocation(prog, nome)); },
      tamanho: function (larg, alt) {
        larg = Math.max(2, Math.round(larg)); alt = Math.max(2, Math.round(alt));
        if (canvas.width !== larg || canvas.height !== alt) { canvas.width = larg; canvas.height = alt; }
        gl.viewport(0, 0, larg, alt);
      },
      desenhar: function () {
        if (opcoes.alfa) gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
    canvas.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); peca.vivo = false; if (opcoes.aoPerder) opcoes.aoPerder(); });
    return peca;
  }

  /* ---------- estado comum ---------- */

  var tempo = 0, ultimo = 0, quadroN = 0, rodando = false;
  var ponteiro = { x: .5, y: .5, ax: .5, ay: .5 };
  var humor = { x: .8, y: .62, z: 0, ax: .8, ay: .62, az: 1 };
  var aura = null, retrato = null, orbes = [];
  var auraVisivel = true;

  /* ---------- aura ---------- */

  /* sem WebGL, ou se a placa de vídeo derrubar o contexto: um canvas novo e vazio
     deixa aparecer o degradê fixo que o CSS guarda para este caso (.sem-webgl .aura) */
  function semAura(c) {
    raiz.classList.add('sem-webgl');
    aura = null;
    try { if (c.parentNode) c.parentNode.replaceChild(c.cloneNode(false), c); } catch (e) { /* fica o canvas antigo */ }
  }

  function montarAura() {
    var c = document.getElementById('aura');
    if (!c) return;
    aura = programa(c, FRAG_AURA, { alfa: false, aoPerder: function () { semAura(c); } });
    if (!aura) { semAura(c); return; }
    fx.webgl = true;
    medirAura();
  }

  /* com as animações pausadas a luz não desliza: vai direto para o tom da seção, em um quadro parado */
  function fixarHumor() {
    humor.x = humor.ax; humor.y = humor.ay; humor.z = humor.az;
    if (aura && aura.vivo) desenharAura();
  }

  function medirAura() {
    if (!aura) return;
    var w = window.innerWidth, h = window.innerHeight;
    var esc = Math.min(1, Math.sqrt(210000 / Math.max(1, w * h)));
    aura.tamanho(w * esc, h * esc);
    aura.gl.uniform2f(aura.u('uRes'), aura.canvas.width, aura.canvas.height);
  }

  function desenharAura() {
    var gl = aura.gl;
    gl.uniform1f(aura.u('uT'), tempo);
    gl.uniform2f(aura.u('uP'), ponteiro.x, ponteiro.y);
    gl.uniform3f(aura.u('uM'), humor.x, humor.y, humor.z);
    aura.desenhar();
  }

  function observarHumores() {
    var secoes = Array.prototype.slice.call(document.querySelectorAll('[data-aura]'));
    if (!secoes.length || !('IntersectionObserver' in window)) return;
    var alturas = new Map();
    var io = new IntersectionObserver(function (itens) {
      itens.forEach(function (it) { alturas.set(it.target, it.isIntersecting ? it.intersectionRect.height : 0); });
      var melhor = null, maior = 0;
      alturas.forEach(function (alt, el) { if (alt > maior) { maior = alt; melhor = el; } });
      auraVisivel = maior > 0;
      if (melhor) {
        var v = melhor.getAttribute('data-aura').split(',').map(Number);
        humor.ax = v[0]; humor.ay = v[1]; humor.az = v[2];
        if (fx.pausado) fixarHumor();
      }
    }, { threshold: [0, .1, .25, .4, .55, .7, .85, 1] });
    secoes.forEach(function (s) { io.observe(s); });
  }

  /* ---------- retrato ---------- */

  var ret = { prog: 0, inicio: 0, dur: 2300, revelando: false, pronto: false, visivel: true, passo: -1 };

  function montarRetrato() {
    var fig = document.getElementById('retrato');
    var c = document.getElementById('retrato-fx');
    var img = document.getElementById('retrato-img');
    if (!fig || !c || !img) return;

    function iniciar() {
      var p = programa(c, FRAG_RETRATO, { alfa: true, aoPerder: function () { fig.classList.remove('com-fx'); } });
      if (!p) return;
      var gl = p.gl;
      try {
        var tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1i(p.u('uTex'), 0);
      } catch (e) { console.warn('retrato', e); return; }
      retrato = p;
      medirRetrato();
      fig.classList.add('com-fx');
      desenharRetrato();
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (it) { ret.visivel = it[0].isIntersecting; }, { threshold: 0 }).observe(fig);
      }
      if (ret.pedido) fx.revelarRetrato();
    }

    if (img.complete && img.naturalWidth) iniciar();
    else img.addEventListener('load', iniciar, { once: true });
  }

  function medirRetrato() {
    if (!retrato) return;
    var r = retrato.canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    retrato.tamanho(r.width * dpr, r.height * dpr);
    retrato.gl.uniform2f(retrato.u('uRes'), retrato.canvas.width, retrato.canvas.height);
  }

  function desenharRetrato() {
    var gl = retrato.gl;
    gl.uniform1f(retrato.u('uProg'), ret.prog);
    gl.uniform1f(retrato.u('uT'), tempo);
    gl.uniform1f(retrato.u('uVivo'), ret.pronto ? 1 : 0);
    gl.uniform2f(retrato.u('uLuz'), (ponteiro.x - .62) * 1.6 + .25, (ponteiro.y - .45) * 1.2 + .3);
    retrato.desenhar();
  }

  function rotuloPasso(n) {
    if (n === ret.passo) return;
    ret.passo = n;
    var el = document.getElementById('retrato-passo');
    if (!el) return;
    /* a contagem só aparece enquanto a foto se forma; pronta, a placa volta a dizer onde o Matheus está */
    if (n >= 24) { el.textContent = 'Espírito Santo, Brasil'; el.parentNode.classList.add('feito'); }
    else el.textContent = 'retrato ' + (n < 10 ? '0' : '') + n + '/24';
  }

  fx.revelarRetrato = function () {
    ret.pedido = true;
    if (ret.revelando || ret.pronto) return;
    if (!retrato) { rotuloPasso(24); return; }
    /* com as animações pausadas a foto aparece pronta, sem ficar parada em mosaico */
    if (fx.pausado) { concluirRetrato(); return; }
    ret.revelando = true; ret.inicio = performance.now() + 450;
    /* rede de segurança: aba em segundo plano não roda quadros; termina mesmo assim */
    setTimeout(function () { if (!ret.pronto) concluirRetrato(); }, 5200);
  };

  function concluirRetrato() {
    ret.prog = 1; ret.pronto = true; ret.revelando = false; rotuloPasso(24);
    if (retrato && retrato.vivo) desenharRetrato();
  }

  /* ---------- orbes ---------- */

  function montarOrbe(id) {
    var c = document.getElementById(id);
    if (!c) return null;
    /* se o contexto cair, volta o degradê de CSS que o orbe tem por baixo */
    var p = programa(c, FRAG_ORBE, { alfa: true, aoPerder: function () { c.style.background = ''; } });
    var o = { p: p, e: .12, ae: .12, b: 0, fase: 0, visivel: false, estado: 'ocioso' };
    if (!p) return o;
    p.gl.uniform2f(p.u('uRes'), c.width, c.height);
    c.style.background = 'none';
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (it) { o.visivel = it[0].isIntersecting; }, { threshold: 0 }).observe(c);
    } else o.visivel = true;
    o.desenhar = function () {
      var gl = p.gl;
      gl.uniform1f(p.u('uT'), o.fase);
      gl.uniform1f(p.u('uE'), o.e);
      gl.uniform1f(p.u('uB'), o.b);
      p.desenhar();
    };
    o.desenhar();
    orbes.push(o);
    return o;
  }

  var orbeAgente = null;
  fx.orbe = function (estado) {
    if (!orbeAgente) return;
    orbeAgente.estado = estado;
    orbeAgente.ae = estado === 'pensando' ? 1 : estado === 'falando' ? .55 : .12;
  };
  fx.orbePulso = function () { if (orbeAgente) orbeAgente.b = Math.min(1, orbeAgente.b + .5); };

  /* ---------- laço ---------- */

  function simular(dt) {
    tempo += dt; quadroN++;
    var k = 1 - Math.exp(-dt * 3);
    ponteiro.x += (ponteiro.ax - ponteiro.x) * k; ponteiro.y += (ponteiro.ay - ponteiro.y) * k;
    var kh = 1 - Math.exp(-dt * 1.7);
    humor.x += (humor.ax - humor.x) * kh; humor.y += (humor.ay - humor.y) * kh; humor.z += (humor.az - humor.z) * kh;
    for (var i = 0; i < orbes.length; i++) {
      var o = orbes[i];
      o.e += (o.ae - o.e) * (1 - Math.exp(-dt * 4));
      o.b = o.estado === 'pensando' ? .22 + .22 * Math.sin(tempo * 6) : o.b * Math.exp(-dt * 5);
      o.fase += dt * (.14 + o.e * .75);
    }
  }

  function quadro(agora) {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    if (document.hidden) { ultimo = agora; return; }
    simular(Math.min(.05, Math.max(0, (agora - ultimo) / 1000))); ultimo = agora;

    if (aura && aura.vivo && auraVisivel && (quadroN & 1)) desenharAura();

    if (retrato && retrato.vivo) {
      if (ret.revelando) {
        var p = (agora - ret.inicio) / ret.dur;
        if (p >= 1) concluirRetrato();
        else { ret.prog = Math.max(0, p); rotuloPasso(Math.floor(ret.prog * 24)); if (ret.visivel) desenharRetrato(); }
      } else if (ret.pronto && ret.visivel && (quadroN & 1)) desenharRetrato();
    }

    for (var i = 0; i < orbes.length; i++) {
      var o = orbes[i];
      if (o.visivel && o.p && o.p.vivo) o.desenhar();
    }
  }

  function ligar() { if (rodando || fx.pausado) return; rodando = true; ultimo = performance.now(); requestAnimationFrame(quadro); }

  /* para conferir: avança a simulação alguns segundos de uma vez e desenha um quadro */
  fx.avancar = function (segundos, progRetrato) {
    for (var s = 0; s < (segundos || 1) * 30; s++) simular(1 / 30);
    if (typeof progRetrato === 'number') { ret.prog = progRetrato; ret.pronto = progRetrato >= 1; ret.revelando = false; rotuloPasso(Math.floor(Math.min(1, progRetrato) * 24)); }
    if (aura && aura.vivo) desenharAura();
    if (retrato && retrato.vivo) desenharRetrato();
    orbes.forEach(function (o) { if (o.p && o.p.vivo) o.desenhar(); });
    return { humor: [+humor.x.toFixed(2), +humor.y.toFixed(2), +humor.z.toFixed(2)], tempo: +tempo.toFixed(1) };
  };

  fx.pausar = function (sim) {
    fx.pausado = !!sim;
    /* pausar no meio da formação do retrato termina a foto na hora, em vez de deixar o mosaico pela metade */
    if (sim) { rodando = false; if (ret.revelando) concluirRetrato(); fixarHumor(); } else ligar();
  };

  /* custo de cada peça, em milissegundos por quadro (para conferir na máquina) */
  fx.medir = function (n) {
    n = n || 40;
    var saida = {};
    function tomar(nome, peca, fn) {
      if (!peca || !peca.vivo) return;
      var gl = peca.gl, px = new Uint8Array(4);
      fn(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      var t0 = performance.now();
      for (var i = 0; i < n; i++) { fn(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      saida[nome] = +((performance.now() - t0) / n).toFixed(2);
      saida[nome + '_px'] = peca.canvas.width + 'x' + peca.canvas.height;
    }
    tomar('aura', aura, desenharAura);
    tomar('retrato', retrato, desenharRetrato);
    orbes.forEach(function (o, i) { if (o.p) tomar('orbe' + i, o.p, o.desenhar); });
    return saida;
  };

  function iniciar() {
    montarAura();
    observarHumores();
    montarRetrato();
    orbeAgente = montarOrbe('orbe');
    montarOrbe('orbe-contato');

    window.addEventListener('pointermove', function (e) {
      ponteiro.ax = e.clientX / Math.max(1, window.innerWidth);
      ponteiro.ay = 1 - e.clientY / Math.max(1, window.innerHeight);
    }, { passive: true });

    var espera = 0;
    window.addEventListener('resize', function () {
      clearTimeout(espera);
      espera = setTimeout(function () {
        medirAura(); medirRetrato();
        /* mudar o tamanho apaga o desenho; com tudo pausado, ninguém redesenharia */
        if (aura && aura.vivo) desenharAura();
        if (retrato && retrato.vivo) desenharRetrato();
      }, 120);
    });

    ligar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
