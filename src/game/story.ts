// Game script: the original story of React Battle RPG (v1), now explorable.
// It ends at the same point as v1 (battle against Abissal and the three endings).
import { d, type BattleResult, type Line } from './director';
import { SPECIES, ITEMS } from './data';
import { evolve, game, makeMon, nameOf, stats } from './state';
import { TOUCH } from './input';
import { battleScore, SCORE, type EASTER_EGGS } from './score';

const f = (k: string) => game.flag(k);
const set = (k: string, v: number | boolean | string = true) => game.set(k, v);
const L = (...l: (string | Line)[]) => d.lines(l);
const speaker = (who: string) => (t: string): Line => ({ t, who });
const leader = () => game.s.party[0];
const leaderName = () => (leader() ? nameOf(leader()) : 'seu monstrinho');

// ---------- helpers ----------

/** Adds the points of a won mandatory battle (random encounters never call this: no points, only XP). */
function scoreWin(r: BattleResult) {
  const items = Object.values(game.s.bag).reduce((a, n) => a + n, 0);
  game.s.score += battleScore({ items, hp: r.playerHp, maxHp: r.playerMax }).total;
}

/** Hidden secret found: extra points, once per playthrough. */
async function easterEgg(flag: (typeof EASTER_EGGS)[number]) {
  if (f(flag)) return;
  set(flag);
  game.s.score += SCORE.easterEgg;
  d.sfx('levelup');
  d.toast(`Segredo encontrado! +${SCORE.easterEgg} pontos`);
  game.save();
}

/** End of a playthrough: shows the score and offers to send it to the ranking. */
async function endScore(ending: 'bad' | 'good' | 'secret') {
  await d.scoreScreen({ score: game.s.score, monster: game.s.party[0]?.sp ?? '', ending });
}

/**
 * Defeat in any battle before the final one, mandatory or random (as in v1): it's the BAD ENDING.
 * The playthrough ends: the save is deleted and the only option is to start over.
 */
export async function defeatEnding() {
  set('epilogue');
  await L('[Adriana perde a batalha!]');
  d.music(null);
  await d.fade(true);
  d.black(true);
  await d.fade(false);
  game.deleteSave();
  await d.card('Tente novamente.', 'FIM DE JOGO');
  await endScore('bad');
  d.black(false);
  d.title();
}

/**
 * Random encounter (tall grass, dark places). Optional: no points and no save, but it still gives experience.
 * Losing it is the bad ending, like any defeat.
 */
export async function randomEncounter(sp: string, lv: number) {
  const r = await d.battle({ enemies: [{ sp, lv }], wild: true, canFlee: true });
  if (r.outcome === 'lose') await defeatEnding();
}

/** Any defeat is the bad ending (aliases kept for compatibility). */
export const gameOver = () => defeatEnding();
export const whiteout = () => defeatEnding();

export function pickUpItem(flag: string, item: string, n: number) {
  return async () => {
    if (f(flag)) return;
    set(flag);
    await d.give(item, n, ITEMS[item].name);
    game.save();
  };
}

// ---------- Intro ----------

