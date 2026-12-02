// Carrega os JSON de dados/ uma vez e guarda em memória. Entradas de catálogo ganham "id".
const ARQUIVOS = ['faccoes', 'racas', 'classes', 'mobs', 'mapas', 'dificuldade', 'itens', 'drops', 'refino', 'habilidades', 'guerra', 'patentes', 'modelos', 'missoes', 'receitas', 'talentos', 'personagens'];
const COM_ID = ['faccoes', 'racas', 'classes', 'mobs', 'itens', 'habilidades'];
export const DADOS = {};
export async function carregarDados() {
  await Promise.all(ARQUIVOS.map(async n => { DADOS[n] = await (await fetch(`dados/${n}.json?v=20261202113457`)).json(); }));
  for (const n of COM_ID) for (const [k, v] of Object.entries(DADOS[n])) if (!k.startsWith('_')) v.id = k;
  return DADOS;
}
