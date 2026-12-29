/* mcp-tray · a página repete pedidos gravados do servidor (pagina/gravar.py) e deixa o visitante decidir */
const $ = (s) => document.querySelector(s), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const espera = (ms) => new Promise((r) => setTimeout(r, calmo ? 20 : ms));
const cenas = await fetch('pagina/gravacao.json').then((r) => r.json());
let vez = 0, numero = 0;

const FERRAMENTA = { buscar_produtos: 'procurou o produto', ver_pedido: 'abriu o pedido', mudar_preco: 'pediu pra mudar o preço', mudar_situacao: 'pediu pra mudar a situação' };
const cria = (tag, classe, texto) => Object.assign(document.createElement(tag), { className: classe || '', textContent: texto || '' });

function diz(quem, texto) {
  const li = cria('li', quem, texto); $('#conversa').append(li); return li;
}
function chamada(p, resposta) {
  const li = cria('li', 'servidor'), d = document.createElement('details'), s = document.createElement('summary'), pre = document.createElement('pre');
  s.append('A IA ', FERRAMENTA[p.ferramenta], ' ', cria('b', '', p.ferramenta));
  pre.textContent = `pedido ${JSON.stringify(p.dados, null, 1)}\n\nresposta ${typeof resposta === 'string' ? resposta : JSON.stringify(resposta, null, 1)}`;
  d.append(s, pre); li.append(d); $('#conversa').append(li);
}
function requisicao(linhas, estado) {
  $('#papel').dataset.estado = estado; $('#marca').hidden = true; $('#acoes').hidden = estado !== 'esperando';
  if (!linhas) { $('#corpo').replaceChildren(cria('p', 'espera', 'Nada na mesa. Quando a IA pedir uma mudança, a requisição aparece aqui.')); $('#numero').textContent = ''; return; }
  numero++; $('#numero').textContent = `nº ${String(numero).padStart(3, '0')}`;
  const dl = document.createElement('dl');
  for (const [nome, valor, antes] of linhas) {
    const div = document.createElement('div'), dt = cria('dt', '', nome), dd = cria('dd', antes ? 'valor' : '');
    if (antes) dd.append(cria('s', '', antes), cria('span', '', valor)); else dd.textContent = valor;
    div.append(dt, dd); dl.append(div);
  }
  $('#corpo').replaceChildren(dl);
}
/* a pergunta do servidor tem três linhas: o alvo, a mudança e o motivo */
function lerPergunta(t) {
  const [alvo, mudanca, motivo] = t.split('\n'), [campo, valores] = mudanca.split(': '), [antes, depois] = valores.split(' → ');
  return [['Onde', alvo], [campo, depois, antes], ['Motivo que a IA deu', motivo.split(': ').slice(1).join(': ')]];
}

async function carimbar(texto, nao) {
  const c = $('#carimbo'), papel = $('#papel'), caixa = $('#caixa'), m = $('#marca');
  $('#borracha').setAttribute('fill', nao ? '#8d1720' : '#2c1a86');
  m.textContent = texto; m.className = nao ? 'marca nao' : 'marca';
  if (!calmo && c.animate) {
    const x = papel.clientWidth - 26 - 75 - (caixa.offsetLeft + caixa.clientWidth / 2), y = 250 + caixa.offsetTop + caixa.clientHeight / 2 - 150;
    const vai = [{ transform: 'translate(40px,0) rotate(14deg)', opacity: 0 }, { transform: `translate(${-x + 26}px,${y - 120}px) rotate(8deg)`, opacity: 1, offset: .55 }, { transform: `translate(${-x}px,${y}px) rotate(0)`, opacity: 1 }];
    await c.animate(vai, { duration: 620, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' }).finished;
    papel.classList.add('treme'); setTimeout(() => papel.classList.remove('treme'), 170); m.hidden = false;
    await espera(170);
    c.animate([{ transform: `translate(${-x}px,${y}px)`, opacity: 1 }, { transform: `translate(${-x + 60}px,${y - 200}px) rotate(12deg)`, opacity: 0 }], { duration: 380, easing: 'ease-out', fill: 'forwards' });
  } else m.hidden = false;
}
function anota(d) {
  const nada = $('#diario .nada'); if (nada) nada.remove();
  const tr = document.createElement('tr'); for (const v of [d.nome, d.antes, d.depois, d.motivo, d.explica && d.fim !== 'feita' ? `${d.fim}, ${d.explica}` : d.fim]) tr.append(cria('td', '', v));
  $('#diario').prepend(tr);
}

async function rodar(cena, botao) {
  const minha = ++vez, valida = () => minha === vez;
  document.querySelectorAll('#escolhas button').forEach((b) => b.setAttribute('aria-pressed', b === botao));
  $('#conversa').replaceChildren(); requisicao(null, 'vazia');
  diz('pessoa', cena.pessoa); await espera(700);
  for (const p of cena.passos) {
    if (!valida()) return;
    if (!p.pergunta) {
      chamada(p, p.resposta); await espera(800); if (!valida()) return;
      if (p.erro) {
        const alvo = cena.passos[0].resposta.produtos[0], antes = `R$ ${alvo.preco.toFixed(2).replace('.', ',')}`, depois = `R$ ${p.dados.preco.toFixed(2).replace('.', ',')}`, porque = p.resposta.match(/loja: (.+?)\. Nada/)[1];
        requisicao([['Onde', alvo.nome], ['Preço', depois, antes], ['Por que parou', `No limite da loja: ${porque}`]], 'barrada'); await espera(500); if (!valida()) return;
        await carimbar('Barrada', true); anota({ nome: alvo.nome, antes, depois, motivo: p.dados.motivo, fim: 'barrada', explica: porque });
      }
      continue;
    }
    requisicao(lerPergunta(p.pergunta), 'esperando');
    $('#papel').scrollIntoView?.({ block: 'nearest', behavior: calmo ? 'auto' : 'smooth' });
    const sim = await new Promise((r) => { $('#sim').onclick = () => r(true); $('#nao').onclick = () => r(false); cena.larga = () => r(null); });
    if (!valida() || sim === null) return;
    $('#acoes').hidden = true; $('#papel').dataset.estado = sim ? 'autorizada' : 'recusada';
    await carimbar(sim ? 'Autorizado' : 'Não autorizado', !sim); if (!valida()) return;
    const resposta = sim ? p.resposta : cena.recusa;
    anota(resposta); await espera(350); chamada(p, resposta); await espera(500); if (!valida()) return;
    diz('ia', sim ? cena.sim : cena.nao); return;
  }
  if (valida()) diz('ia', cena.barrada || cena.fim);
}

$('#escolhas').append(...cenas.map((c) => { const b = cria('button', '', c.botao); b.type = 'button'; b.setAttribute('aria-pressed', false); b.onclick = () => { cenas.forEach((x) => x.larga?.()); rodar(c, b); }; return b; }));
$('#copiar').onclick = async (e) => { try { await navigator.clipboard.writeText($('#instala').textContent); e.target.textContent = 'Copiado'; } catch { getSelection().selectAllChildren($('#instala')); e.target.textContent = 'Selecionado, agora copie'; } setTimeout(() => { e.target.textContent = 'Copiar os comandos'; }, 2200); };
requisicao(null, 'vazia'); document.documentElement.dataset.pronto = 1;
rodar(cenas[0], $('#escolhas button'));
