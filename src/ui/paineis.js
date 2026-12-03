// Painéis em HTML: ficha (C), mochila/equipamento (I; com o ferreiro, refino e gemas), habilidades (K),
// diálogo com NPC, loja, pausa (Esc) e fim de jogo.
import { DADOS } from '../sistemas/dados.js?v=20261203101523';
import { nomeClasse } from '../sistemas/racas.js?v=20261203101523';
import { PRIMARIOS } from '../sistemas/atributos.js?v=20261203101523';
import { xpNecessario, distribuirPonto, modo } from '../sistemas/progressao.js?v=20261203101523';
import { item, equipar, desequipar, usar, podeEquipar, bonusInstancia, nomeInstancia, comprar, vender, precoVenda } from '../sistemas/itens.js?v=20261203101523';
import { encaixes, infoRefino, tentarRefino, inserirGema, removerGemas, refinavel } from '../sistemas/refino.js?v=20261203101523';
import { daClasse, rank, custoMana, podeAprender, aprender } from '../sistemas/habilidades.js?v=20261203101523';
import { patenteDe, proximaPatente } from '../sistemas/guerra.js?v=20261203101523';
import { som, volumes, volumesAtuais } from '../motor/audio.js?v=20261203101523';
import { icone } from './icones.js?v=20261203101523';
import { pecasConjunto } from '../sistemas/itens.js?v=20261203101523';
import { receitas, podeCriar, criar, contar, nivelProf } from '../sistemas/profissoes.js?v=20261203101523';
import { livres as talLivres, pontosTotais, rankT, aprenderTalento } from '../sistemas/talentos.js?v=20261203101523';
import { lerOpcoes, salvarOpcoes, preset, telaCheia } from '../motor/opcoes.js?v=20261203101523';
import { doNpc, aceitar as aceitarMissao, entregar, progresso, txt } from '../sistemas/missoes.js?v=20261203101523';

const NOMES = { FOR: 'Força', DES: 'Destreza', VIT: 'Vitalidade', INT: 'Inteligência', SAB: 'Sabedoria', SOR: 'Sorte' };
const SLOTS = { arma: 'Arma', escudo: 'Escudo', elmo: 'Elmo', peitoral: 'Peitoral', calcas: 'Calças', luvas: 'Luvas', botas: 'Botas', anel: 'Anel', colar: 'Colar' };
const BONUS = { ataque: 'Ataque', defesa: 'Defesa', resistMagica: 'Res. mágica', acerto: 'Acerto', FOR: 'FOR', DES: 'DES', VIT: 'VIT', INT: 'INT', SAB: 'SAB', SOR: 'SOR' };
const pct = x => Math.round(x * 100) + '%';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function descrever(ficha, inst) {
  const def = item(inst.id), l = [nomeInstancia(inst) + (def.raridade !== 'comum' ? ` [${def.raridade}]` : '')];
  if (def.slot) l.push(`${SLOTS[def.slot]}${def.tipoArma && def.slot === 'arma' ? ' (' + def.tipoArma + ')' : ''} · nível ${def.nivelMin || 1}`);
  const b = def.slot ? bonusInstancia(inst) : def.bonus;
  if (b) l.push(Object.entries(b).map(([k, v]) => `${BONUS[k]} +${v}`).join('  '));
  if (def.slot && encaixes(def)) l.push(`Gemas ${inst.gemas?.length || 0}/${encaixes(def)}${inst.gemas?.length ? ': ' + inst.gemas.map(g => item(g).nome).join(', ') : ''}`);
  if (def.efeito) l.push(Object.entries(def.efeito).map(([k, v]) => `Recupera ${v} de ${k}`).join(', '));
  if (def.descricao) l.push(def.descricao);
  if (def.conjunto) { const cj = DADOS.itens._conjuntos[def.conjunto], n = pecasConjunto(ficha)[def.conjunto] || 0;
    l.push(`Conjunto ${cj.nome} (${n} equipadas): ` + Object.entries(cj.bonus).map(([k, b]) => `${k} peças ${Object.entries(b).map(([a, v]) => `${BONUS[a]} +${v}`).join(' ')}${n >= +k ? ' ✓' : ''}`).join(' · ')); }
  if (def.slot) { const r = podeEquipar(ficha, def); if (!r.ok) l.push('Não pode usar: ' + r.motivo); }
  l.push(`Venda: ${precoVenda(inst)} moedas`);
  return l.join('\n');
}

