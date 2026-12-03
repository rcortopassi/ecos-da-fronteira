// Mob/soldado/chefe: corpo de primitivas conforme "forma", IA de ia.js, golpe avisado (cone no chão)
// que pode ser desviado, ataque à distância com projétil reto, especial de chefe (círculo grande),
// efeitos (atordoar, lento, veneno), morte e renascimento na área.
import { alturaEm, aguaEm, margemProxima } from '../motor/terreno.js?v=20261203104413';
import { barraVida, rotulo, textoFlutuante } from '../ui/textoFlutuante.js?v=20261203104413';
import { iniciarIa, atualizarIa, provocar } from '../sistemas/ia.js?v=20261203104413';
import { calcularGolpe, aplicarDano } from '../sistemas/combate.js?v=20261203104413';
import { telegrafo } from '../motor/telegrafo.js?v=20261203104413';
import { dispararReto } from './Projetil.js?v=20261203104413';
import { som, somEm } from '../motor/audio.js?v=20261203104413';
import { lancarMagia, conjurar, CORES } from '../motor/magias.js?v=20261203104413';
import { animador } from '../motor/modelos.js?v=20261203104413';
import { criarCorcel } from './Montaria.js?v=20261203104413';
import { DADOS } from '../sistemas/dados.js?v=20261203104413';

function montarCorpo(cena, def, mat, matEscuro) {
  const partes = [], pernas = [];
  const add = (m, x, y, z, mt = mat) => { m.position.set(x, y, z); m.material = mt; partes.push(m); return m; };
  const olhos = (cor, pos) => { const mo = new BABYLON.StandardMaterial('olho', cena); mo.emissiveColor = new BABYLON.Color3(...cor); mo.disableLighting = true;
    for (const [x, y, z, d] of pos) add(BABYLON.MeshBuilder.CreateSphere('c', { diameter: d, segments: 6 }, cena), x, y, z, mo); };
  if (def.modelo || def._mx || def.forma === 'lobo') { // hitbox invisível; o modelo glTF é carregado à parte
    const h = add(BABYLON.MeshBuilder.CreateCapsule('c', { height: 1.9 * (def.chefe ? 1.3 : 1), radius: 0.45 }, cena), 0, 0.95, 0);
    h.visibility = 0; h.hitbox = true;
  } else if (def.forma === 'lobo') {
    const corpo = add(BABYLON.MeshBuilder.CreateCapsule('c', { height: 1.35, radius: 0.3, tessellation: 10 }, cena), 0, 0.78, 0); corpo.rotation.x = Math.PI / 2; corpo.scaling.x = 0.95;
    const peito = add(BABYLON.MeshBuilder.CreateSphere('c', { diameter: 0.68, segments: 8 }, cena), 0, 0.86, 0.38); peito.scaling.y = 1.1;
    const cab = add(BABYLON.MeshBuilder.CreateSphere('c', { diameter: 0.46, segments: 8 }, cena), 0, 1.08, 0.78);
    add(BABYLON.MeshBuilder.CreateCylinder('c', { height: 0.38, diameterTop: 0.14, diameterBottom: 0.26, tessellation: 8 }, cena), 0, 1.0, 1.02, matEscuro).rotation.x = Math.PI / 2;
    for (const x of [-0.12, 0.12]) add(BABYLON.MeshBuilder.CreateCylinder('c', { height: 0.2, diameterTop: 0, diameterBottom: 0.13, tessellation: 4 }, cena), x, 1.33, 0.72, matEscuro);
    const cauda = add(BABYLON.MeshBuilder.CreateCylinder('c', { height: 0.65, diameterTop: 0.05, diameterBottom: 0.16, tessellation: 6 }, cena), 0, 0.9, -0.8, matEscuro); cauda.rotation.x = -1.0;
    olhos(def.olhos || [1, 0.8, 0.2], [[-0.1, 1.13, 0.98, 0.07], [0.1, 1.13, 0.98, 0.07]]);
    void cab;
    for (const [x, z] of [[-0.17, 0.42], [0.17, 0.42], [-0.17, -0.42], [0.17, -0.42]])
      pernas.push(add(BABYLON.MeshBuilder.CreateCylinder('c', { height: 0.62, diameterTop: 0.13, diameterBottom: 0.09, tessellation: 6 }, cena), x, 0.3, z, matEscuro));
  } else if (def.forma === 'golem') {
    const pedra = (w, h, d, x, y, z, mt = mat) => { const b = add(BABYLON.MeshBuilder.CreateIcoSphere('c', { radius: 0.5, subdivisions: 1, flat: true }, cena), x, y, z, mt); b.scaling.set(w, h, d); b.rotation.set(Math.random() * 0.4, Math.random() * 3, Math.random() * 0.4); return b; };
    pedra(1.6, 1.4, 1.1, 0, 1.75, 0); pedra(0.8, 0.65, 0.75, 0, 2.65, 0.15, matEscuro);
    for (const x of [-1.05, 1.05]) { pedra(0.6, 0.7, 0.6, x, 2.1, 0.05); pedra(0.55, 0.9, 0.55, x * 1.05, 1.25, 0.15, matEscuro); }
    const musgo = new BABYLON.StandardMaterial('musgo', cena); musgo.diffuseColor = new BABYLON.Color3(0.25, 0.5, 0.2);
    pedra(1.3, 0.35, 1.0, 0, 2.45, -0.05, musgo);
    olhos([0.4, 1, 0.5], [[-0.18, 2.7, 0.5, 0.12], [0.18, 2.7, 0.5, 0.12]]);
    for (const x of [-0.4, 0.4]) pernas.push(pedra(0.55, 1.0, 0.55, x, 0.5, 0));
  } else { // gosma
    const g = add(BABYLON.MeshBuilder.CreateSphere('c', { diameter: 1.15, segments: 16 }, cena), 0, 0.45, 0);
    g.scaling.y = 0.78;
    const nucleo = new BABYLON.StandardMaterial('nucleo', cena); nucleo.emissiveColor = new BABYLON.Color3(...def.cor.map(c => c * 0.6)); nucleo.disableLighting = true;
    add(BABYLON.MeshBuilder.CreateSphere('c', { diameter: 0.4, segments: 8 }, cena), 0, 0.4, 0, nucleo);
    olhos([0.05, 0.05, 0.05], [[-0.18, 0.7, 0.44, 0.15], [0.18, 0.7, 0.44, 0.15]]);
    mat.alpha = 0.82; mat.specularColor = new BABYLON.Color3(0.9, 0.9, 0.9); mat.specularPower = 64;
  }
  return { partes, pernas };
}

