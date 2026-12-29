// Repete na página a sessão gravada em pagina/gravacao.json. Nada aqui inventa resposta do servidor.
(async () => {
  const el = (id) => document.getElementById(id);
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  let gravacao;
  try { gravacao = await (await fetch('pagina/gravacao.json')).json(); }
  catch { el('aviso').textContent = 'A gravação não carregou. Recarregue a página.'; return; }

  const portas = Object.fromEntries([...el('portas').children].map((li) => [li.dataset.porta, li]));
  const padrao = Object.fromEntries(Object.entries(portas).map(([k, li]) => [k, li.querySelector('p').textContent]));
  const porta = (nome, estado, texto) => { portas[nome].dataset.estado = estado; portas[nome].querySelector('p').textContent = texto; };
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  let numero = 0, ocupada = false;

  function anotar(linha) {
    numero += 1;
    const tr = el('diario').tBodies[0].insertRow(0);
    [numero, linha.camera, linha.motivo, linha.fim].forEach((v, i) => { const td = tr.insertCell(); td.textContent = v; if (i === 3 && linha.fim !== 'mostrada') td.className = 'nao'; });
    el('diario').hidden = false;
    return numero;
  }

  function perguntarPessoa(texto) {
    el('pede-texto').textContent = texto;
    el('pede').hidden = false;
    el('sim').focus();
    return new Promise((resolve) => {
      const fim = (v) => () => { el('pede').hidden = true; el('sim').onclick = el('nao').onclick = null; resolve(v); };
      el('sim').onclick = fim(true); el('nao').onclick = fim(false);
    });
  }

  async function olhar(cena, botao) {
    if (ocupada) return;
    ocupada = true;
    for (const b of el('perguntas').children) { b.disabled = b !== botao; b.setAttribute('aria-pressed', b === botao); }
    for (const k in portas) { delete portas[k].dataset.estado; portas[k].querySelector('p').textContent = padrao[k]; }
    el('claude').hidden = true; el('pede').hidden = true;
    el('imagem').hidden = true; el('aviso').hidden = false; el('aviso').textContent = 'Nenhuma imagem saiu ainda desta olhada.';
    el('voce').textContent = cena.pergunta; el('voce').hidden = false;
    const camera = cena.dados.camera || 'todas as câmeras comuns';
    el('legenda').textContent = `O Claude pediu: ${cena.ferramenta} (${camera}). Motivo: ${cena.dados.motivo}.`;

    await espera(calma);
    porta('limite', 'passou', 'Dentro do horário e do limite de olhadas.');
    await espera(calma);
    let autorizou = true;
    if (cena.pergunta_a_pessoa) {
      porta('pessoa', 'espera', 'Câmera reservada. O programa está perguntando a você.');
      autorizou = await perguntarPessoa(cena.pergunta_a_pessoa);
      porta('pessoa', autorizou ? 'passou' : 'parou', autorizou ? 'Você autorizou esta olhada.' : 'Você não autorizou.');
    } else {
      porta('pessoa', 'passou', cena.ferramenta === 'olhar_todas' ? 'A câmera reservada ficou de fora da ronda.' : 'Câmera comum: não precisa perguntar.');
    }
    await espera(calma);

    if (!autorizou) {
      porta('protecao', 'parou', 'Nenhuma imagem foi pedida à câmera.');
      const n = anotar(cena.recusada.linha);
      porta('diario', 'passou', `Anotada como recusada: nº ${n}.`);
      el('imagem').hidden = true; el('aviso').hidden = false; el('aviso').textContent = 'Nada foi mostrado.';
      el('claude').textContent = cena.recusada.resposta;
    } else {
      const lista = cena.conta.cameras || [cena.conta];
      const rostos = lista.reduce((s, c) => s + c.rostos_borrados, 0), zonas = lista.reduce((s, c) => s + c.zonas_tapadas, 0);
      const tapou = [rostos && plural(rostos, 'rosto quadriculado', 'rostos quadriculados'), zonas && plural(zonas, 'zona tapada', 'zonas tapadas')].filter(Boolean);
      porta('protecao', 'passou', (tapou.length ? tapou.join(', ') : 'Nada para tapar nesta cena') + '. Imagem menor.');
      await espera(calma);
      const ns = cena.linhas.map(anotar);
      porta('diario', 'passou', `Anotada: nº ${ns.join(' e ')}.`);
      const img = el('imagem');
      img.src = cena.imagem; img.alt = `O que o Claude recebeu. ${cena.resposta}`; img.hidden = false; el('aviso').hidden = true;
      if (cena.conta.mudou_pct !== undefined) el('legenda').textContent += ` O programa mediu: ${String(cena.conta.mudou_pct).replace('.', ',')}% da imagem mudou.`;
      el('claude').textContent = cena.resposta;
    }
    el('claude').hidden = false;
    for (const b of el('perguntas').children) b.disabled = false;
    ocupada = false;
  }

  for (const cena of gravacao.cenas) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = cena.pergunta; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => olhar(cena, b));
    el('perguntas').append(b);
  }
})();
