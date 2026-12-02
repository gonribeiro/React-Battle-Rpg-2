// Game data: types, moves, species and items.

export type ElementType = 'normal' | 'water' | 'fire' | 'grass' | 'poison' | 'shadow';

export const TYPE_NAME: Record<ElementType, string> = {
  normal: 'Normal', water: 'Água', fire: 'Fogo', grass: 'Planta', poison: 'Veneno', shadow: 'Sombra',
};

export const TYPE_COLOR: Record<ElementType, string> = {
  normal: '#d8d2c2', water: '#4aa8ff', fire: '#ff7a2f', grass: '#62d45c', poison: '#b862e0', shadow: '#8a5cff',
};

const EFFECTIVENESS: Partial<Record<ElementType, Partial<Record<ElementType, number>>>> = {
  water: { fire: 1.5, grass: 0.67, water: 0.67 },
  fire: { grass: 1.5, poison: 1.5, shadow: 1.5, water: 0.67, fire: 0.67 },
  grass: { water: 1.5, fire: 0.67, grass: 0.67 },
  poison: { grass: 1.5, poison: 0.67, shadow: 0.67 },
  shadow: { normal: 1.5, shadow: 0.67 },
  normal: { shadow: 0.67 },
};

export function effectiveness(moveType: ElementType, targetType: ElementType): number {
  return EFFECTIVENESS[moveType]?.[targetType] ?? 1;
}

export interface Effect {
  chance?: number; // 0..1, default 1
  selfAtk?: number;
  selfDef?: number;
  targetAtk?: number;
  targetDef?: number;
  poison?: boolean;
  drain?: number; // fraction of the damage recovered
  heal?: number; // fraction of max HP
  cleanse?: boolean; // cures poison
}

export interface Move {
  name: string;
  type: ElementType;
  power: number; // 0 = status move
  accuracy: number;
  effect?: Effect;
  desc: string;
}

export const MOVES: Record<string, Move> = {
  tackle: { name: 'Investida', type: 'normal', power: 5, accuracy: 95, desc: 'Avança com o corpo todo.' },
  scratch: { name: 'Arranhão', type: 'normal', power: 5, accuracy: 100, desc: 'Garras rápidas.' },
  sharp_claw: { name: 'Garra Afiada', type: 'normal', power: 7, accuracy: 95, desc: 'Um corte profundo.' },
  strike: { name: 'Bote', type: 'normal', power: 7, accuracy: 95, desc: 'Ataque súbito.' },
  roar: { name: 'Rugido', type: 'normal', power: 0, accuracy: 100, effect: { selfAtk: 1 }, desc: 'Aumenta o próprio ataque.' },
  bite: { name: 'Mordida', type: 'shadow', power: 6, accuracy: 100, desc: 'Morde com força.' },

  water_jet: { name: "Jato d'Água", type: 'water', power: 6, accuracy: 100, desc: 'Um jato de água pressurizada.' },
  bubbles: { name: 'Bolhas', type: 'water', power: 4, accuracy: 100, effect: { targetAtk: -1, chance: 0.4 }, desc: 'Pode reduzir o ataque do alvo.' },
  hard_shell: { name: 'Casca Dura', type: 'water', power: 0, accuracy: 100, effect: { selfDef: 1 }, desc: 'Aumenta a própria defesa.' },
  wave: { name: 'Onda Forte', type: 'water', power: 9, accuracy: 95, desc: 'Uma onda poderosa.' },
  tsunami: { name: 'Tsunami', type: 'water', power: 12, accuracy: 85, desc: 'Uma muralha de água.' },

  ember: { name: 'Brasa', type: 'fire', power: 6, accuracy: 100, desc: 'Pequenas chamas.' },
  flamethrower: { name: 'Lança-Chamas', type: 'fire', power: 9, accuracy: 95, desc: 'Um rio de fogo.' },
  fire_blast: { name: 'Rajada Ígnea', type: 'fire', power: 12, accuracy: 85, desc: 'Uma explosão de fogo.' },

  vine_whip: { name: 'Chicote de Vinha', type: 'grass', power: 6, accuracy: 100, desc: 'Vinhas como chicotes.' },
  leech_seed: { name: 'Semente Drenante', type: 'grass', power: 5, accuracy: 100, effect: { drain: 0.5 }, desc: 'Rouba vida do alvo.' },
  firm_root: { name: 'Raiz Firme', type: 'grass', power: 0, accuracy: 100, effect: { selfDef: 1, heal: 0.15 }, desc: 'Defesa e um pouco de vida.' },
  root_fury: { name: 'Raiz Furiosa', type: 'grass', power: 9, accuracy: 95, desc: 'Raízes rompem o chão.' },
  forest_fury: { name: 'Fúria da Floresta', type: 'grass', power: 12, accuracy: 85, desc: 'A floresta inteira ataca.' },

  toxic_mist: { name: 'Névoa Tóxica', type: 'poison', power: 3, accuracy: 90, effect: { poison: true, chance: 0.7 }, desc: 'Costuma envenenar.' },
  acid: { name: 'Ácido', type: 'poison', power: 5, accuracy: 100, effect: { poison: true, chance: 0.2 }, desc: 'Pode envenenar.' },
  mud_shot: { name: 'Jato de Lama', type: 'poison', power: 7, accuracy: 95, effect: { poison: true, chance: 0.1 }, desc: 'Lama tóxica.' },
  sting: { name: 'Ferroada', type: 'poison', power: 7, accuracy: 95, desc: 'Ferrão afiado.' }, // doesn't poison (author's choice)
  fang: { name: 'Presa Afiada', type: 'poison', power: 6, accuracy: 95, desc: 'Mordida rápida e certeira.' },

  shadow_wing: { name: 'Asa Sombria', type: 'shadow', power: 6, accuracy: 100, desc: 'Asas cortantes como lâminas.' },
  abyssal_cry: { name: 'Grito Abissal', type: 'shadow', power: 0, accuracy: 100, effect: { targetAtk: -1, targetDef: -1 }, desc: 'Reduz ataque e defesa do alvo.' },
  abyssal_claw: { name: 'Garra Abissal', type: 'shadow', power: 8, accuracy: 95, desc: 'Garras envoltas em trevas.' },
  abyss_pulse: { name: 'Pulso do Abismo', type: 'shadow', power: 10, accuracy: 90, desc: 'Uma onda de energia escura.' },
};

