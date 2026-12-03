// Story scripts run against a fake UI: progression, conditions, saves and the three endings.
import { beforeEach, describe, expect, it } from 'vitest';
import * as S from '../../src/game/story';
import { game, makeMon } from '../../src/game/state';
import { installFakeUi, type FakeUi } from './fakeUi';

let ui: FakeUi;
const f = (k: string) => game.flag(k);
const flags = (...ks: string[]) => ks.forEach((k) => game.set(k));
const withStarter = (lv = 8) => { game.s.party = [makeMon('marolinho', lv)]; };
const said = (text: string) => ui.texts().some((t) => t.includes(text));

beforeEach(() => { ui = installFakeUi(); });

describe('intro and riverbank', () => {
  it('intro: starter chosen, scenes shown, game saved at the riverbank', async () => {
    ui.starter = 'faiscal';
    await S.intro();
    expect(game.s.party.map((m) => m.sp)).toEqual(['faiscal']);
    expect(game.s.party[0].lv).toBe(5);
    expect(ui.lines.filter((l) => l.img?.startsWith('scene:')).map((l) => l.img)).toEqual(['scene:doctor', 'scene:moon', 'scene:sewer']);
    expect(game.s.map).toBe('riverbank');
    expect(game.hasSave()).toBe(true);
  });

  it('Seu Zé gives a Cura only once', async () => {
    await S.ze();
    await S.ze();
    expect(game.item('heal')).toBe(3);
  });
});

describe('factory', () => {
  beforeEach(() => withStarter());

  it('entrance: surprise battle, then the ground floor', async () => {
    await S.factoryEntrance();
    expect(ui.battles[0]).toMatchObject({ enemies: [{ sp: 'nevoento' }], surprise: true });
    expect(f('b1')).toBe(true);
    expect(game.s.map).toBe('factory');
  });

  it('losing any mandatory battle is the bad ending: save deleted, back to the title', async () => {
    game.save();
    ui.outcomes = ['lose'];
    await S.factoryEntrance();
    expect(ui.cards.at(-1)).toEqual(['Tente novamente.', 'FIM DE JOGO']);
    expect(game.hasSave()).toBe(false);
    expect(ui.titleShown).toBe(1);
  });

  it('light switch toggles on and off and saves', async () => {
    await S.lightSwitch();
    expect(f('factory_light')).toBe(true);
    expect(said('Ainda tem energia elétrica')).toBe(true);
    await S.lightSwitch();
    expect(f('factory_light')).toBe(false);
    ui.answers = [1]; // "Deixar"
    await S.lightSwitch();
    expect(f('factory_light')).toBe(false);
    expect(ui.questions[0]).toContain('Apertar?');
  });

  it('control room computer shows the message once and shuts off', async () => {
    await S.controlRoomComputer();
    expect(said('Nova mensagem recebida. Clique para abrir.')).toBe(true);
    expect(f('pc_off')).toBe(true);
    ui.lines = [];
    await S.controlRoomComputer();
    expect(ui.texts()).toEqual(['[O monitor está desligado.]']);
  });

  it('seeing the machines is said only once', async () => {
    await S.seeMachines();
    await S.seeMachines();
    expect(ui.texts().filter((t) => t.includes('A fábrica está funcionando?')).length).toBe(1);
  });

  it.each([
    [[], 'lanterna do meu celular'],
    [['flashlight'], 'sem pilhas'],
    [['batteries'], 'se ao menos eu tivesse uma lanterna'],
    [['flashlight', 'batteries'], 'documento'],
  ])('stairs stay closed with %j (Adriana explains what is missing)', async (have, hint) => {
    flags(...(have as string[]));
    expect(await S.factoryStairs()).toBe(false);
    expect(said(hint as string)).toBe(true);
    expect(game.s.map).not.toBe('basement');
  });

  it('with flashlight, batteries and the document: goes down and says "Nossa, que fedor!" only the first time', async () => {
    flags('flashlight', 'batteries', 'factory_doc');
    expect(await S.factoryStairs()).toBe(true);
    expect(game.s.map).toBe('basement');
    expect(ui.lines.some((l) => l.img === 'scene:stairs')).toBe(true);
    expect(ui.texts().at(-1)).toBe('"Nossa, que fedor!"');
    ui.lines = [];
    await S.factoryStairs();
    expect(said('fedor')).toBe(false);
  });

  it('flashlight and batteries comment on each other', async () => {
    await S.findBatteries();
    await S.findFlashlight();
    expect(said('Com as pilhas que eu peguei')).toBe(true);
  });
});

describe('basement', () => {
  beforeEach(() => { withStarter(10); flags('b1', 'b2', 'flashlight', 'batteries', 'factory_doc', 'went_down'); });

  it('two battles in a row; the second enemy attacks first', async () => {
    await S.basementSeen();
    expect(ui.battles.map((b) => b.enemies[0].sp)).toEqual(['jararaca', 'escorpioso']);
    expect(ui.battles[0].firstStrike).toBe(true);
    expect(ui.battles[1].surprise).toBe(true);
    expect(f('b4')).toBe(true);
  });

  it('the metal door starts the chase: flashlight breaks, chase song, diary says to run', async () => {
    flags('b3', 'b4');
    await S.basementDoor();
    expect(f('chase')).toBe(true);
    expect(f('flashlight_broken')).toBe(true);
    expect(S.objective()).toContain('Fugir');
  });

  it('each chase scare happens once', async () => {
    flags('chase');
    await S.chaseScare(0)();
    await S.chaseScare(0)();
    expect(ui.texts().filter((t) => t === '"Devo fugir!"').length).toBe(1);
  });
});