export function criarMob(cena, sombras, def, area, mundo, obstaculos) {
  const no = new BABYLON.TransformNode('mob', cena);
  const mat = new BABYLON.StandardMaterial('matMob', cena);
  mat.diffuseColor = new BABYLON.Color3(...def.cor); mat.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1);
  const matEscuro = new BABYLON.StandardMaterial('matMobE', cena);
  matEscuro.diffuseColor = new BABYLON.Color3(...(def.cor2 || def.cor.map(c => c * 0.5)));
  const corpo = new BABYLON.TransformNode('mobCorpo', cena); corpo.parent = no;
  if (!def.soldado && !('_mx' in def)) def._mx = DADOS.modelos.mixamo?.mobs?.[def.id] || null;
  const { partes, pernas } = montarCorpo(cena, def, mat, matEscuro);
  corpo.scaling.setAll(def.escala);
  let an = null;
  // lobos usam o mesmo modelo animado da montaria (parado, passo, corrida); bote e morte continuam pelo corpo
  const lobo = def.forma === 'lobo' && !def.modelo && !def._mx ? criarCorcel(cena, sombras, def.tintaLobo || [1, 1, 1], { lobo: true, tintaDireta: true, altura: 1.25 }) : null;
  if (lobo) lobo.no.parent = corpo;
  const cfgM = def.modelo ? (typeof def.modelo === 'object' ? def.modelo : DADOS.modelos.mobs[def.modelo]) : null;
  const usarMx = def._mx && mundo.mixamo;
  if (usarMx) mundo.mixamo.instanciar(def._mx, sombras).then(md => {
    if (m.removido) { md.pivo.dispose(); return; }
    md.pivo.parent = corpo; an = animador(md.anims, def._mx.anim); if (m.morto) an.unico('morte', 1, true);
    if (def.armas && md.prender && !md.armaPropria) for (const [arq, osso] of [[def.armas.d, 'handslot.r'], [def.armas.e, 'handslot.l']])
      if (arq) md.prender(arq, osso, 'armasAv').then(a => { if (m.removido) a.dispose(false, true); }).catch(e => console.warn('arma do soldado', e));
  }).catch(e => { console.warn('Mixamo do mob', e); if (cfgM) mundo.modelos.instanciar({ ...cfgM }, sombras).then(md => { md.pivo.parent = corpo; an = animador(md.anims, cfgM.anim); }); });
  else if (cfgM && mundo.modelos) mundo.modelos.instanciar({ ...cfgM, escala: (cfgM.escala || 1) }, sombras).then(md => {
    if (m.removido) { md.pivo.dispose(); return; }
    md.pivo.parent = corpo; an = animador(md.anims, cfgM.anim); if (m.morto) an.unico('morte', 1, true);
  }).catch(e => console.warn('modelo do mob', e));

  const stats = { ...def };
  const m = { nome: def.nome, nivel: def.nivel, def, area, no, stats, mundo, vida: def.vidaMax, morto: false, raio: 0.6 * def.escala, efeitos: {} };
  for (const p of partes) { p.parent = corpo; p.metadata = { entidade: m }; if (!p.hitbox) { sombras.addShadowCaster(p); p.receiveShadows = true; } }
  const altura = def.forma === 'humanoide' ? 2.2 : def.forma === 'golem' ? 3.0 : 1.3;
  const ancora = new BABYLON.TransformNode('mobAncora', cena); ancora.parent = no; ancora.position.y = altura * def.escala;
  const corNome = def.chefe ? '#ff4040' : def.faccao ? (def.faccao === mundo.faccaoJogador ? '#7fd0ff' : '#ff8a7a') : def.agressivo ? '#ff8a7a' : '#f0f0f0';
  const barra = barraVida(ancora, def.chefe ? 110 : 60, -14, def.faccao === mundo.faccaoJogador ? '#3a8' : '#d33');
  const nome = rotulo(ancora, `${def.nome} (nv ${def.nivel})`, corNome, -30);
  m.atualizarBarra = () => barra.set(m.vida / def.vidaMax);

  const posicionarNaArea = () => {
    const ang = Math.random() * Math.PI * 2, r = Math.random() * area.raio;
    no.position.x = area.x + Math.cos(ang) * r; no.position.z = area.z + Math.sin(ang) * r;
    no.position.y = alturaEm(no.position.x, no.position.z);
    no.rotation.y = Math.random() * Math.PI * 2;
  };
  posicionarNaArea();
  iniciarIa(m);

  let velAtual = 0, fase = 0, andando = false, morteT = 0, tele = null, golpeEspecial = false, anguloGolpe = 0;
  m.virar = v => { if (v.x || v.z) no.rotation.y = Math.atan2(v.x, v.z); };
  m.mover = (v, vel, dt) => {
    const l = Math.hypot(v.x, v.z); if (l < 1e-4) return;
    if (m.efeitos.lento > 0) vel *= 0.5;
    let nx = no.position.x + v.x / l * vel * dt, nz = no.position.z + v.z / l * vel * dt;
    for (const o of obstaculos) {
      if (o === m || o.morto || o.w) continue;
      const ox = o.x ?? o.no.position.x, oz = o.z ?? o.no.position.z, min = (o.r ?? o.raio ?? 0.45) + m.raio;
      const dx = nx - ox, dz = nz - oz, dd = Math.hypot(dx, dz);
      if (dd < min && dd > 1e-4) { nx = ox + dx / dd * min; nz = oz + dz / dd * min; }
    }
    const y0 = alturaEm(no.position.x, no.position.z), agAqui = aguaEm(no.position.x, no.position.z);
    if (agAqui && agAqui.prof > 0.3) { // dentro d'água (funda ou rasa): anda devagar e sobe por margens de até ~2 m
      nx = no.position.x + (nx - no.position.x) * 0.6; nz = no.position.z + (nz - no.position.z) * 0.6;
      if (alturaEm(nx, nz) > agAqui.nivel + 2.2) { m.virar(v); return; }
    } else {
      if ((aguaEm(nx, nz)?.prof || 0) > 0.8) { m.virar(v); return; } // de terra firme não entra em água funda
      if (alturaEm(nx, nz) - y0 > 0.05 + Math.hypot(nx - no.position.x, nz - no.position.z) * 1.6) { m.virar(v); return; } // encosta íngreme
    }
    no.position.x = nx; no.position.z = nz;
    m.virar(v); andando = true; velAtual = vel; fase += dt * vel * 3;
  };
  const vendo = () => mundo.jogador && Math.hypot(mundo.jogador.no.position.x - no.position.x, mundo.jogador.no.position.z - no.position.z) < 25;
  m.prepararAtaque = (alvo, especial) => {
    golpeEspecial = especial; anguloGolpe = no.rotation.y;
    const e = def.especial, dur = especial ? e.preparo : (def.preparo ?? 0.6);
    if (especial) tele = telegrafo(cena, { tipo: 'circulo', pos: no.position, alcance: e.raio, duracao: dur, cor: [1, 0.05, 0.3] });
    else if (def.distancia) tele = telegrafo(cena, { tipo: 'linha', pos: no.position, angulo: anguloGolpe, alcance: def.alcance, largura: def.elemento === 'vento' ? 1.6 : 0.7, duracao: dur, ...(def.elemento ? { cor: CORES[def.elemento] } : {}) });
    else tele = telegrafo(cena, { tipo: 'cone', pos: no.position, angulo: anguloGolpe, alcance: def.alcance + 0.6, duracao: dur });
    if (vendo() && alvo === mundo.jogador) som('aviso');
    if (def.elemento && !especial) { conjurar(cena, no, def.elemento, dur); somEm('conjurar', no.position); }
    else if (def.distancia && !especial) somEm('arco_tensao', no.position);
    if (an) an.unico(especial ? 'especial' : 'ataque', especial ? 0.9 : 1.1, true); else corpo.position.z = -0.15; // recua para dar o bote
  };
  m.resolverAtaque = () => {
    tele = null; if (an) setTimeout(() => an?.soltar(), 350); else { corpo.position.z = 0.3; setTimeout(() => (corpo.position.z = 0), 150); }
    const alvos = mundo.hostisDe(m).filter(h => !h.morto);
    if (golpeEspecial) {
      const e = def.especial;
      if (vendo()) { som('critico'); mundo.tremer?.(0.4); }
      for (const h of alvos) if (Math.hypot(h.no.position.x - no.position.x, h.no.position.z - no.position.z) <= e.raio + (h.raio || 0.5))
        h.receberGolpe(calcularGolpe(stats, h.stats, e.mult), m);
      return;
    }
    const dir = new BABYLON.Vector3(Math.sin(anguloGolpe), 0, Math.cos(anguloGolpe));
    if (def.elemento) {
      const el = def.elemento;
      somEm(el + '_lanca', no.position); if (Math.random() < 0.5) somEm(def.voz === 'f' ? 'esforco_f' : 'esforco', no.position);
      lancarMagia(cena, { elemento: el, origem: no.position.add(new BABYLON.Vector3(0, 1.35, 0)).add(dir.scale(0.7)), dir, alcance: def.alcance + 3, vel: def.velProjetil || 16, alvos: () => alvos,
        aoAtingir: (h, pos) => {
          somEm(el === 'fogo' ? 'fogo_explode' : el === 'gelo' ? 'gelo_quebra' : 'vento_atinge', pos);
          h.receberGolpe(calcularGolpe(stats, h.stats), m);
          if (el === 'fogo') { // explosão: metade do dano em quem estiver perto
            for (const o of alvos) if (o !== h && !o.morto && Math.hypot(o.no.position.x - pos.x, o.no.position.z - pos.z) < 2.4) o.receberGolpe(calcularGolpe(stats, o.stats, 0.5), m);
          } else if (el === 'gelo') h.aplicarEfeito?.({ lento: 2.5 }, m);
          else if (!h.morto) { // vento: arremessa para trás
            const alvoNo = h.pivo || h.no, dist = h === mundo.jogador ? 1.8 : 3; let t = 0;
            const ob = cena.onBeforeRenderObservable.add(() => { const d = Math.min(0.05, cena.getEngine().getDeltaTime() / 1000); t += d; alvoNo.position.addInPlace(dir.scale(dist * d / 0.25)); if (t >= 0.25) cena.onBeforeRenderObservable.remove(ob); });
          }
        },
        aoFim: pos => somEm(el === 'fogo' ? 'fogo_explode' : el === 'gelo' ? 'gelo_quebra' : 'vento_atinge', pos) });
      return;
    }
    if (def.distancia) {
      somEm('arco_solta', no.position);
      dispararReto(cena, { origem: no.position.add(new BABYLON.Vector3(0, 1.3, 0)).add(dir.scale(0.6)), dir, magico: def.tipoDano === 'magico',
        alcance: def.alcance + 3, vel: def.velProjetil || 18, alvos: () => alvos, cor: def.corProjetil,
        aoAtingir: h => { somEm('flecha_crava', h.no.position); h.receberGolpe(calcularGolpe(stats, h.stats), m); } });
      return;
    }
    if (def.soldado) { somEm('corte', no.position); if (Math.random() < 0.55) somEm(def.voz === 'f' ? 'esforco_f' : 'esforco', no.position); }
    for (const h of alvos) {
      const v = new BABYLON.Vector3(h.no.position.x - no.position.x, 0, h.no.position.z - no.position.z), d = v.length();
      if (d > def.alcance + 0.6 + (h.raio || 0.5)) continue;
      if (d > 0.5 && Math.acos(Math.max(-1, Math.min(1, BABYLON.Vector3.Dot(v.scale(1 / d), dir)))) > Math.PI / 3 + 0.15) continue;
      const g = calcularGolpe(stats, h.stats);
      if (def.soldado) somEm(!g.acertou || h.def?.escudo && Math.random() < 0.5 ? 'choque' : Math.random() < 0.5 ? 'carne' : 'choque', h.no.position);
      h.receberGolpe(g, m);
    }
  };
  // Golpe vindo de NPC (soldados entre si)
  m.receberGolpe = (g, origem) => {
    if (m.morto) return;
    if (vendo()) textoFlutuante(no, g.acertou ? String(g.dano) : 'Errou', '#ddd', 14);
    aplicarDano(m, g); m.atualizarBarra(); provocar(m, origem);
    if (def.soldado && g.acertou && !m.morto && Math.random() < 0.35) somEm(def.voz === 'f' ? 'dor_f' : 'dor', no.position); if (g.acertou && an?.livre() && !m.morto) an.unico('golpe', 1.6);
  };
  m.aoSerAtacado = atacante => { provocar(m, atacante); if (def.soldado && !m.morto && Math.random() < 0.35) somEm(def.voz === 'f' ? 'dor_f' : 'dor', no.position); if (an?.livre() && !m.morto && !(m.ia.preparo > 0)) an.unico('golpe', 1.6); };
  m.aplicarEfeito = (ef, atacante) => {
    const res = def.chefe ? 0.5 : 1; // chefe resiste
    if (ef.atordoar) { m.efeitos.atordoado = ef.atordoar * res; textoFlutuante(no, 'Atordoado', '#ffe27a', 15); }
    if (ef.lento) { m.efeitos.lento = ef.lento * res; textoFlutuante(no, 'Lento', '#8fd3ff', 15); }
    if (ef.veneno) m.efeitos.veneno = { dano: Math.max(1, Math.round(atacante.stats.ataque * ef.veneno.mult)), t: ef.veneno.duracao, tick: 1, atacante };
  };
  m.aoMorrer = () => {
    m.efeitos = {}; tele?.remover(); tele = null; m.ia.preparo = 0;
    if (def.soldado) somEm(def.voz === 'f' ? 'grito_morte_f' : 'grito_morte', no.position);
    barra.visivel(false); nome.isVisible = false; morteT = 0; m.ia.alvo = null; an?.unico('morte', 1, true); mundo.aoMorrerMob?.(m);
  };
  m.destruir = () => { lobo?.destruir(); cena.onBeforeRenderObservable.remove(obsLoop); tele?.remover(); barra.dispose(); nome.dispose(); no.getChildMeshes().forEach(x => x.dispose()); no.dispose(); m.removido = true; };

  const obsLoop = cena.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.05, cena.getEngine().getDeltaTime() / 1000);
    if (m.morto) {
      morteT += dt;
      if (!an) corpo.rotation.z = Math.min(Math.PI / 2, morteT * 5);
      corpo.position.y = -Math.max(0, morteT - 3) * 0.5;
      if (def.respawn > 0 && morteT > def.respawn) {
        corpo.rotation.z = 0; corpo.position.y = 0; posicionarNaArea(); iniciarIa(m); an?.soltar();
        m.vida = def.vidaMax; m.morto = false; barra.visivel(true); nome.isVisible = true; m.atualizarBarra();
      }
      return;
    }
    andando = false;
    const ef = m.efeitos;
    if (ef.lento > 0) ef.lento -= dt;
    if (ef.veneno && (ef.veneno.tick -= dt) <= 0) {
      const v = ef.veneno; v.tick = 1; v.t -= 1;
      textoFlutuante(no, String(v.dano), '#8be04e', 18);
      aplicarDano(m, { acertou: true, dano: v.dano }); m.atualizarBarra();
      if (m.morto) { v.atacante.registrarAbate?.(m); return; }
      if (v.t <= 0) delete ef.veneno;
    }
    if (ef.atordoado > 0) { ef.atordoado -= dt; if (m.ia.preparo > 0) { m.ia.preparo = 0; tele?.remover(); tele = null; corpo.position.z = 0; } }
    else atualizarIa(m, dt);
    // água funda: boia na superfície (visível e atingível) e, se ficar preso, sai pela margem mais próxima
    const agM = aguaEm(no.position.x, no.position.z);
    if (agM && agM.prof > 0.3) {
      no.position.y = agM.prof > 0.8 ? agM.nivel - 0.75 : alturaEm(no.position.x, no.position.z);
      if ((m.tAgua = (m.tAgua || 0) + dt) > (agM.prof > 0.8 ? 2.5 : 4)) {
        const s = margemProxima(no.position.x, no.position.z);
        if (s) { mundo.respingo?.(no.position.clone(), true); no.position.x = s.x; no.position.z = s.z; no.position.y = alturaEm(s.x, s.z); }
        m.tAgua = 0;
      }
    } else { m.tAgua = 0; no.position.y = alturaEm(no.position.x, no.position.z); }
    pernas.forEach((p, i) => (p.rotation.x = andando ? Math.sin(fase + (i % 2) * Math.PI) * 0.6 : 0));
    lobo?.animar(dt, andando ? velAtual : 0);
    if (an && an.livre()) an.laco(andando ? (velAtual > 3 ? 'correr' : 'andar') : 'parado', andando ? Math.max(0.8, velAtual / 4.5) : 1);
    // separação: mobs não ficam encavalados
    for (const o of obstaculos) {
      if (o === m || !o.no || o.morto || o.w || o.removido || o === mundo.jogador) continue;
      const dx = no.position.x - o.no.position.x, dz = no.position.z - o.no.position.z, d = Math.hypot(dx, dz), min = m.raio + (o.raio || 0.5);
      if (d < min && d > 1e-3) { const k = (min - d) * Math.min(1, dt * 6); no.position.x += dx / d * k; no.position.z += dz / d * k; }
    }
    if (def.forma === 'gosma') corpo.scaling.y = def.escala * (1 + Math.sin(fase * 2 + (andando ? 0 : performance.now() / 300)) * 0.08);
  });
  return m;
}