export async function intro() {
  d.black(true);
  d.music('river');
  await L(
    '[Há um ano.]',
    '[Devido a problemas na rede de saneamento básico, a população recebe água com altos níveis de geosmina. Segundo as autoridades, não é nocivo à saúde.]',
    { t: '[Entretanto, há três dias, médicos relatam receber pacientes graves, informando ter passado mal depois de beber a água mesmo filtrada.]', img: 'scene:doctor' },
    '[A repórter Adriana, do Jornal da Noite, decide investigar. Mas ela não vai sozinha...]',
  );
  const sp = await d.starter();
  game.s.party = [makeMon(sp, 5)];
  await d.card('Uma investigação do Jornal da Noite', 'A Fábrica');
  await L(
    '[Gravando pelo celular]',
    { t: '"4 de abril, 3 horas da madrugada."', img: 'scene:moon' },
    '"Minhas investigações sobre a água me trouxeram a uma fábrica abandonada no interior do estado."',
    { t: '"Passei o dia observando à distância e, mesmo abandonada, uma grande quantidade de um estranho líquido saía por canos da fábrica direto para o rio. E não parece ser simplesmente esgoto."', img: 'scene:sewer' },
    '"Se alguém está causando tudo isso, eu vou descobrir. Aqui é a repórter Adriana do Jornal da Noite."',
  );
  set('intro');
  d.warp('riverbank', [8, 18], 'up'); // in front of the car, on the path
  game.s.rest = { map: 'riverbank', x: game.s.x, y: game.s.y, dir: 'up' };
  d.black(false);
  game.save();
  await d.wait(300);
  await L(
    TOUCH
      ? '[Direcional: andar · A: interagir · B segurado: correr · MOCHILA: itens, diário e mais.]'
      : '[Setas/WASD: andar · Z/Enter: interagir · X segurado: correr · Esc: mochila (itens, diário e mais).]',
    speaker('Adriana')('Aqui está muito escuro. Vou ligar a lanterna.'),
  );
}

// ---------- Riverbank ----------

export async function ze() {
  const Z = speaker('Seu Zé');
  const A = speaker('Adriana');
  if (!f('ze')) {
    set('ze');
    await L(
      Z('Opa! Quase me matou de susto, moça.'),
      A('O que o senhor está fazendo aqui?'),
      Z('Pesquei aqui a vida inteira, mas agora só venho de noite ver essa gosma descendo dos canos. E você, quem é?'),
      A('Eu me chamo Adriana. Sou repórter do Jornal da Noite.'),
      Z('Repórter, é? Então anota aí: faz semanas que não sai um peixe vivo desse rio.'),
      Z('E de madrugada aparecem uns bichos estranhos no mato. Agressivos que só vendo.'),
      Z('Leva isso aqui. Minha neta trabalha numa farmácia, sempre me enche disso.'),
    );
    await d.give('heal', 1, 'Cura');
    await L(Z('A entrada da fábrica é do outro lado. Contorna o rio pela direita.'));
    return;
  }
  await L(Z('Contorna o rio pela direita, moça. E cuidado no mato alto.'));
}

export async function riverbankSign() {
  await L('[Placa enferrujada: "PROPRIEDADE PRIVADA. ENTRADA PROIBIDA." Embaixo, um adesivo novo: "Hidrovale Saneamento".]');
  set('hidrovale_sign');
}

export async function factoryEntrance(): Promise<boolean> {
  if (!f('b1')) {
    await L('[Adriana dá a volta pelo rio e chega à única entrada. Ao entrar na fábrica, é surpreendida!]');
    const r = await d.battle({ enemies: [{ sp: 'nevoento', lv: 4 }], surprise: true, bg: 'factory' });
    if (r.outcome !== 'win') { await defeatEnding(); return true; }
    scoreWin(r);
    set('b1');
    await L(
      { t: '"Que susto! Fomos atacados de repente."', portrait: 'scared' },
      '"Pelo que sei, não é comum avistar essa espécie nessa região."',
    );
  }
  await d.travel('factory', '4', 'up');
  return true;
}

// ---------- Factory ----------

export async function officeAmbush() {
  if (f('b2')) return;
  await L(
    { t: '[Adriana caminha pela fábrica e acessa algumas salas do prédio em busca de informações.]', img: 'scene:office' },
    '[Ao acessar uma das salas, um novo ataque acontece!]',
  );
  const r = await d.battle({ enemies: [{ sp: 'esgotinho', lv: 5 }], surprise: true });
  if (r.outcome !== 'win') { await defeatEnding(); return; }
  scoreWin(r);
  set('b2');
  game.save();
  await L(
    '"Ok, ok... Temos que tomar mais cuidado. Dois ataques de surpresa, não quero um terceiro."',
    '"Aquela outra espécie também não é comum nessa região. Ambos estavam com um comportamento estranho. Escondendo-se na escuridão, atacando de surpresa e muito agressivos."',
  );
}