describe('score', () => {
  beforeEach(() => withStarter(10));

  it('each mandatory win adds points (items in the bag and HP left count)', async () => {
    game.s.bag = { heal: 2, attack_up: 1 };
    ui.hpLeft = [0.5];
    await S.factoryEntrance();
    expect(game.s.score).toBe(100 + 300 + 50);
    ui.hpLeft = [1];
    await S.officeAmbush();
    expect(game.s.score).toBe(450 + 100 + 300 + 100 + 250);
  });

  it('both basement battles score', async () => {
    flags('b1', 'b2', 'flashlight', 'batteries', 'factory_doc', 'went_down');
    game.s.bag = {};
    await S.basementSeen();
    expect(game.s.score).toBe(2 * (100 + 100 + 250));
  });

  it.each([
    ['the sheet on the table', () => S.contaminationSheet(), 'egg_sheet'],
    ['the "Gon" comic on the bookshelf', () => S.gonComic(), 'egg_gon'],
    ['the computer message', () => S.controlRoomComputer(), 'egg_pc'],
  ])('hidden secret: %s gives +100 once', async (_name, act, flag) => {
    await act();
    await act();
    expect(game.s.score).toBe(100);
    expect(f(flag as string)).toBe(true);
    expect(game.hasSave(), 'saved, so the points are not lost').toBe(true);
  });

  it('all three secrets: +300', async () => {
    await S.contaminationSheet(); await S.gonComic(); await S.controlRoomComputer();
    expect(game.s.score).toBe(300);
  });

  it('random encounters give no points (only experience)', async () => {
    await S.randomEncounter('esgotinho', 3);
    expect(ui.battles[0].wild).toBe(true);
    expect(game.s.score).toBe(0);
  });

  it('losing a random encounter is the bad ending and shows the score screen', async () => {
    game.s.score = 700;
    ui.outcomes = ['lose'];
    await S.randomEncounter('esgotinho', 3);
    expect(ui.finalScores).toEqual([{ score: 700, monster: 'marolinho', ending: 'bad' }]);
  });

  it('a lost mandatory battle scores nothing', async () => {
    ui.outcomes = ['lose'];
    await S.factoryEntrance();
    expect(ui.finalScores[0]).toMatchObject({ score: 0, ending: 'bad' });
  });
});

describe('Abissal and the endings', () => {
  const reachStairs = () => { flags('b1', 'b2', 'b3', 'b4', 'chase_started', 'chase'); game.save(); };

  it('checkpoint at the top of the stairs, then the boss battle', async () => {
    withStarter(10);
    reachStairs();
    ui.outcomes = ['win'];
    await S.basementStairs();
    expect(ui.battles[0]).toMatchObject({ enemies: [{ sp: 'abissal' }], boss: true, music: 'boss', bg: 'abyss' });
    expect(ui.lines.some((l) => l.mon === 'abissal' && l.t === '"É um..."')).toBe(true);
  });

  it('secret ending: beating Abissal evolves the monster, credits, save deleted', async () => {
    withStarter(10);
    reachStairs();
    ui.outcomes = ['win'];
    await S.basementStairs();
    expect(f('route')).toBe('secret');
    expect(game.s.party[0].sp).toBe('maremoto');
    expect(ui.cards.at(-1)).toEqual(['Você finalizou o jogo com o final secreto', 'Parabéns!']);
    expect(ui.credits).toBe(1);
    expect(game.hasSave()).toBe(false);
    expect(game.hasCheckpoint()).toBe(false);
    // win vs Abissal (full HP, the 4 starting items still in the bag) + secret bonus
    expect(ui.finalScores).toEqual([{ score: 100 + 400 + 100 + 250 + 1000, monster: 'maremoto', ending: 'secret' }]);
  });

  it('good ending: lose, Labareda rescues and wins', async () => {
    withStarter(10);
    reachStairs();
    ui.outcomes = ['lose', 'win'];
    await S.basementStairs();
    expect(ui.battles[1].party?.[0].sp).toBe('labareda');
    // the hospital part has no image (the doctor scene shows a person, not the monster)
    expect(ui.lines.filter((l) => l.img?.startsWith('scene:'))).toEqual([]);
    expect(ui.battles[1].enemies[0].hp).toBeUndefined(); // Abissal comes back at full HP
    expect(ui.battles[1].party![0].lv).toBe(ui.battles[1].enemies[0].lv); // Labareda at Abissal's level
    expect(f('route')).toBe('good');
    expect(ui.cards.at(-1)).toEqual(['Você finalizou o jogo', 'Parabéns!']);
    expect(game.hasSave()).toBe(false);
    // only Labareda's win scores (the first loss doesn't); the ranking keeps Adriana's own monster
    expect(ui.finalScores).toEqual([{ score: 100 + 400 + 100 + 250, monster: 'marolinho', ending: 'good' }]);
  });

  it('bad ending: Labareda loses too — text only, no portraits', async () => {
    withStarter(10);
    reachStairs();
    ui.outcomes = ['lose', 'lose'];
    await S.basementStairs();
    expect(ui.cards.at(-1)).toEqual(['Tente novamente.', 'FIM DE JOGO']);
    expect(f('epilogue')).toBe(true);
    expect(game.hasSave()).toBe(false);
    expect(ui.credits).toBe(0);
    expect(ui.finalScores).toEqual([{ score: 0, monster: 'marolinho', ending: 'bad' }]);
  });
});