export function criarPaineis(mundo) {
  const host = document.getElementById('paineis');
  const j = mundo.jogador, f = j.ficha, cores = DADOS.itens._raridades;
  let atual = null, opts = {}, sel = null, modoInv = 'usar', msgInv = '';
  const el = document.createElement('div'); el.className = 'painel caixa vivo'; el.style.display = 'none'; host.appendChild(el);
  el.addEventListener('pointerdown', e => e.stopPropagation());

  function abrir(nome, o = {}) {
    if (atual !== nome || opts.npc !== o.npc) msgInv = ''; atual = nome; opts = o; sel = null;
    modoInv = o.ferreiro ? 'refinar' : o.loja ? 'vender' : 'usar';
    el.style.display = 'block'; render(); som('clique');
  }
  function fechar() { atual = null; el.style.display = 'none'; }
  function alternar(nome, o) { atual === nome ? fechar() : abrir(nome, o); }
  const pos = (centro, l, t) => { el.className = 'painel caixa vivo' + (centro ? ' centro' : ''); el.style.left = l || ''; el.style.top = t || ''; el.style.right = ''; };
  const fx = '<span class="fechar" data-a="fechar">×</span>';

  function render() {
    if (!atual) return;
    ({ ficha, inventario, habilidades, dialogo, loja, pausa, fim, talentos, mundi, criacao, cena, epilogo }[atual])();
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = ev => { ev.stopPropagation(); acao(b.dataset.a, b.dataset.v); });
    el.querySelectorAll('[data-h]').forEach(b => b.onmouseenter = () => { const i = el.querySelector('.info'); if (i) i.textContent = b.dataset.h; });
    el.querySelectorAll('select[data-op], input[type=checkbox][data-op]').forEach(c => c.onchange = () => {
      let o = lerOpcoes();
      if (c.dataset.op === 'qualidade') o = preset(c.value); else o[c.dataset.op] = c.checked;
      salvarOpcoes(o); mundo.aplicarOpcoes(o); render();
    });
    el.querySelectorAll('input[type=range]').forEach(r => r.oninput = () => { const v = volumesAtuais(); v[r.dataset.v] = +r.value; volumes(v.efeitos, v.musica); });
  }

  function ficha() {
    pos(false, '12px', '170px');
    const s = j.stats, p = patenteDe(f), prox = proximaPatente(f);
    el.innerHTML = fx + `<div class="titulo">${esc(f.nome)} · Nível ${f.nivel} (${modo(f).nome})</div>
      <div class="lin"><span>XP</span><span>${f.xp} / ${xpNecessario(f.nivel)}</span></div>
      <div class="lin"><span>Pontos livres</span><b style="color:#9be37a">${f.pontosLivres}</b></div>
      ${PRIMARIOS.map(a => `<div class="lin"><span>${NOMES[a]}</span><span>${s.primarios[a]}${f.pontos[a] ? ` <small style="color:#9be37a">(+${f.pontos[a]})</small>` : ''}
        ${f.pontosLivres > 0 ? `<button class="bt" data-a="ponto" data-v="${a}">+</button>` : ''}</span></div>`).join('')}
      <hr style="border-color:#333">
      <div class="lin"><span>Vida / Mana</span><span>${s.vidaMax} / ${s.manaMax}</span></div>
      <div class="lin"><span>Ataque (${s.tipoDano})</span><span>${s.ataque}</span></div>
      <div class="lin"><span>Defesa / Res. mágica</span><span>${s.defesa} / ${s.resistMagica}</span></div>
      <div class="lin"><span>Acerto / Esquiva</span><span>${s.acerto} / ${(s.esquiva * 100).toFixed(1)}%</span></div>
      <div class="lin"><span>Crítico</span><span>${(s.critico * 100).toFixed(1)}% (x${s.multCritico.toFixed(2)})</span></div>
      <hr style="border-color:#333">
      <div class="lin"><span>Patente</span><b style="color:var(--ouro)">${p.nome}</b></div>
      <div class="lin"><span>Abates na guerra</span><span>${f.abates || 0}${prox ? ` (próxima: ${prox.nome} em ${prox.abates})` : ''}</span></div>
      <div class="lin"><span>Moedas</span><span>${f.moedas}</span></div>`;
  }

  function inventario() {
    pos(false, 'auto', '90px'); el.style.right = '12px'; el.style.left = 'auto';
    const instSel = sel ? (sel.slot ? f.equip[sel.slot] : f.inventario[sel.inv]) : null;
    const modos = opts.ferreiro ? [['refinar', 'Refinar'], ['gemas', 'Gemas']] : opts.loja ? [['vender', 'Vender'], ['usar', 'Usar']] : [['usar', 'Usar / equipar']];
    let info = msgInv || ({ usar: 'Clique para equipar ou usar. Clique no equipado para tirar.', refinar: 'Escolha um equipamento para refinar.', gemas: 'Escolha um equipamento e depois clique numa gema.', vender: 'Clique num item para vender.' }[modoInv]);
    let acoes = '';
    if (instSel && modoInv === 'refinar') {
      const r = infoRefino(f, instSel);
      info = (msgInv ? msgInv + '\n\n' : '') + descrever(f, instSel) + (r.maximo ? '\n\nRefino máximo.' :
        `\n\nPara +${r.alvo}: chance ${pct(r.chance)} · custo ${r.custo} moedas + 1 ${item(DADOS.refino.pedra).nome} (tem ${r.pedras}).` +
        (r.perda ? ` Falha perde ${r.perda} nível(is). Proteções: ${r.protecoes}.` : ' Falha não perde nível.'));
      if (!r.maximo) acoes = `<button class="bt" data-a="refinar">Refinar</button> <button class="bt" data-a="refinarP" ${r.protecoes && r.perda ? '' : 'disabled'}>Com proteção</button>`;
    }
    if (instSel && modoInv === 'gemas') {
      info = (msgInv ? msgInv + '\n\n' : '') + descrever(f, instSel);
      if (instSel.gemas?.length) acoes = `<button class="bt" data-a="tirarGemas">Remover gemas (${DADOS.refino.custoRemoverGemas})</button>`;
    }
    el.innerHTML = fx + `<div class="titulo">${opts.ferreiro ? 'Forja de Tórin' : opts.loja ? 'Vender itens' : 'Mochila'} · <span style="color:#ffd23f">${f.moedas} moedas</span></div>
      <div style="margin-bottom:8px">${modos.map(([m, t]) => `<button class="bt ${modoInv === m ? 'ativo' : ''}" data-a="modo" data-v="${m}">${t}</button>`).join(' ')}</div>
      <div class="inv"><div>${DADOS.itens._slots.map(s => { const e = f.equip[s];
        return `<div class="eq ${sel?.slot === s ? 'sel' : ''}" data-a="slot" data-v="${s}" data-h="${esc(e ? descrever(f, e) : SLOTS[s] + ': vazio')}">${e ? `<img src="${icone(e.id)}" class="ico-p">` : ''}${SLOTS[s]}: <span style="color:${e ? cores[item(e.id).raridade] : '#777'}">${e ? esc(nomeInstancia(e)) : '-'}</span></div>`; }).join('')}</div>
      <div><div class="grade">${f.inventario.map((s, i) => `<div class="cel ${sel?.inv === i ? 'sel' : ''}" data-a="item" data-v="${i}" ${s ? `data-h="${esc(descrever(f, s))}"` : ''} style="color:${s ? cores[item(s.id).raridade] : '#555'}">${s ? `<img src="${icone(s.id)}" class="ico">${s.refino ? `<i class="ref">+${s.refino}</i>` : ''}${s.qtd > 1 ? `<b class="qtd">${s.qtd}</b>` : ''}` : ''}</div>`).join('')}</div>
      <div class="info">${esc(info)}</div><div style="margin-top:6px">${acoes}</div></div></div>`;
  }

  function habilidades() {
    pos(true);
    el.innerHTML = fx + `<div class="titulo">Habilidades de ${nomeClasse(f)} · pontos: ${f.pontosHabilidade}</div>` +
      daClasse(f.classe).map((h, i) => { const r = rank(f, h.id), p = podeAprender(f, h.id);
        return `<div class="hab"><div class="lin"><b style="color:var(--ouro)">[${i + 2}] ${h.nome} ${r ? '· nv ' + r : '<small>(não aprendida)</small>'}</b>
          <button class="bt" data-a="aprender" data-v="${h.id}" ${p.ok ? '' : 'disabled'}>${r ? 'Evoluir' : 'Aprender'}</button></div>
          <div>${h.descricao}</div><small style="color:var(--suave)">Mana ${custoMana(h, r)} · Recarga ${h.recarga}s · Requer nível ${h.nivelMin}${p.ok ? '' : ' · ' + p.motivo}</small></div>`; }).join('') +
      `<small style="color:var(--suave)">Habilidades de dano seguem a mira do mouse.</small>`;
  }

  function dialogo() {
    pos(true);
    const n = opts.npc;
    const bts = [];
    if (n.loja) bts.push('<button class="bt" data-a="abrirLoja">Ver mercadorias</button>');
    if (n.acao === 'refino') bts.push('<button class="bt" data-a="abrirForja">Refinar e encaixar gemas</button>');
    if (n.criacao) bts.push(`<button class="bt" data-a="abrirCriacao" data-v="${n.criacao}">${n.criacao === 'forja' ? 'Forjar' : 'Preparar poções'}</button>`);
    let extra = '';
    if (n.acao === 'patente') { const p = patenteDe(f), prox = proximaPatente(f); extra = `<p>Sua patente: <b style="color:var(--ouro)">${p.nome}</b> · ${f.abates || 0} abates.${prox ? ` Faltam ${prox.abates - (f.abates || 0)} para ${prox.nome}.` : ' Você chegou ao topo.'}</p>`; }
    const ms = doNpc(f, n.id);
    const htmlM = ms.length ? `<div class="titulo" style="font-size:14px;margin-top:6px">Missões</div>` + ms.map(({ m, sit }) => `<div class="hab"><div class="lin"><b style="color:${sit === 'pronta' ? '#9be37a' : 'var(--ouro)'}">${sit === 'pronta' ? '? ' : sit === 'disponivel' ? '! ' : ''}${esc(txt(f, m, 'nome'))}</b>
      ${sit === 'disponivel' ? `<button class="bt" data-a="aceitarM" data-v="${m.id}">Aceitar</button>` : sit === 'pronta' ? `<button class="bt" data-a="entregarM" data-v="${m.id}">${m.tipo === 'falar' ? 'Conversar' : 'Entregar'}</button>` : sit === 'ativa' ? `<small>${progresso(f, m)} / ${m.qtd}</small>` : `<small>nível ${m.nivel}</small>`}</div>
      <div style="font-size:12.5px${m.historia ? ';font-style:italic;color:#f1e3c0' : ''}">${esc(txt(f, m, 'texto'))}</div><small style="color:var(--suave)">Recompensa: ${m.recompensa.xp} XP${m.recompensa.moedas ? ' · ' + m.recompensa.moedas + ' moedas' : ''}${(m.recompensa.itens || []).map(([i, q]) => ' · ' + (q > 1 ? q + 'x ' : '') + item(i).nome).join('')}</small></div>`).join('') : '';
    el.innerHTML = fx + `<div class="titulo">${esc(n.nome)}</div><div class="npcfala">"${esc(n.fala)}"</div>${extra}${htmlM}<div style="margin-top:8px">${bts.join(' ')} <button class="bt" data-a="fechar">Até logo</button></div><div style="color:#9be37a;margin-top:6px">${esc(msgInv)}</div>`;
  }

  function loja() {
    pos(true);
    const n = opts.npc;
    el.innerHTML = fx + `<div class="titulo">${esc(n.nome)} · <span style="color:#ffd23f">${f.moedas} moedas</span></div>
      <div class="loja"><div>${n.loja.map(id => { const d = item(id);
        return `<div class="lin" data-h="${esc(descrever(f, { id, qtd: 1 }))}"><span style="color:${cores[d.raridade]}"><img src="${icone(id)}" class="ico-p">${d.nome}</span><span>${d.preco} <button class="bt" data-a="comprar" data-v="${id}" ${f.moedas >= d.preco ? '' : 'disabled'}>Comprar</button></span></div>`; }).join('')}</div>
      <div><div class="info" style="min-height:140px">Passe o mouse para ver detalhes.</div><div style="margin-top:8px"><button class="bt" data-a="abrirVenda">Vender meus itens</button></div>
      <div style="margin-top:6px;color:${'#e88'}">${esc(msgInv)}</div></div></div>`;
  }

  function pausa() {
    pos(true);
    const v = volumesAtuais();
    el.innerHTML = fx + `<div class="titulo">Jogo pausado</div>
      <div class="lin"><span>Efeitos</span><input type="range" min="0" max="1" step="0.05" value="${v.efeitos}" data-v="efeitos"></div>
      <div class="lin"><span>Música</span><input type="range" min="0" max="1" step="0.05" value="${v.musica}" data-v="musica"></div>
      <div class="lin"><span>Gráficos</span><select data-op="qualidade">${['alta', 'media', 'baixa'].map(q => `<option value="${q}" ${lerOpcoes().qualidade === q ? 'selected' : ''}>${{ alta: 'Alta', media: 'Média', baixa: 'Baixa' }[q]}</option>`).join('')}</select></div>
      <div class="lin"><label><input type="checkbox" data-op="sombras" ${lerOpcoes().sombras ? 'checked' : ''}> Sombras</label><label><input type="checkbox" data-op="grama" ${lerOpcoes().grama ? 'checked' : ''}> Grama</label><label><input type="checkbox" data-op="brilho" ${lerOpcoes().brilho ? 'checked' : ''}> Brilho</label></div>
      <div class="lin"><span>Tela cheia</span><button class="bt" data-a="telaCheia">Alternar</button></div>
      <div style="margin:10px 0;font-size:12px;color:var(--suave);line-height:1.6">WASD move · setas giram a câmera · mouse mira · botão esquerdo ataca · arrastar com botão direito (ou Ctrl + clique, ou dois dedos para os lados no trackpad) gira a câmera · roda ou pinça dá zoom · Espaço esquiva · 2, 3, 4 habilidades · Q poção · R montaria · P pet · E fala com NPC ou coleta · T talentos · M mapa · gamepad: analógicos, RT ataca, A esquiva, X/Y/B habilidades · C ficha · I mochila · K habilidades</div>
      <div style="display:flex;gap:8px"><button class="bt" data-a="fechar">Continuar</button><button class="bt" data-a="salvar">Salvar</button><button class="bt" data-a="sair">Salvar e sair ao menu</button></div>`;
  }

  function talentos() {
    pos(true);
    el.innerHTML = fx + `<div class="titulo">Talentos · pontos livres: ${talLivres(f)} de ${pontosTotais(f)}</div>
      <small style="color:var(--suave)">Você ganha 1 ponto por nível a partir do nível 5.</small>` +
      DADOS.talentos.map(t => `<div class="hab"><div class="lin"><b style="color:var(--ouro)">${t.nome} · ${rankT(f, t.id)}/${t.max}</b>
        <button class="bt" data-a="talento" data-v="${t.id}" ${talLivres(f) > 0 && rankT(f, t.id) < t.max ? '' : 'disabled'}>+</button></div><div>${t.descricao}</div></div>`).join('') +
      `<div style="color:#e88">${esc(msgInv)}</div>`;
  }
  function mundi() {
    pos(true);
    const atualM = mundo.mapaId;
    el.innerHTML = fx + `<div class="titulo">Mapa do mundo · viagem rápida (25 moedas)</div>
      <svg viewBox="0 0 320 170" style="width:100%;max-width:420px;display:block;margin:4px auto 10px;background:#1b2216;border-radius:6px">
        ${[['vila', 160, 140], ['campos', 160, 95], ['bosque', 255, 70], ['ruinas', 290, 20], ['fronteira', 60, 60]].map(([id, x, y]) => `<circle cx="${x}" cy="${y}" r="${id === atualM ? 9 : 6}" fill="${(f.descobertos || []).includes(id) ? '#e8c45a' : '#555'}"/><text x="${x}" y="${y + 20}" fill="#ddd" font-size="10" text-anchor="middle">${esc(DADOS.mapas[id].nome)}</text>`).join('')}
        <path d="M160 140 L160 95 L255 70 L290 20 M160 95 L60 60" stroke="#8a7a50" stroke-dasharray="4 4" fill="none"/></svg>` +
      Object.entries(DADOS.mapas).map(([id, m]) => { const visto = (f.descobertos || []).includes(id);
        return `<div class="lin"><span>${id === atualM ? '● ' : ''}<b>${esc(m.nome)}</b> <small style="color:var(--suave)">nível ${m.nivel || '-'}${visto ? '' : ' · não descoberto'}</small></span>
          <button class="bt" data-a="viajar" data-v="${id}" ${visto && id !== atualM ? '' : 'disabled'}>Viajar</button></div>`; }).join('') +
      `<div style="color:#e88;margin-top:6px">${esc(msgInv)}</div><small style="color:var(--suave)">Mapas são descobertos ao entrar pelos portais.</small>`;
  }
  function criacao() {
    pos(true);
    const est = opts.estacao;
    el.innerHTML = fx + `<div class="titulo">${est === 'forja' ? 'Forja' : 'Alquimia'} · nível de criação ${nivelProf(f, 'criacao')} · coleta ${nivelProf(f, 'coleta')} · <span style="color:#ffd23f">${f.moedas} moedas</span></div>` +
      receitas(est).map(rc => `<div class="hab"><div class="lin"><span><img src="${icone(rc.item)}" class="ico-p"><b style="color:${cores[item(rc.item).raridade]}">${rc.qtd > 1 ? rc.qtd + 'x ' : ''}${item(rc.item).nome}</b></span>
        <button class="bt" data-a="criar" data-v="${rc.id}" ${podeCriar(f, rc) ? '' : 'disabled'}>Criar</button></div>
        <small>${rc.ingredientes.map(([id, q]) => `<span style="color:${contar(f, id) >= q ? '#9be37a' : '#e88'}">${item(id).nome} ${contar(f, id)}/${q}</span>`).join(' · ')} · ${rc.moedas} moedas</small></div>`).join('') +
      `<div style="color:#9be37a">${esc(msgInv)}</div><small style="color:var(--suave)">Minério e ervas se coletam nos mapas com a tecla E.</small>`;
  }

  function cena() { // conclusão de capítulo da história
    pos(true); const r = opts.cena;
    el.innerHTML = `<div class="titulo">${esc(r.titulo)}</div><div class="npcfala" style="font-style:italic;line-height:1.6;max-width:560px">${esc(r.conclusao)}</div><small style="color:#9be37a">${esc(r.texto)}</small><div style="margin-top:10px"><button class="bt" data-a="fechar">Continuar</button></div>`;
  }
  function epilogo() {
    pos(true); const r = opts.cena;
    el.innerHTML = `<div class="titulo" style="font-size:22px">${esc(r.titulo)}</div><div class="npcfala" style="font-style:italic;line-height:1.7;max-width:600px">${esc(r.conclusao)}</div>
      <div class="titulo" style="text-align:center;font-size:26px;margin:14px 0 4px">Fim</div><p style="text-align:center">Obrigado por jogar Ecos da Fronteira. O mundo continua aberto: suba até o nível ${DADOS.dificuldade._curva.nivelMax} e domine a Fronteira.</p>
      <div style="text-align:center"><button class="bt" data-a="fechar">Continuar jogando</button></div>`;
  }

  function fim() {
    pos(true);
    el.innerHTML = `<div class="titulo" style="color:#ff6060">Morte definitiva</div><p>${esc(f.nome)} caiu no nível ${f.nivel}. No modo Extremo não há volta: o save foi apagado.</p><button class="bt" data-a="menu">Voltar ao menu</button>`;
  }

  function acao(a, v) {
    const inst = () => sel ? (sel.slot ? f.equip[sel.slot] : f.inventario[sel.inv]) : null;
    const pronto = () => { j.recalcular(); mundo.aoMudar(); };
    switch (a) {
      case 'fechar': fechar(); return;
      case 'ponto': if (distribuirPonto(f, v)) pronto(); break;
      case 'aprender': aprender(f, v); som('clique'); break;
      case 'modo': modoInv = v; sel = null; msgInv = ''; break;
      case 'slot':
        msgInv = '';
        if (modoInv === 'usar') { if (desequipar(f, v)) pronto(); }
        else if (modoInv !== 'vender' && f.equip[v]) sel = { slot: v };
        break;
      case 'item': {
        const i = +v, s = f.inventario[i]; if (!s) break;
        const d = item(s.id); msgInv = '';
        if (modoInv === 'usar') {
          if (d.tipo === 'consumivel') { if (usar(f, i, j)) { som('cura'); pronto(); } }
          else if (d.slot) { const r = equipar(f, i); if (r.ok) { som('item'); pronto(); } else msgInv = r.motivo; }
        } else if (modoInv === 'vender') { const r = vender(f, i); if (r.ok) { som('moeda'); msgInv = `Vendido por ${r.valor} moedas.`; } }
        else if (modoInv === 'gemas' && d.tipo === 'gema' && inst()) { const r = inserirGema(f, inst(), i); if (r.ok) { som('item'); pronto(); } else msgInv = r.motivo; }
        else if (refinavel(s)) sel = { inv: i };
        break;
      }
      case 'refinar': case 'refinarP': {
        const r = tentarRefino(f, inst(), a === 'refinarP');
        if (!r.ok) msgInv = r.motivo;
        else { msgInv = r.sucesso ? `Sucesso! Agora +${r.nivel}.` : r.protegido ? 'Falhou, mas a proteção segurou o nível.' : r.perdeu ? `Falhou: caiu para +${r.nivel}.` : 'Falhou, sem perda.'; som(r.sucesso ? 'refino_ok' : 'refino_falha'); pronto(); }
        break;
      }
      case 'tirarGemas': { const r = removerGemas(f, inst()); msgInv = r.ok ? 'Gemas devolvidas à mochila.' : r.motivo; if (r.ok) pronto(); break; }
      case 'talento': { const rr = aprenderTalento(f, v); msgInv = rr.ok ? '' : rr.motivo; if (rr.ok) { som('item'); pronto(); } break; }
      case 'viajar': { msgInv = mundo.viajar(v) || ''; if (!msgInv) return; break; }
      case 'criar': { const rr = criar(f, v); msgInv = rr.ok ? rr.texto : rr.motivo; if (rr.ok) som('refino_ok'); break; }
      case 'abrirCriacao': abrir('criacao', { estacao: v }); return;
      case 'telaCheia': telaCheia(); return;
      case 'abrirLoja': abrir('loja', { npc: opts.npc }); return;
      case 'abrirForja': abrir('inventario', { ferreiro: true }); return;
      case 'abrirVenda': abrir('inventario', { loja: true, npc: opts.npc }); return;
      case 'comprar': { const r = comprar(f, v); msgInv = r.ok ? '' : r.motivo; if (r.ok) som('moeda'); break; }
      case 'aceitarM': aceitarMissao(f, v); som('item'); msgInv = 'Missão aceita.'; break;
      case 'entregarM': { const r = entregar(f, v, xp => j.darXp(xp)); msgInv = r.ok ? 'Missão concluída! ' + r.texto : r.motivo; if (r.ok) { som('nivel'); j.recalcular(); if (r.conclusao) { opts = { ...opts, cena: r }; atual = r.fim ? 'epilogo' : 'cena'; } } break; }
      case 'salvar': mundo.salvar(); mundo.hud.aviso('Jogo salvo'); fechar(); return;
      case 'sair': mundo.salvar(); mundo.sairAoMenu(); return;
      case 'menu': mundo.sairAoMenu(); return;
    }
    mundo.aoMudar(); render();
  }
  return { abrir, fechar, alternar, aberto: () => atual, atualizar: () => { if (atual && atual !== 'pausa' && atual !== 'dialogo' && !el.matches(':hover')) render(); } };
}