export async function officeDocument() {
  const firstTime = !f('factory_doc');
  set('factory_doc');
  await L(
    '[Uma pasta caída no chão: "Química Paraná Ltda. — Encerramento das atividades".]',
    '"A fábrica faliu há anos. Então quem é que continua despejando coisas no rio?"',
  );
  if (firstTime) game.save();
}

export async function controlRoomComputer() {
  if (f('pc_off')) { await L('[O monitor está desligado.]'); return; }
  await L('[Na tela: "Nova mensagem recebida. Clique para abrir."]');
  // before opening, the computer shuts itself off
  d.sfx('cancel');
  set('pc_off');
  d.refresh();
  await L('[Antes que Adriana consiga clicar, o computador se desliga sozinho.]', '"Que estranho..."');
  await easterEgg('egg_pc');
  game.save();
}

export async function factoryStairs(): Promise<boolean> {
  const firstTime = !f('went_down');
  if (firstTime) {
    const hasFlashlight = !!f('flashlight');
    const hasBatteries = !!f('batteries');
    const hasLight = hasFlashlight && hasBatteries;
    const speeches: string[] = [];
    if (!hasFlashlight && !hasBatteries) speeches.push('"Está muito escuro lá embaixo. A lanterna do meu celular não consegue iluminar muito bem."');
    else if (hasFlashlight && !hasBatteries) speeches.push('"Está muito escuro lá embaixo. Tenho uma lanterna, mas ela está sem pilhas."');
    else if (!hasFlashlight && hasBatteries) speeches.push('"Está muito escuro lá embaixo. Tenho pilhas... se ao menos eu tivesse uma lanterna."');
    if (!f('factory_doc')) {
      speeches.push(hasLight
        ? '"Antes de descer, quero entender o que era esta fábrica. Deve haver algum documento nos escritórios."'
        : '"E antes de descer, quero entender o que era esta fábrica. Deve haver algum documento nos escritórios."');
    }
    if (speeches.length) { await L(...speeches); return false; }
    set('went_down');
    await L(
      '"Está muito escuro lá embaixo... Ainda bem que eu tenho a lanterna."',
      '[Adriana coloca as pilhas na lanterna e a acende.]',
      { t: '[Adriana avista uma escada que leva ao subsolo da fábrica. Ela desce silenciosamente temendo um novo ataque surpresa.]', img: 'scene:stairs' },
    );
  }
  await d.travel('basement', '1', 'down');
  if (firstTime) await L('"Nossa, que fedor!"');
  return true;
}

/** First time Adriana sees the machines running in the hall. */
export async function seeMachines() {
  if (f('saw_machines')) return;
  set('saw_machines');
  await L('"A fábrica está funcionando?"');
}

/** Sheet on the office table. */
export async function contaminationSheet() {
  await L('[Uma folha sobre a mesa: "Níveis de contaminação: ALTO".]', '"O resto da folha está rasgado..."');
  await easterEgg('egg_sheet');
}

/** The bookshelf with the "Gon" comic (the author's comic). */
export async function gonComic() {
  await L('[Uma história em quadrinhos chamada...]', '[Gon?]');
  await easterEgg('egg_gon');
}

/** Ground-floor bookshelves: each one holds something different. */
export function bookshelf(...texts: string[]) {
  return async () => { await L(...texts); };
}

export async function lightSwitch() {
  if (f('factory_light')) {
    // light on: pressing again turns it off
    const c = await d.choose('O interruptor do totem está ligado. Apertar?', ['Apertar', 'Deixar'], 1);
    if (c !== 0) return;
    d.sfx('door');
    set('factory_light', false);
    d.refresh();
    await L('[As lâmpadas do térreo se apagam. A escuridão volta a tomar conta.]');
    game.save();
    return;
  }
  const c = await d.choose('Um totem com um interruptor velho no meio do corredor. Apertar?', ['Apertar', 'Deixar'], 1);
  if (c !== 0) return;
  d.sfx('door');
  d.flash('#ffffff');
  set('factory_light');
  d.refresh();
  await L('[As lâmpadas do térreo piscam... e acendem. Algumas estão queimadas, mas agora dá para enxergar melhor.]');
  if (!f('light_seen')) { set('light_seen'); await L('"Ainda tem energia elétrica numa fábrica abandonada há anos? Estranho."'); }
  game.save();
}

