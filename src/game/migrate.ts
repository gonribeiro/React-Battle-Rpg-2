// Converts saves written before the code was translated to English (Portuguese ids)
// so that existing players keep their progress. Safe to run on already-migrated saves.
import type { Save } from './state';

const MAPS: Record<string, string> = { margem: 'riverbank', fabrica: 'factory', subsolo: 'basement' };

const MOVES: Record<string, string> = {
  investida: 'tackle', arranhao: 'scratch', garra: 'sharp_claw', bote: 'strike', rugido: 'roar', mordida: 'bite',
  jato_agua: 'water_jet', bolhas: 'bubbles', casca: 'hard_shell', onda: 'wave', brasa: 'ember', lanca_chamas: 'flamethrower',
  rajada_ignea: 'fire_blast', chicote: 'vine_whip', semente: 'leech_seed', raiz_firme: 'firm_root', raiz_furiosa: 'root_fury',
  furia_floresta: 'forest_fury', nevoa: 'toxic_mist', acido: 'acid', lama: 'mud_shot', ferroada: 'sting',
  asa_sombria: 'shadow_wing', grito: 'abyssal_cry', garra_abissal: 'abyssal_claw', pulso: 'abyss_pulse',
};

const ITEMS: Record<string, string> = { cura: 'heal', aumentar_ataque: 'attack_up', antidoto: 'antidote' };

const FLAGS: Record<string, string> = {
  luz_fabrica: 'factory_light', luz_vista: 'light_seen', doc_fabrica: 'factory_doc', lanterna: 'flashlight', pilhas: 'batteries',
  desceu: 'went_down', visto: 'seen_monsters', perseguicao: 'chase_started', fuga: 'chase', lanterna_quebrada: 'flashlight_broken',
  pendente: 'pending', rota: 'route', epilogo: 'epilogue', fim: 'finished', susto0: 'scare0', susto1: 'scare1', susto2: 'scare2',
  olhos: 'eyes', viu_maquinas: 'saw_machines', pc_desligado: 'pc_off', placa_hidrovale: 'hidrovale_sign', it_margem: 'it_riverbank',
};

const FLAG_VALUES: Record<string, string> = { boa: 'good', secreta: 'secret', parte4: 'chaseScene' };

type OldMon = Save['party'][number] & { veneno?: boolean };

export function migrateSave(s: Save): Save {
  s.map = MAPS[s.map] ?? s.map;
  if (s.rest) s.rest.map = MAPS[s.rest.map] ?? s.rest.map;
  for (const m of s.party as OldMon[]) {
    m.moves = m.moves.map((id) => MOVES[id] ?? id);
    if (m.veneno !== undefined) { m.poisoned = m.veneno; delete m.veneno; }
  }
  const bag: Save['bag'] = {};
  for (const [id, n] of Object.entries(s.bag)) bag[ITEMS[id] ?? id] = (bag[ITEMS[id] ?? id] ?? 0) + n;
  s.bag = bag;
  const flags: Save['flags'] = {};
  for (const [k, v] of Object.entries(s.flags)) flags[FLAGS[k] ?? k] = typeof v === 'string' ? FLAG_VALUES[v] ?? v : v;
  s.flags = flags;
  if (typeof s.score !== 'number') s.score = 0; // saves from before the ranking
  return s;
}