export interface Base { hp: number; atk: number; def: number; spd: number }

export interface Species {
  name: string;
  img: string;
  type: ElementType;
  base: Base;
  xp: number; // experience it yields
  learnset: [number, string][]; // [level, move]
  evolution?: { into: string; level: number };
  filter?: string; // color variation
  flies?: boolean;
  big?: boolean;
  facesRight?: boolean; // which way the art faces (default: left/front)
  aura?: string; // color of the aura that tints the screen when it appears in a line (e.g. Abissal)
  desc: string;
}

const I = (n: string) => `img/monsters/${n}.webp`; // art with transparent background

export const SPECIES: Record<string, Species> = {
  marolinho: {
    facesRight: true,
    name: 'Marolinho', img: I('marolinho'), type: 'water', base: { hp: 6, atk: 3, def: 3, spd: 4 }, xp: 55,
    learnset: [[1, 'tackle'], [1, 'water_jet'], [7, 'bubbles'], [11, 'hard_shell'], [14, 'wave'], [21, 'tsunami']],
    evolution: { into: 'maremoto', level: 18 },
    desc: 'Calmo e leal. Equilibrado em tudo.',
  },
  faiscal: {
    facesRight: true,
    name: 'Faíscal', img: I('faiscal'), type: 'fire', base: { hp: 5, atk: 4, def: 2, spd: 5 }, xp: 55,
    learnset: [[1, 'scratch'], [1, 'ember'], [7, 'roar'], [11, 'bite'], [14, 'flamethrower'], [21, 'fire_blast']],
    evolution: { into: 'fornalha', level: 18 },
    desc: 'Impulsivo e veloz. Bate forte, mas aguenta pouco.',
  },
  raizudo: {
    facesRight: true,
    name: 'Raizudo', img: I('raizudo'), type: 'grass', base: { hp: 8, atk: 3, def: 3, spd: 2 }, xp: 55,
    learnset: [[1, 'tackle'], [1, 'vine_whip'], [7, 'leech_seed'], [11, 'firm_root'], [14, 'root_fury'], [21, 'forest_fury']],
    evolution: { into: 'raizao', level: 18 },
    desc: 'Teimoso e resistente. Muita vida, pouca força.',
  },
  labareda: {
    facesRight: true,
    name: 'Labareda', img: I('labareda'), type: 'fire', base: { hp: 12, atk: 3, def: 3, spd: 4 }, xp: 120, flies: true,
    learnset: [[1, 'sharp_claw'], [1, 'ember'], [5, 'roar'], [10, 'flamethrower'], [18, 'fire_blast']],
    desc: 'Um voador de fogo misterioso.',
  },
  maremoto: {
    facesRight: true,
    name: 'Maremoto', img: I('marolinho'), type: 'water', base: { hp: 8, atk: 4, def: 4, spd: 5 }, xp: 120,
    filter: 'saturate(1.6) contrast(1.15) brightness(1.05)', big: true,
    learnset: [[1, 'tackle'], [1, 'water_jet'], [7, 'bubbles'], [11, 'hard_shell'], [14, 'wave'], [18, 'tsunami']],
    desc: 'A forma evoluída de Marolinho.',
  },
  fornalha: {
    facesRight: true,
    name: 'Fornalha', img: I('faiscal'), type: 'fire', base: { hp: 7, atk: 6, def: 3, spd: 6 }, xp: 120,
    filter: 'saturate(1.7) contrast(1.2) hue-rotate(-12deg)', big: true,
    learnset: [[1, 'scratch'], [1, 'ember'], [7, 'roar'], [11, 'bite'], [14, 'flamethrower'], [18, 'fire_blast']],
    desc: 'A forma evoluída de Faíscal.',
  },
  raizao: {
    facesRight: true,
    name: 'Raizão', img: I('raizudo'), type: 'grass', base: { hp: 11, atk: 4, def: 5, spd: 3 }, xp: 120,
    filter: 'saturate(1.6) contrast(1.15) hue-rotate(10deg)', big: true,
    learnset: [[1, 'tackle'], [1, 'vine_whip'], [7, 'leech_seed'], [11, 'firm_root'], [14, 'root_fury'], [18, 'forest_fury']],
    desc: 'A forma evoluída de Raizudo.',
  },

  nevoento: {
    name: 'Nevoento', img: I('nevoento'), type: 'poison', base: { hp: 4, atk: 2, def: 4, spd: 3 }, xp: 45, flies: true,
    learnset: [[1, 'tackle'], [1, 'toxic_mist'], [6, 'acid']], desc: 'Uma nuvem de gás com olhos.',
  },
  esgotinho: {
    name: 'Esgotinho', img: I('esgotinho'), type: 'poison', base: { hp: 6, atk: 2, def: 4, spd: 2 }, xp: 50,
    learnset: [[1, 'tackle'], [1, 'acid'], [8, 'mud_shot']], desc: 'Lodo que ganhou vida.',
  },
  jararaca: {
    name: 'Jararaca', img: I('jararaca'), type: 'poison', base: { hp: 6, atk: 3, def: 3, spd: 5 }, xp: 60,
    learnset: [[1, 'strike'], [1, 'bite'], [6, 'fang']], desc: 'Serpente rápida e traiçoeira.',
  },
  escorpioso: {
    name: 'Escorpioso', img: I('escorpioso'), type: 'poison', base: { hp: 2, atk: 4, def: 2, spd: 4 }, xp: 60, // little HP for its strong attack (22 HP at level 6, the story battle)
    learnset: [[1, 'sharp_claw'], [1, 'sting']], desc: 'Escorpião de carapaça dura.',
  },
  abissal: {
    aura: '#9a3cff',
    name: 'Abissal', img: I('abissal'), type: 'shadow', base: { hp: 11, atk: 3, def: 3, spd: 5 }, xp: 160, flies: true, big: true, // 103 HP at level 10: still a boss, but the secret ending can be won
    learnset: [[1, 'shadow_wing'], [1, 'abyssal_cry'], [1, 'abyssal_claw'], [12, 'abyss_pulse']], desc: 'Um voador de uma espécie jamais vista.',
  },
};

export interface Item {
  name: string;
  desc: string;
  type: 'heal' | 'fullHeal' | 'attack' | 'antidote' | 'revive';
  amount?: number;
  battleOnly?: boolean;
}

export const ITEMS: Record<string, Item> = {
  heal: { name: 'Cura', desc: 'Restaura 40 de vida.', type: 'heal', amount: 40 },
  attack_up: { name: 'Aumentar Ataque', desc: 'Aumenta muito o ataque durante a batalha.', type: 'attack', battleOnly: true },
  antidote: { name: 'Antídoto', desc: 'Cura o envenenamento.', type: 'antidote' },
};