export async function findFlashlight() {
  if (f('flashlight')) return;
  set('flashlight');
  d.sfx('item');
  await L('[Adriana encontra uma lanterna caída no chão, ao lado das máquinas!]');
  if (f('batteries')) await L('"Uma lanterna! Com as pilhas que eu peguei, ela deve funcionar."');
  else await L('"Está sem pilhas, mas vou pegar. Pode ser útil para alguma coisa."');
  game.save();
}

export async function findBatteries() {
  if (f('batteries')) return;
  set('batteries');
  d.sfx('item');
  await L('[Adriana encontra uma caixa de pilhas no chão. Pilhas novas... estranho, num lugar abandonado.]');
  if (f('flashlight')) await L('"Pilhas! Agora a lanterna que eu peguei vai funcionar."');
  else await L('"Vou pegar. Podem ser úteis para alguma coisa."');
  game.save();
}

// ---------- Basement ----------

/** On entering the basement hall: Adriana sees the two monsters and the battles start right away. */
export async function basementSeen() {
  if (f('b4')) return;
  if (!f('seen_monsters')) {
    set('seen_monsters');
    await L('[No fim do subsolo da fábrica, Adriana avista dois monstrinhos.]');
  }
  await basementMonsters();
}

export async function basementMonsters() {
  if (f('b4')) return;
  if (!f('b3')) {
    await L('"Dessa vez, somos nós que atacaremos primeiro."');
    const r = await d.battle({ enemies: [{ sp: 'jararaca', lv: 6 }], firstStrike: true });
    if (r.outcome !== 'win') { await defeatEnding(); return; }
    scoreWin(r);
    set('b3');
    game.save();
    await L('[Mal o primeiro monstrinho cai, o outro avança para cima deles!]', '"Vitória garantida, vamos para a próxima!"');
  } else {
    await L('[O outro monstrinho continua lá e avança para cima deles!]');
  }
  // the second one charges: it attacks first
  const r2 = await d.battle({ enemies: [{ sp: 'escorpioso', lv: 6 }], surprise: true, openingMessage: 'Escorpioso avança primeiro!' });
  if (r2.outcome !== 'win') { await defeatEnding(); return; }
  scoreWin(r2);
  set('b4');
  await L('"Vencemos, vencemos! Quatro vitórias só hoje!"', '"E aquilo ali no fundo... parece uma porta."');
  game.checkpoint();
  d.toast('Ponto de controle salvo');
}

export async function chaseScene() {
  set('pending', false);
  set('chase_started');
  await L('[Porém...]');
  d.sfx('roar');
  d.shake();
  await L('[Um rugido surge das sombras.]');
  set('eyes');
  d.refresh();
  await L('[Olhos parecem observá-la.]', { t: '"Nada bom."', portrait: 'scared' }, '[Algo corre ferozmente na direção de Adriana!]');
  // in the scare, the flashlight falls and breaks: the basement goes almost completely dark again
  d.sfx('block');
  d.flash('#000');
  set('flashlight_broken');
  d.refresh();
  await L('[No susto, a lanterna escapa da mão de Adriana, bate no chão e se quebra.]');
  // with the tremor, debris falls and blocks the way she came
  d.sfx('explosion');
  d.shake();
  set('chase');
  d.refresh();
  await L('[Com o tremor, caixas, barris e canos despencam pelo subsolo!]', '"O caminho... está bloqueado! Preciso achar outra saída!"', '[Adriana liga a lanterna do celular.]');
  // the chase is playable: the player runs to the stairs while red eyes blink in the dark
  set('eyes', false);
  set('chase');
  d.music('chase'); // the chase's own music
  d.sfx('roar');
  d.shake();
  await L('[Corra para a escada!]');
}

