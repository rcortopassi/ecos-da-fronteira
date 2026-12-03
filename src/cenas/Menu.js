// Menu inicial e criação de personagem (HTML). Continuar carrega o save; Novo jogo abre a criação.
import { DADOS } from '../sistemas/dados.js?v=20261203101523';
import { derivados } from '../sistemas/atributos.js?v=20261203101523';
import { carregar } from '../sistemas/save.js?v=20261203101523';
import { musica, som } from '../motor/audio.js?v=20261203101523';
import { nomeClasse, descClasse } from '../sistemas/racas.js?v=20261203101523';
import { musicaDaRaca } from './Vitrine.js?v=20261203101523';

const DESCR = {
  humano: 'Versáteis e equilibrados.', silvano: 'Ágeis e ligados à magia da mata.', umbral: 'Velozes, nascidos na penumbra.', gigante: 'Fortes e duros como rocha.', anao: 'Baixos, largos e teimosos como a montanha.', feral: 'Ágeis e ferozes, meio fera.',
  lutador: 'Dano alto corpo a corpo.', guardiao: 'Aguenta o tranco e protege.', furtivo: 'Críticos, veneno e esquiva.', arqueiro: 'Dano à distância com flechas.', mago: 'Magia em área e controle.', curandeiro: 'Cura a si e castiga com luz.', runico: 'Espada pesada movida a runas mágicas.',
};

export function mostrarMenu({ aoNovo, aoContinuar, aoEscolher }) {
  const tela = document.createElement('div'); tela.id = 'menu'; document.body.appendChild(tela);
  const fechar = () => tela.remove();
  const save = carregar();
  musica('menu');

  function inicio() {
    musica('menu');
    aoEscolher?.(save?.ficha || f);
    tela.innerHTML = `<div class="capa"><h1>Ecos da Fronteira</h1><div class="lema">Duas facções, uma terra partida. Mire bem, desvie a tempo.</div>
      <div class="col">${save ? `<button class="bt" data-a="continuar">Continuar · ${esc(save.ficha.nome)}, nível ${save.ficha.nivel}</button>` : ''}
      <button class="bt" data-a="novo">Novo jogo</button>
      <small style="text-align:center;color:#888;margin-top:12px">Clique para ativar o som. O progresso é salvo neste navegador.</small></div></div>`;
    tela.querySelector('[data-a=novo]').onclick = () => { som('clique'); criacao(); };
    const c = tela.querySelector('[data-a=continuar]');
    if (c) c.onclick = () => { fechar(); aoContinuar(save); };
  }

  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const esc2 = esc;
  const f = { nome: '', faccao: 'aurora', raca: 'humano', classe: 'lutador', modo: 'normal', aparencia: '' };
  let confirmado = false;
  function criacao() {
    const racas = DADOS.faccoes[f.faccao].racas;
    if (!racas.includes(f.raca)) f.raca = racas[0];
    const classes = DADOS.racas[f.raca].classes;
    if (!classes.includes(f.classe)) f.classe = classes[0];
    const d = derivados({ ...f, nivel: 1 }), p = d.primarios;
    musica(musicaDaRaca(f.raca)); // cada raça tem seu tema na criação
    aoEscolher?.(f);
    const card = (grupo, id, titulo, txt) => `<div class="card ${f[grupo] === id ? 'sel' : ''}" data-g="${grupo}" data-v="${id}"><b>${titulo}</b>${txt}</div>`;
    const modos = Object.entries(DADOS.dificuldade).filter(([k]) => !k.startsWith('_'));
    tela.innerHTML = `<div class="caixa criar"><div class="titulo" style="font-size:22px">Novo personagem</div>
      <div style="margin-bottom:12px">Nome: <input id="nome" maxlength="16" value="${esc2(f.nome)}" placeholder="Seu nome"></div>
      <div class="titulo">Facção</div><div class="opcoes">${Object.entries(DADOS.faccoes).map(([k, v]) => card('faccao', k, v.nome, v.descricao)).join('')}</div>
      <div class="titulo">Raça</div><div class="opcoes">${racas.map(r => card('raca', r, DADOS.racas[r].nome, DADOS.racas[r].resumo)).join('')}</div>
      <div class="lore" style="font-size:12.5px;font-style:italic;color:#e9dcc0;line-height:1.55;margin:6px 0 10px;padding:8px 10px;border-left:3px solid ${DADOS.faccoes[f.faccao].cor};background:rgba(0,0,0,.25)">${esc(DADOS.racas[f.raca].lore)}</div>
      <div class="titulo">Classe</div><div class="opcoes">${classes.map(c => card('classe', c, nomeClasse({ raca: f.raca, classe: c }), descClasse(f.raca, c))).join('')}</div>
      <div class="titulo">Aparência</div><div class="opcoes">${card('aparencia', '', 'Clássica', 'Visual próprio da raça e da classe.')}${DADOS.personagens.filter(p => !p.faccao || p.faccao === f.faccao).map(p => card('aparencia', p.id, p.nome, 'Personagem anime (VRoid).')).join('')}</div>
      <div class="titulo">Dificuldade</div><div class="opcoes">${modos.map(([k, v]) => card('modo', k, v.nome, `XP ${v.xpMult}x · ${v.pontosAtributo} pts/nível${v.morteDefinitiva ? ' · morte definitiva' : ''}`)).join('')}</div>
      <div class="prev">Nível 1: Vida ${d.vidaMax} · Mana ${d.manaMax} · Ataque ${d.ataque} (${d.tipoDano}, alcance ${d.alcance > 5 ? 'longo' : 'curto'}) · Defesa ${d.defesa} · Crítico ${(d.critico * 100).toFixed(1)}%<br>
        FOR ${p.FOR} · DES ${p.DES} · VIT ${p.VIT} · INT ${p.INT} · SAB ${p.SAB} · SOR ${p.SOR}</div>
      <div style="display:flex;gap:10px;margin-top:14px"><button class="bt" data-a="voltar">Voltar</button><button class="bt" data-a="criar" style="flex:1">Começar a jornada</button></div>
      <div id="erro" style="color:#f88;margin-top:6px"></div></div>`;
    const nome = tela.querySelector('#nome');
    nome.oninput = () => (f.nome = nome.value);
    tela.querySelectorAll('.card').forEach(c => c.onclick = () => { f[c.dataset.g] = c.dataset.v; som('clique'); criacao(); });
    tela.querySelector('[data-a=voltar]').onclick = inicio;
    tela.querySelector('[data-a=criar]').onclick = () => {
      f.nome = nome.value.trim();
      if (!f.nome) { tela.querySelector('#erro').textContent = 'Escolha um nome.'; return; }
      if (save && !confirmado) { // confirmação na própria tela (confirm() não funciona em página publicada)
        confirmado = true;
        tela.querySelector('#erro').textContent = `Isto apaga o save de ${save.ficha.nome} (nível ${save.ficha.nivel}). Clique de novo em "Começar a jornada" para confirmar.`;
        return;
      }
      fechar(); aoNovo({ ...f });
    };
  }
  inicio();
}
