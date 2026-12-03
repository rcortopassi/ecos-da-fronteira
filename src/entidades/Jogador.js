// Jogador com combate de ação: mira pelo cursor, golpe corpo a corpo em arco à frente (acerta quem
// estiver dentro no impacto), projétil em linha reta para classes à distância (pode errar),
// rolamento de esquiva com invulnerabilidade (Espaço). Também: atributos, XP, buffs, habilidades.
import { alturaEm, naAgua, aguaEm, margemProxima } from '../motor/terreno.js?v=20261203100021';
import { visualMx } from '../sistemas/racas.js?v=20261203100021';
import { derivados } from '../sistemas/atributos.js?v=20261203100021';
import { DADOS } from '../sistemas/dados.js?v=20261203100021';
import { calcularGolpe, aplicarDano } from '../sistemas/combate.js?v=20261203100021';
import { dispararReto } from './Projetil.js?v=20261203100021';
import { prepararInventario, bonusEquip } from '../sistemas/itens.js?v=20261203100021';
import { bonusPatente } from '../sistemas/guerra.js?v=20261203100021';
import { aplicarTalentos } from '../sistemas/talentos.js?v=20261203100021';
import { prepararFicha, xpDoMob, ganharXp, penalidadeMorte, modo } from '../sistemas/progressao.js?v=20261203100021';
import { textoFlutuante, barraVida } from '../ui/textoFlutuante.js?v=20261203100021';
import { checar, lancar } from '../sistemas/habilidades.js?v=20261203100021';
import { som, vozDaClasse } from '../motor/audio.js?v=20261203100021';
import { animador, USADAS } from '../motor/modelos.js?v=20261203100021';
import { instanciarVrm } from '../motor/vrm.js?v=20261203100021';

const VEL_ANDAR = 2.2, VEL_CORRER = 6, GIRO = 14, RAIO = 0.45;
const ESQ_DUR = 0.35, ESQ_VEL = 15, ESQ_RECARGA = 1.0, ARCO = Math.PI / 3; // meio-ângulo do arco: 60°

const somar = (a, b) => { const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = (r[k] || 0) + v; return r; };