/** Scares during the chase: something crashes down near Adriana, at three points of the route (once each). */
const SCARES: [string, string][] = [
  ['[Um cano despenca do teto, logo atrás de Adriana!]', '"Devo fugir!"'],
  ['[Caixas desabam com um estrondo. Algo se arrasta no escuro, cada vez mais perto.]', '"Ele está se aproximando!"'],
  ['[Um rugido sacode o subsolo, e pedaços do teto caem por todos os lados!]', '"Socorro!"'],
];
export function chaseScare(n: number) {
  return async () => {
    if (!f('chase') || f(`scare${n}`)) return;
    set(`scare${n}`);
    d.sfx(n === 2 ? 'roar' : 'explosion');
    d.shake();
    d.flash('#000');
    await L(...SCARES[n]);
  };
}

/** Basement stairs: normally go up to the ground floor; during the chase, continue the Abissal scene. */
export async function basementStairs(): Promise<boolean> {
  if (!f('chase')) {
    await d.travel('factory', [25, 16], 'left');
    return true;
  }
  set('chase', false);
  d.music(null);
  await d.fade(true);
  d.black(true);
  await d.fade(false);
  // climbing the stairs: the screen shakes on every line
  for (const speech of [
    '[Adriana foge subindo as escadas. No desespero, deixa o seu celular cair no chão.]',
    '[O que a persegue sente dificuldades em passar pelas estreitas escadas, sobe se debatendo e isso o atrasa.]',
    '[Enquanto ele se debate, pisa no celular, quebrando-o.]',
  ]) {
    d.shake();
    d.sfx('hit');
    await d.say(speech);
  }
  d.warp('factory', [24, 16], 'left');
  d.music(null);
  // checkpoint at the top of the stairs: continuing or retrying restarts from here (reveal + battle)
  set('pending', 'abissal');
  game.checkpoint();
  d.toast('Ponto de controle salvo');
  d.black(false);
  await abissalAppears();
  return true;
}

/** Abissal reveals itself on the ground floor and the battle starts (restarts from here on continue/retry). */
async function abissalAppears() {
  set('pending', false);
  set('chase', false);
  d.music(null);
  d.sfx('roar');
  d.tremor(true); // Abissal appears: the screen shakes nonstop until the battle starts
  await L(
    '[Adriana sai das escadas e corre. O que a perseguia também consegue sair e levanta voo. Adriana se surpreende...!]',
    // the reveal, in pieces, with Abissal on screen and everything shaking
    { t: '"Eu..."', mon: 'abissal', portrait: 'scared' },
    { t: '"Eu não acredito..."', mon: 'abissal', portrait: 'scared' },
    { t: '"Ele..."', mon: 'abissal', portrait: 'scared' },
    { t: '"É um..."', mon: 'abissal', portrait: 'scared' },
  );
  d.tremor(false);
  const r = await d.battle({ enemies: [{ sp: 'abissal', lv: 10 }], boss: true, music: 'boss', bg: 'abyss' });
  if (r.outcome === 'win') { scoreWin(r); game.s.score += SCORE.secretEnding; await secretEnding(); return; }
  await rescueScene();
}

async function rescueScene() {
  await L(
    '[Adriana perde a batalha!]',
    { t: '"Não temos como vencê-lo..."', portrait: 'despair' },
    '[Adriana abraça seu monstrinho enquanto o oponente prepara um último golpe.]',
    { t: '"É o fim..."', portrait: 'despair' },
  );
  // the rescue: first something arrives (without showing who), then a glow,
  // and only at the explosion does Labareda appear
  await L('[Na direção oposta, algo voa rapidamente até eles e defende o ataque!]');
  d.sfx('cracking'); // the ceiling cracks...
  await d.glow(2600); // ...and light comes in from above, stronger and stronger, until it fills the screen
  d.flash('#ffffff');
  d.sfx('collapse'); // the roof collapses: Labareda bursts in
  d.sfx('explosion');
  d.tremor(true); // the roof collapses: the screen shakes nonstop until the battle
  d.flash('#ff9a40');
  d.shake();
  await L(
    { t: '[Uma grande explosão acontece!]', mon: 'labareda' },
    { t: '[Um novo monstro surge, destruindo completamente o telhado!]', mon: 'labareda' },
    { t: '[E uma grande batalha começa!]', mon: 'labareda' },
  );
  d.tremor(false);
  const labareda = makeMon('labareda', 10); // same level as Abissal (author's choice)
  const r = await d.battle({
    enemies: [{ sp: 'abissal', lv: 10 }], // back at full HP (author's choice)
    party: [labareda], boss: true, music: 'boss', bg: 'abyss',
  });
  if (r.outcome === 'win') { scoreWin(r); await goodEnding(); }
  else await badEnding();
}

