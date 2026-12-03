// HUD em HTML sobre o canvas: status (vida/mana/XP/buffs), alvo, minimapa, atalhos, dicas, avisos.
import { DADOS } from '../sistemas/dados.js?v=20261203101428';
import { nomeClasse } from '../sistemas/racas.js?v=20261203101428';
import { xpNecessario } from '../sistemas/progressao.js?v=20261203101428';
import { daClasse, rank, custoMana } from '../sistemas/habilidades.js?v=20261203101428';
import { indiceDe } from '../sistemas/itens.js?v=20261203101428';
import { patenteDe } from '../sistemas/guerra.js?v=20261203101428';
import { ativas, progresso, txt } from '../sistemas/missoes.js?v=20261203101428';
const npcNome = (f, id) => { for (const mp of Object.values(DADOS.mapas)) { const n = mp.npcs?.find(x => x.id === id); if (n) return ((f.faccao === 'pacto' && n.pacto?.nome) || n.nome).split(',')[0]; } return 'o NPC'; };
import { horaJogo } from '../motor/tempo.js?v=20261203101428';

export function criarHud(mundo) {
  const raiz = document.getElementById('ui');
  raiz.innerHTML = `
    <div id="status" class="caixa"><div class="nome"></div><div class="sub"></div>
      <div class="barra vida"><i></i><span></span></div><div class="barra mana"><i></i><span></span></div>
      <div class="barra xp"><i></i><span></span></div><div id="buffs"></div></div>
    <div id="alvo" class="caixa"><div class="nome"></div><div class="barra vida"><i></i><span></span></div></div>
    <div id="guerra" class="caixa"></div>
    <div id="mapa" class="caixa"><canvas width="150" height="150"></canvas><div class="nome"></div></div>
    <div id="missoes" class="caixa"></div>
    <div id="atalhos" class="caixa vivo"></div>
    <div id="menuBt" class="caixa vivo">
      <button class="bt" data-p="ficha">Ficha<small>C</small></button><button class="bt" data-p="inventario">Mochila<small>I</small></button>
      <button class="bt" data-p="habilidades">Habilidades<small>K</small></button><button class="bt" data-p="talentos">Talentos<small>T</small></button><button class="bt" data-p="mundi">Mapa<small>M</small></button><button class="bt" data-p="pausa">Menu<small>Esc</small></button></div>
    <div id="dica"></div><div id="aviso"></div><div id="paineis"></div>`;
  const $ = s => raiz.querySelector(s);
  raiz.querySelectorAll('#menuBt button').forEach(b => b.onclick = () => mundo.paineis.alternar(b.dataset.p));
  const j = mundo.jogador, f = j.ficha, lista = daClasse(f.classe);

  const at = $('#atalhos');
  const slots = [
    { tecla: 'Mouse', nome: j.distancia ? 'Disparo' : 'Golpe', acao: null },
    ...lista.map((h, i) => ({ tecla: String(i + 2), nome: h.nome, h, acao: () => j.usarHabilidade(h.id) })),
    { tecla: 'Q', nome: 'Poção', acao: () => mundo.usarPocao() },
    { tecla: 'Espaço', nome: 'Esquiva', acao: () => j.esquivar() },
    { tecla: 'R', nome: 'Montaria', acao: () => mundo.montar() },
    { tecla: 'P', nome: 'Pet', acao: () => mundo.alternarPet() },
  ];
  at.innerHTML = slots.map((s, i) => `<div class="slot" data-i="${i}"><b>${s.tecla}</b>${s.nome}<div class="cd" style="display:none"></div></div>`).join('');
  slots.forEach((s, i) => { s.el = at.children[i]; s.cd = s.el.querySelector('.cd'); if (s.acao) s.el.onclick = s.acao; });

  const set = (sel, frac, txt) => { const b = $(sel); b.querySelector('i').style.width = Math.max(0, Math.min(1, frac)) * 100 + '%'; b.querySelector('span').textContent = txt; };
  const ctx = $('#mapa canvas').getContext('2d');
  let tm = 0;
  function atualizar() {
    const s = j.stats, need = xpNecessario(f.nivel);
    const hr = Math.floor(horaJogo()), mn = Math.floor((horaJogo() % 1) * 60);
    $('#status .nome').textContent = `${f.nome}  ·  Nível ${f.nivel}/${DADOS.dificuldade._curva.nivelMax}${f.nivel >= DADOS.dificuldade._curva.nivelMax ? ' (máximo)' : ''}`;
    $('#mapa .nome').textContent = `${mundo.mapa.nome} · ${String(hr).padStart(2, '0')}:${String(mn).padStart(2, '0')}${mundo.clima === 'chuva' ? ' · chuva' : mundo.clima === 'nevoa' ? ' · névoa' : ''}`;
    $('#status .sub').textContent = `${DADOS.racas[f.raca].nome} ${nomeClasse(f)}  ·  ${DADOS.faccoes[f.faccao].nome}  ·  ${patenteDe(f).nome}`;
    set('#status .vida', j.vida / s.vidaMax, `${Math.round(j.vida)} / ${s.vidaMax}`);
    set('#status .mana', j.mana / s.manaMax, `${Math.round(j.mana)} / ${s.manaMax}`);
    set('#status .xp', f.xp / need, '');
    $('#status .xp').title = `XP ${f.xp} / ${need}`;
    $('#buffs').textContent = Object.entries(j.buffs).map(([k, b]) => `${DADOS.habilidades[k]?.nome} ${Math.ceil(b.t)}s`).join('  ·  ');
    // alvo
    const a = mundo.alvoHud();
    const ea = $('#alvo');
    if (a && !a.morto) {
      ea.style.display = 'block'; ea.classList.toggle('chefe', !!a.def?.chefe);
      ea.querySelector('.nome').textContent = a.def?.soldado ? a.nome : `${a.nome}${a.nivel ? ' · nv ' + a.nivel : ''}`;
      const vm = a.def?.vidaMax || a.stats.vidaMax;
      set('#alvo .vida', a.vida / vm, `${Math.round(a.vida)} / ${vm}`);
    } else ea.style.display = 'none';
    // atalhos
    for (const sl of slots) {
      let rc = 0, ok = true, bloq = false;
      if (sl.h) { const r = rank(f, sl.h.id); bloq = !r; rc = j.recargasHab[sl.h.id] || 0; ok = r && j.mana >= custoMana(sl.h, r); }
      else if (sl.tecla === 'Espaço') rc = j.esquivaRec;
      else if (sl.tecla === 'R') bloq = !f.inventario.some(x => x && DADOS.itens[x.id].tipo === 'montaria');
      else if (sl.tecla === 'P') { bloq = !f.inventario.some(x => x?.id === 'filhote_raposa'); sl.el.classList.toggle('pronto', mundo.temPet?.()); }
      else if (sl.tecla === 'Q') { const i = indiceDe(f, 'pocao_vida_media') >= 0 ? indiceDe(f, 'pocao_vida_media') : indiceDe(f, 'pocao_vida_menor'); bloq = i < 0; }
      sl.el.classList.toggle('bloq', bloq); sl.el.classList.toggle('pronto', !bloq && ok && rc === 0);
      sl.cd.style.display = rc > 0 ? 'flex' : 'none'; sl.cd.textContent = rc >= 1 ? Math.ceil(rc) : rc > 0 ? rc.toFixed(1) : '';
    }
    $('#dica').textContent = mundo.dica() || '';
    const at = ativas(f), em = $('#missoes');
    em.style.display = at.length ? 'block' : 'none';
    if (at.length) em.innerHTML = '<div style="color:var(--ouro);font-size:13px">Missões</div>' + at.map(m => { const p = progresso(f, m); return `<b>${txt(f, m, 'nome')}</b><span class="${p >= m.qtd ? 'ok' : ''}">${m.tipo === 'falar' ? 'Fale com ' + npcNome(f, m.npc) : p >= m.qtd ? 'Concluída: volte a ' + npcNome(f, m.npc) : (m.tipo === 'coletar' ? 'Itens' : 'Abates') + ` ${p} / ${m.qtd}`}</span>`; }).join('');
    const g = mundo.placarGuerra?.();
    $('#guerra').style.display = g ? 'block' : 'none'; if (g) $('#guerra').innerHTML = g;
    // minimapa
    if ((tm += 1) % 2) return;
    const R = 55, c = 75, p = j.no.position;
    ctx.clearRect(0, 0, 150, 150);
    ctx.save(); ctx.beginPath(); ctx.arc(c, c, 74, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#26301f'; ctx.fillRect(0, 0, 150, 150);
    for (const pt of mundo.pontosMapa()) {
      const x = c + (pt.x - p.x) / R * 75, y = c - (pt.z - p.z) / R * 75;
      ctx.fillStyle = pt.cor; ctx.beginPath(); ctx.arc(x, y, pt.r || 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // jogador: triângulo na direção da câmera
    const ang = j.pivo.rotation.y;
    ctx.save(); ctx.translate(c, c); ctx.rotate(ang); ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4, 5); ctx.lineTo(-4, 5); ctx.fill(); ctx.restore();
  }
  let avisoT;
  const aviso = (txt, ms = 2500) => { const e = $('#aviso'); e.innerHTML = txt; e.style.opacity = 1; clearTimeout(avisoT); avisoT = setTimeout(() => (e.style.opacity = 0), ms); };
  return { atualizar, aviso, destruir: () => (raiz.innerHTML = '') };
}