export async function criarJogador(cena, sombras, camera, entrada, obstaculos, ficha, mundo) {
  const pivo = new BABYLON.TransformNode('jogador', cena);
  prepararFicha(ficha); prepararInventario(ficha);
  const classe = DADOS.classes[ficha.classe];
  const distancia = classe.alcance > 5, magico = classe.tipoDano === 'magico';
  const j = { nome: ficha.nome || 'Você', no: pivo, pivo, ficha, classe, distancia, raio: RAIO, morto: false,
    alvo: null, recarga: 0, anim: null, estado: '', buffs: {}, recargasHab: {}, ultimoCombate: 0,
    esquivaT: 0, esquivaRec: 0, invulneravel: false, mundo };
  j.stats = aplicarTalentos(derivados(ficha, somar(bonusEquip(ficha), bonusPatente(ficha))), ficha);
  j.vida = ficha.vidaAtual ?? j.stats.vidaMax; j.mana = ficha.manaAtual ?? j.stats.manaMax;
  j.intervalo = distancia ? 0.8 : 0.65;
  j.inimigos = () => mundo.inimigosDoJogador();

  let an = null, modeloInst = null, nativas = [], armasVis = [], chaveArmas = '';
  try {
    const M = DADOS.modelos, cc = M.classes[ficha.classe], rc = M.racas[ficha.raca] || {};
    const cfg = { ...cc, escala: rc.escala, largura: rc.largura, tinta: rc.tinta || cc.tinta, capa: M.faccoes[ficha.faccao] };
    const vrm = ficha.aparencia && DADOS.personagens.find(p => p.id === ficha.aparencia);
    const mx = !vrm && visualMx(ficha.raca, ficha.classe);
    let m = null;
    if (mx) { try { m = await mundo.mixamo.instanciar(mx, sombras); an = animador(m.anims, mx.anim); } catch (e) { console.warn('Mixamo indisponível, usando KayKit', e); m = null; } }
    if (!m) m = vrm ? await instanciarVrm(cena, vrm.url, sombras, USADAS, { escala: 1.08 * (rc.escala || 1) }) : await mundo.modelos.instanciar(cfg, sombras);
    m.pivo.parent = pivo; j.modelo = m.pivo; modeloInst = m; j.sinalNado = m.mixamo ? 0 : m.versao === 0 ? -1 : 1; // Mixamo: a animação de nado já deita o corpo
    // armas nativas do modelo saem; a arma desenhada passa a seguir o item equipado
    const naoArma = new Set([...M._capas, ...M._chapeus]);
    nativas = m.malhas.filter(x => M._extras.some(e => x.name.endsWith(e) && !naoArma.has(e)) && x.isEnabled());
    nativas.forEach(x => x.setEnabled(false));
    if (!m.mixamo) an = animador(m.anims, cc.anim);
  } catch (e) {
    console.warn('Modelo não carregou, usando cápsula', e);
    const c = BABYLON.MeshBuilder.CreateCapsule('heroi', { height: 1.8, radius: 0.4 }, cena);
    c.position.y = 0.9; c.parent = pivo; c.isPickable = false; sombras.addShadowCaster(c); j.modelo = c;
  }
  j.anim = an;
  // Arma e escudo visíveis conforme o equipamento (modelos avulsos presos aos ossos das mãos)
  j.atualizarArmas = async () => {
    if (!modeloInst || modeloInst.armaPropria) return;
    const a = ficha.equip.arma, e = ficha.equip.escudo;
    const chave = [a?.id, a?.refino, e?.id].join('|');
    if (chave === chaveArmas) return; chaveArmas = chave;
    armasVis.forEach(x => x.dispose(false, true)); armasVis = [];
    const pecas = [];
    const va = a && (DADOS.itens[a.id].visual || DADOS.modelos._armasItem[DADOS.itens[a.id].tipoArma]);
    if (va?.d) pecas.push([va.d, 'handslot.r', a]); if (va?.e && !e) pecas.push([va.e, 'handslot.l', a]);
    if (e) pecas.push([(DADOS.itens[e.id].visual || DADOS.modelos._armasItem.escudo).e, 'handslot.l', e]);
    try {
      for (const [arq, osso, inst] of pecas) {
        const malha = await modeloInst.prender(arq, osso, 'armasAv');
        if (chave !== chaveArmas) { malha.dispose(false, true); return; }
        const def = DADOS.itens[inst.id], brilha = (inst.refino || 0) >= 7 || def.raridade === 'epico' || def.raridade === 'raro';
        if (brilha) malha.getChildMeshes(false).concat([malha]).forEach(x => { if (x.material) { x.material = x.material.clone('armaBrilho'); x.material.emissiveColor = BABYLON.Color3.FromHexString(DADOS.itens._raridades[(inst.refino || 0) >= 7 ? 'epico' : def.raridade]).scale(0.45); } });
        armasVis.push(malha);
      }
    } catch (err) { console.warn('arma visível', err); nativas.forEach(x => x.setEnabled(true)); }
  };
  j.atualizarArmas();
  const tocar = (nome, vel = 1) => an?.laco(nome, vel);
  tocar('parado');
  const ancora = new BABYLON.TransformNode('jogAncora', cena); ancora.parent = pivo; ancora.position.y = 2.1;
  const barra = barraVida(ancora, 60, -10, '#3c3');
  j.atualizarBarra = () => barra.set(j.vida / j.stats.vidaMax);
  j.atualizarBarra();

  // ---------- atributos, XP, buffs ----------
  j.recalcular = () => {
    const fv = j.vida / j.stats.vidaMax, fm = j.mana / j.stats.manaMax;
    j.stats = derivados(ficha, somar(bonusEquip(ficha), bonusPatente(ficha)));
    for (const b of Object.values(j.buffs)) for (const [k, v] of Object.entries(b.valores))
      j.stats[k] = ['critico', 'esquiva'].includes(k) ? j.stats[k] + v : Math.round(j.stats[k] * (1 + v));
    aplicarTalentos(j.stats, ficha);
    j.vida = Math.round(j.stats.vidaMax * fv); j.mana = Math.round(j.stats.manaMax * fm);
    j.atualizarBarra(); mundo.aoMudar?.(); j.atualizarArmas?.();
  };
  j.adicionarBuff = (id, valores, duracao) => { j.buffs[id] = { valores, t: duracao }; j.recalcular(); };
  function receberXp(mobDef) { j.darXp(xpDoMob(ficha, mobDef)); }
  j.darXp = xp => {
    if (!xp) return;
    setTimeout(() => textoFlutuante(pivo, `+${xp} XP`, '#9be37a', 18), 250);
    if (ganharXp(ficha, xp)) {
      j.recalcular(); j.vida = j.stats.vidaMax; j.mana = j.stats.manaMax; j.atualizarBarra();
      setTimeout(() => textoFlutuante(pivo, `Nível ${ficha.nivel}!`, '#ffd23f', 34), 600);
      som('nivel'); mundo.salvar?.();
    }
    mundo.aoMudar?.();
  };

  // ---------- combate ----------
  j.golpearAlvo = (alvo, mult = 1, efeito = null) => {
    if (alvo.morto) return;
    const g = calcularGolpe(j.stats, alvo.stats, mult);
    if (!distancia && alvo.def?.soldado) som(!g.acertou || Math.random() < 0.45 ? 'choque' : 'carne', 0.9);
    if (!g.acertou) textoFlutuante(alvo.no, 'Errou', '#ccc', 18);
    else { textoFlutuante(alvo.no, g.critico ? g.dano + '!' : String(g.dano), g.critico ? '#ffcc33' : 'white', g.critico ? 30 : 22); som(g.critico ? 'critico' : 'acerto'); mundo.faisca?.(alvo.no.position, g.critico); }
    aplicarDano(alvo, g);
    j.alvo = alvo;
    alvo.aoSerAtacado?.(j);
    j.ultimoCombate = performance.now();
    alvo.atualizarBarra?.();
    if (alvo.morto) j.registrarAbate(alvo);
    else if (g.acertou && efeito) alvo.aplicarEfeito?.(efeito, j);
  };
  j.registrarAbate = alvo => {
    if (j.alvo === alvo) j.alvo = null;
    if (alvo.def?.xp) receberXp(alvo.def);
    mundo.aoAbate?.(alvo);
  };
  // Direção horizontal da mira (cursor); sem mira, para a frente do personagem.
  j.dirMira = () => {
    const m = entrada.mira;
    if (m) { const d = new BABYLON.Vector3(m.x - pivo.position.x, 0, m.z - pivo.position.z); if (d.lengthSquared() > 0.01) return d.normalize(); }
    return new BABYLON.Vector3(Math.sin(angulo), 0, Math.cos(angulo));
  };
  // Entidades dentro do arco à frente (corpo a corpo).
  j.noArco = (dir, alcance, meio = ARCO) => j.inimigos().filter(e => {
    if (e.morto) return false;
    const v = new BABYLON.Vector3(e.no.position.x - pivo.position.x, 0, e.no.position.z - pivo.position.z);
    const d = v.length(); if (d > alcance + (e.raio || 0.5)) return false;
    return d < 0.6 || Math.acos(Math.max(-1, Math.min(1, BABYLON.Vector3.Dot(v.scale(1 / d), dir)))) <= meio;
  });
  j.disparar = (dir, aoAtingir, aoFim, cor) => dispararReto(cena, {
    origem: pivo.position.add(new BABYLON.Vector3(0, 1.3, 0)).add(dir.scale(0.6)), dir, magico, cor,
    alcance: classe.alcance, alvos: j.inimigos, aoAtingir, aoFim });

  function atacar() {
    const dir = j.dirMira(); virarImediato(dir);
    j.recarga = j.intervalo; j.ultimoCombate = performance.now();
    an?.unico('ataque', 1.6);
    if (distancia) { som(magico ? 'magia' : 'flecha'); setTimeout(() => !j.morto && j.disparar(j.dirMira(), e => j.golpearAlvo(e)), 150); return; }
    som('espada'); if (Math.random() < 0.4) som(vozDaClasse(ficha.classe) === 'f' ? 'esforco_f' : 'esforco', 0.8); mundo.rastroArco?.(pivo.position, dir, classe.alcance);
    setTimeout(() => { if (!j.morto) j.noArco(j.dirMira(), classe.alcance + 0.3).slice(0, 4).forEach(e => j.golpearAlvo(e)); }, 120);
  }

  j.usarHabilidade = id => {
    if (j.morto || j.esquivaT > 0) return;
    const c = checar(j, id);
    if (!c.ok) { textoFlutuante(pivo, c.motivo, '#aaa', 15); return; }
    virarImediato(j.dirMira());
    an?.unico('habilidade', 1.4);
    lancar(j, id, cena, j.inimigos(), entrada.mira);
  };

  j.esquivar = () => {
    if (j.morto || j.esquivaRec > 0 || j.nadando) return;
    const ax = entrada.eixo();
    let dir;
    if (ax.frente || ax.lado) {
      const f = camera.getForwardRay().direction; f.y = 0; f.normalize();
      dir = f.scale(ax.frente).add(BABYLON.Vector3.Cross(BABYLON.Vector3.Up(), f).scale(ax.lado)).normalize();
    } else dir = new BABYLON.Vector3(-Math.sin(angulo), 0, -Math.cos(angulo)); // sem direção: rola para trás
    j.dirEsquiva = dir; j.esquivaT = ESQ_DUR; j.esquivaRec = ESQ_RECARGA * (j.stats.multEsquiva || 1); j.invulneravel = true;
    virarImediato(dir); an?.unico('esquiva', 1.7);
    som('esquiva');
  };

  j.receberGolpe = (golpe, origem) => {
    if (j.morto) return;
    if (j.invulneravel) { textoFlutuante(pivo, 'Desviou!', '#9fd0ff', 18); return; }
    j.ultimoCombate = performance.now();
    if (golpe.acertou) golpe.dano = Math.max(1, Math.round(golpe.dano * modo(ficha).danoRecebidoMult));
    textoFlutuante(pivo, golpe.acertou ? String(golpe.dano) : 'Esquivou', golpe.acertou ? '#ff5555' : '#ccc');
    if (golpe.acertou) { som('dano'); if (Math.random() < 0.45) som(vozDaClasse(ficha.classe) === 'f' ? 'dor_f' : 'dor', 0.85); mundo.tremer?.(0.15); if (an?.livre()) an.unico('golpe', 1.5); }
    aplicarDano(j, golpe);
    j.atualizarBarra(); mundo.aoMudar?.();
  };
  j.aoMorrer = () => {
    j.alvo = null; j.buffs = {}; j.montado && mundo.desmontar?.();
    an ? an.unico('morte', 1, true) : j.modelo && (j.modelo.rotation.z = Math.PI / 2);
    const pen = penalidadeMorte(ficha);
    som(vozDaClasse(ficha.classe) === 'f' ? 'grito_morte_f' : 'grito_morte'); som('morte', 0.6); mundo.aoMudar?.();
    if (pen.definitiva) { j.fimDeJogo = true; textoFlutuante(pivo, 'Morte definitiva', '#ff3333', 34); mundo.fimDeJogo?.(); return; }
    textoFlutuante(pivo, pen.perda ? `Você morreu (-${pen.perda} XP)` : 'Você morreu', '#ff3333', 30);
    setTimeout(() => { // renasce no ponto inicial do mapa
      const [x, z] = mundo.inicio(); pivo.position.set(x, 0, z);
      if (j.modelo) j.modelo.rotation.z = 0; an?.soltar();
      j.recalcular(); j.vida = j.stats.vidaMax; j.mana = j.stats.manaMax; j.morto = false; j.atualizarBarra(); mundo.aoMudar?.();
    }, 4000);
  };

  // ---------- movimento ----------
  let angulo = 0, inclinacao = 0, tempoNado = 0, nadandoMov = false, respT = 0;
  const virarImediato = dir => { angulo = Math.atan2(dir.x, dir.z); pivo.rotation.y = angulo; };
  const virarPara = (dir, dt) => {
    let dif = Math.atan2(dir.x, dir.z) - angulo; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
    angulo += dif * Math.min(1, GIRO * dt); pivo.rotation.y = angulo;
  };
  const mover = (dir, dist) => {
    const nova = pivo.position.add(dir.scale(dist));
    for (const o of obstaculos) {
      if (o === j || o.morto || o.atravessavel) continue;
      if (o.w) { // construção retangular
        const hx = o.w / 2 + RAIO, hz = o.d / 2 + RAIO, dx = nova.x - o.x, dz = nova.z - o.z;
        if (Math.abs(dx) < hx && Math.abs(dz) < hz) { if (hx - Math.abs(dx) < hz - Math.abs(dz)) nova.x = o.x + Math.sign(dx) * hx; else nova.z = o.z + Math.sign(dz) * hz; }
        continue;
      }
      const ox = o.x ?? o.no.position.x, oz = o.z ?? o.no.position.z, orr = o.r ?? o.raio ?? 0.5;
      const dx = nova.x - ox, dz = nova.z - oz, d = Math.hypot(dx, dz), min = orr + RAIO;
      if (d < min && d > 1e-4) { nova.x = ox + dx / d * min; nova.z = oz + dz / d * min; }
    }
    const lim = mundo.limite || 95;
    nova.x = Math.max(-lim, Math.min(lim, nova.x)); nova.z = Math.max(-lim, Math.min(lim, nova.z));
    // encostas íngremes bloqueiam (penhascos, montanhas); tenta deslizar por um eixo
    const y0 = alturaEm(pivo.position.x, pivo.position.z), sobe = (x, z) => alturaEm(x, z) - y0 > 0.05 + Math.hypot(x - pivo.position.x, z - pivo.position.z) * 1.6;
    // na água: qualquer margem até ~1,3 m acima do nível dá para escalar (sair do rio)
    const ag = aguaEm(pivo.position.x, pivo.position.z), saida = ag && alturaEm(nova.x, nova.z) <= ag.nivel + 2.2;
    if (!saida && sobe(nova.x, nova.z)) { if (!sobe(nova.x, pivo.position.z)) nova.z = pivo.position.z; else if (!sobe(pivo.position.x, nova.z)) nova.x = pivo.position.x; else return; }
    pivo.position.x = nova.x; pivo.position.z = nova.z;
  };

  cena.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.05, cena.getEngine().getDeltaTime() / 1000);
    j.recarga = Math.max(0, j.recarga - dt);
    j.esquivaRec = Math.max(0, j.esquivaRec - dt);
    for (const k in j.recargasHab) j.recargasHab[k] = Math.max(0, j.recargasHab[k] - dt);
    let mudouBuff = false;
    for (const [k, b] of Object.entries(j.buffs)) if ((b.t -= dt) <= 0) { delete j.buffs[k]; mudouBuff = true; }
    if (mudouBuff) j.recalcular();
    if (j.morto) return;
    const fora = performance.now() - j.ultimoCombate > 5000;
    j.mana = Math.min(j.stats.manaMax, j.mana + j.stats.regenMana * dt * (fora ? 3 : 1));
    if (fora && j.vida < j.stats.vidaMax) { j.vida = Math.min(j.stats.vidaMax, j.vida + j.stats.vidaMax * 0.04 * dt); j.atualizarBarra(); }

    if (j.esquivaT > 0) { // rolamento
      j.esquivaT -= dt;
      mover(j.dirEsquiva, ESQ_VEL * dt);
      if (j.esquivaT <= 0) j.invulneravel = false;
    } else {
      const ax = entrada.eixo();
      if (entrada.atacando && j.recarga === 0 && !mundo.uiAberta?.()) { if (j.montado) mundo.desmontar?.(); atacar(); }
      const mirando = entrada.atacando || performance.now() - j.ultimoCombate < 400;
      let dir = BABYLON.Vector3.Zero();
      if (ax.frente || ax.lado) {
        const f = camera.getForwardRay().direction; f.y = 0; f.normalize();
        dir = f.scale(ax.frente).add(BABYLON.Vector3.Cross(BABYLON.Vector3.Up(), f).scale(ax.lado));
      }
      if (dir.lengthSquared() > 0) {
        dir.normalize();
        const vel = j.nadando ? VEL_CORRER * 0.42 : j.montado ? VEL_CORRER * (j.velMontaria || 1.9) : (ax.devagar ? VEL_ANDAR : VEL_CORRER) * (mirando ? 0.6 : 1);
        mover(dir, vel * dt * (aguaEm(pivo.position.x, pivo.position.z) && !j.montado && !j.nadando ? 0.55 : 1));
        if (!mirando) virarPara(dir, dt);
        if (j.nadando) tocar('nadar', 0.6); else if (j.montado) tocar('sentado'); else tocar(ax.devagar || mirando ? 'andar' : 'correr', mirando ? 1.3 : 1);
        nadandoMov = true;
      } else { tocar(j.nadando ? 'boiar' : j.montado ? 'sentado' : 'parado', j.nadando ? 0.5 : 1); nadandoMov = false; }
      if (mirando && entrada.atacando) virarPara(j.dirMira(), dt);
    }
    // Natação: em água funda o corpo afunda até os ombros, deita para nadar e boia parado
    const agua = aguaEm(pivo.position.x, pivo.position.z), fundo = !!agua && agua.prof > 0.9;
    if (fundo && !j.nadando) { j.nadando = true; if (j.montado) mundo.desmontar?.(); som('agua'); mundo.respingo?.(pivo.position, true); }
    else if (!fundo && j.nadando) { j.nadando = false; som('agua'); }
    if (j.nadando) {
      tempoNado += dt;
      // preso empurrando contra a margem: escala para o ponto seco mais perto
      const px = pivo.position.x, pz = pivo.position.z;
      if (nadandoMov && Math.hypot(px - (j._nx ?? px), pz - (j._nz ?? pz)) < dt * 0.8) j._preso = (j._preso || 0) + dt; else j._preso = 0;
      j._nx = px; j._nz = pz;
      if (j._preso > 1.2) { const s = margemProxima(px, pz, 6); if (s) { pivo.position.x = s.x; pivo.position.z = s.z; mundo.respingo?.(pivo.position, true); } j._preso = 0; }
      pivo.position.y = agua.nivel - 1.05 + Math.sin(tempoNado * 2.2) * 0.05;
      inclinacao += ((nadandoMov ? 1.25 : 0.15) - inclinacao) * Math.min(1, dt * 4);
      if (nadandoMov && (respT -= dt) <= 0) { respT = 0.35; mundo.respingo?.(pivo.position.add(new BABYLON.Vector3(0, 1.05, 0)), false); }
    } else {
      pivo.position.y = alturaEm(pivo.position.x, pivo.position.z);
      inclinacao += (0 - inclinacao) * Math.min(1, dt * 6);
    }
    if (j.modelo) { j.modelo.rotation.x = inclinacao * (j.sinalNado ?? 1); j.modelo.position.y = j.nadando ? (j.sinalNado ? inclinacao * 0.55 : 0.25) : j.montado ? (j.alturaSela ?? 0.95) : 0; }
    camera.target.copyFrom(pivo.position).addInPlace(new BABYLON.Vector3(0, 1.4, 0));
  });
  j.virarImediato = virarImediato;
  return j;
}