async function badEnding() {
  set('epilogue'); // bad ending: text only, no portraits
  await L(
    { t: '"NÃO!"', portrait: 'despair' },
    '[Adriana abraça seu monstrinho enquanto o oponente prepara um último golpe.]',
    '[Ambos são atingidos por um feroz ataque!]',
  );
  d.music(null);
  d.black(true);
  game.deleteSave(); // bad ending: the playthrough ends, the only option is to start over
  await d.card('Tente novamente.', 'FIM DE JOGO');
  await endScore('bad');
  d.black(false);
  d.title();
}

async function goodEnding() {
  set('route', 'good');
  d.music('relief'); // safe: the tension goes, relief comes in
  await L(
    { t: '"Vencemos! Estamos a salvo!"', portrait: 'happy' },
    '[Ambos os monstros, após o último ataque, interrompem a batalha.]',
    '[Eles voam em diferentes direções, deixando a fábrica para trás.]',
    `[Adriana mais que depressa socorre ${leaderName()}.]`,
    { t: '"Você necessita de cuidados urgentes!"', portrait: 'worried' },
    '[Adriana corre para o seu carro e acelera até a cidade em busca de um centro médico.]',
  );
  await d.fade(true);
  d.black(true);
  await d.fade(false);
  const E = speaker('Enfermeira');
  const A = speaker('Adriana');
  await L(
    '[...]',
    '[Horas mais tarde.]', // no image: the doctor scene shows a person in bed, not the monster
    E('Você deve ir para casa. Já informamos que ele não corre mais nenhum perigo. Nós ligaremos assim que ele tiver alta.'),
    { ...A('Obrigada pela preocupação. Mas estou bem aqui.'), portrait: 'worried' },
    E('Tudo bem. Se precisar de algo, pode me chamar.'),
    { ...A('Obrigada.'), portrait: 'worried' },
    '[Adriana fica sozinha.]',
    { t: '"Afinal, o que era aquilo que nos atacou e por que todos naquela fábrica estavam com um comportamento muito agressivo? ... ...Será que possui alguma relação com aquela água sendo jogada no rio e as doenças...?"', portrait: 'worried' },
    '[...]',
    '[Dias depois.]',
    { t: '"Você tem certeza que quer me acompanhar? ...Ha ha, tudo bem! ...Mas dessa vez teremos mais cuidado. Não quero te ver no hospital novamente."', portrait: 'happy' },
    '"As autoridades ignoraram a nossa história e o jornal me proibiu de continuar com essa investigação temendo pela nossa segurança. Mas uma boa jornalista não corre da notícia."',
    '"Vamos! Dessa vez, nós iremos descobrir tudo o que está acontecendo."',
  );
  await theEnd(false);
}

async function secretEnding() {
  set('route', 'secret');
  const m = leader();
  const formerName = nameOf(m);
  const canEvolve = !!SPECIES[m.sp].evolution; // if it already evolved through training, the scene skips the transformation
  await L(
    '[Adriana e seu monstrinho lutam bravamente! Mas são atingidos por um poderoso ataque! Ambos caem muito feridos no chão.]',
    { t: '"Ele é forte demais..."', portrait: 'despair' },
    '[O monstrinho de Adriana se levanta com muitas dificuldades.]',
    { t: '"Pare, por favor, não lute mais..."', portrait: 'despair' },
    { t: '"Fuja."', portrait: 'despair' },
  );
  if (canEvolve) {
    await L({ t: '[O monstrinho de Adriana começa a tomar uma nova forma!]', mon: m.sp });
    d.sfx('evolve');
    d.flash('#ffffff');
    m.lv += 2;
    evolve(m);
    m.hp = stats(m).maxHp;
    await L(
      { t: '"Você está... Evoluindo!"', mon: m.sp },
      `[${formerName} evoluiu para ${nameOf(m)}!]`,
      '[Ele se torna mais forte e prepara um novo ataque!]',
    );
  } else {
    await L({ t: `[${formerName} reúne as últimas forças e prepara um novo ataque!]`, mon: m.sp });
  }
  await L('"Mais uma vez... Ataque com força total!"');
  d.sfx('explosion');
  d.flash('#ffffff');
  d.shake();
  await L(
    '[Um grande golpe é lançado e uma explosão acontece!]',
    '[Ferido, o oponente foge da batalha.]',
  );
  d.music('relief'); // victory: relief until the end
  await L(
    { t: '"Vencemos! Vencemos! Vencemos!"', portrait: 'happy' },
    '[Alguns minutos depois. Adriana se recupera um pouco da batalha.]',
    { t: '"Não se preocupe, eu estou bem. Mas olhe, o celular com todos os registros está destruído."', portrait: 'worried' },
    '[Adriana deixa a fábrica.]',
    '"Aquela água parou de jorrar. Não sei o que está acontecendo com este lugar, o porquê de aqueles monstros estarem tão agressivos. E ainda há aquele voador em uma forma jamais vista."',
    { t: '"Vamos, meu amigo, nós temos uma grande matéria a investigar!"', portrait: 'happy' },
  );
  await d.fade(true);
  d.black(true);
  await d.fade(false);
  await theEnd(true);
}

/** End of the game (as in v1): congratulations, credits and back to the title screen. */
async function theEnd(secret: boolean) {
  set('finished');
  game.deleteSave(); // the playthrough ends: no "Continuar", only "Novo jogo"
  await d.card(secret ? 'Você finalizou o jogo com o final secreto' : 'Você finalizou o jogo', 'Parabéns!');
  await L(secret
    ? '[Espero que tenha se divertido com essa miniaventura! Até mais!]'
    : '[Jogue novamente e tente alcançar o final secreto! Até mais!]');
  await d.credits();
  await endScore(secret ? 'secret' : 'good');
  d.black(false);
  d.title();
}

// ---------- Basement door ----------

export async function basementDoor() {
  // after the two monsters, trying to open the door triggers Abissal's chase
  if (f('b4') && !f('chase_started')) {
    await L(
      '[Adriana tenta abrir a porta de metal. Está trancada.]',
      '"Uma porta reforçada e trancada... numa fábrica abandonada há anos?"',
    );
    await chaseScene();
    return;
  }
  await L('[Uma porta de metal reforçada.]');
}

// ---------- Diary ----------

export function objective(): string {
  if (!f('b1')) return 'Contornar o rio pela direita até a entrada da fábrica.';
  if (!f('b2')) return 'Investigar as salas da fábrica.';
  if (!f('b4')) {
    if (!f('went_down')) {
      const missing: string[] = [];
      if (!f('factory_doc')) missing.push('descobrir o que era a fábrica (documento num escritório)');
      if (!f('flashlight')) missing.push('achar uma lanterna');
      if (!f('batteries')) missing.push('achar pilhas');
      if (missing.length) return `Antes de descer ao subsolo: ${missing.join(', ')}.`;
    }
    return 'Descer ao subsolo: a escada fica no almoxarifado, a sala de baixo à direita do térreo.';
  }
  if (!f('chase_started')) return 'Investigar a porta de metal no fundo do subsolo.';
  if (f('chase')) return 'Fugir! Correr até a escada do subsolo.';
  return 'Sobreviver.';
}

export function extras(): string[] {
  return [];
}

export const PENDING: Record<string, () => Promise<void>> = { chaseScene, abissal: abissalAppears };

export const speciesName = (sp: string) => SPECIES[sp]?.name ?? sp;
