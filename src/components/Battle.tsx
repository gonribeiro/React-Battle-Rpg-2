import { useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import { SPECIES, MOVES, ITEMS, TYPE_COLOR, TYPE_NAME, effectiveness } from '../game/data';
import { evolve, game, gainXp, makeMon, nameOf, stats, xpFor, type Mon, type LevelEvent } from '../game/state';
import type { BattleCfg, BattleResult } from '../game/director';
import { clamp, computeHit, d6 } from '../game/battle';
import { pushHandler, type Btn } from '../game/input';
import { playMusic, sfx } from '../game/audio';
import { BattleBackground, BattlePlatform } from './SceneView';

type Side = 'p' | 'e';
type Anim = 'enter' | 'idle' | 'lunge' | 'hit' | 'faint' | 'evolve' | 'out' | 'block';
type Phase = 'busy' | 'menu' | 'moves' | 'items' | 'switch' | 'fleeConfirm';
type Action = { k: 'move'; id: string } | { k: 'item'; id: string } | { k: 'switch'; i: number } | { k: 'flee' };
interface Mods { atk: number; def: number }
interface Pop { id: number; side: Side; text: string; cls: string }
interface Fx { side: Side; color: string; k: number }

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let popId = 0;

export default function Battle({ cfg, onEnd }: { cfg: BattleCfg; onEnd: (r: BattleResult) => void }) {
  const party = useRef<Mon[]>(cfg.party ?? game.s.party).current;
  const enemies = useRef<Mon[]>(cfg.enemies.map((e) => {
    const m = makeMon(e.sp, e.lv);
    if (e.hp != null) m.hp = clamp(e.hp, 1, m.hp);
    return m;
  })).current;
  const st = useRef({
    pi: Math.max(0, party.findIndex((m) => m.hp > 0)),
    ei: 0,
    pm: { atk: 0, def: 0 } as Mods,
    em: { atk: 0, def: 0 } as Mods,
    ended: false,
    forced: false,
    pick: null as null | ((i: number) => void),
  }).current;

  const [, force] = useReducer((x: number) => x + 1, 0);
  const [msg, setMsg] = useState('');
  const [sub, setSub] = useState('');
  const [phase, setPhase] = useState<Phase>('busy');
  const [cur, setCur] = useState(0);
  const [pa, setPa] = useState<Anim>('enter');
  const [ea, setEa] = useState<Anim>('enter');
  const [pops, setPops] = useState<Pop[]>([]);
  const [fx, setFx] = useState<Fx | null>(null);
  const [shake, setShake] = useState(false);
  const [flash, setFlash] = useState(false);
  const skip = useRef<null | (() => void)>(null);

  const P = () => party[st.pi];
  const E = () => enemies[st.ei];

  const say = (t: string, ms = 1000) => new Promise<void>((res) => {
    setMsg(t);
    let done = false;
    const finish = () => { if (done) return; done = true; skip.current = null; res(); };
    skip.current = finish;
    setTimeout(finish, ms);
  });

  const pop = (side: Side, text: string, cls: string) => {
    const id = ++popId;
    setPops((p) => [...p, { id, side, text, cls }]);
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1100);
  };

  const doShake = () => { setShake(true); setTimeout(() => setShake(false), 420); };

  function toMenu() {
    setSub('');
    setMsg(`O que ${nameOf(P())} vai fazer?`);
    setCur(0);
    setPhase('menu');
  }

  function pickEnemyMove(): string {
    const e = E();
    const tP = SPECIES[P().sp].type;
    const tE = SPECIES[e.sp].type;
    const ws = e.moves.map((id) => {
      const g = MOVES[id];
      if (!g.power) {
        const ef = g.effect ?? {};
        if (ef.heal) return e.hp < stats(e).maxHp * 0.5 ? 8 : 0.3;
        if (ef.selfAtk) return st.em.atk < 2 ? 3 : 0.3;
        if (ef.targetAtk || ef.targetDef) return st.pm.def > -2 ? 3 : 0.3;
        return 1;
      }
      return g.power * effectiveness(g.type, tP) * (g.type === tE ? 1.2 : 1);
    });
    const tot = ws.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot;
    for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r < 0) return e.moves[i]; }
    return e.moves[0];
  }

  async function act(side: Side, id: string) {
    const atk = side === 'p' ? P() : E();
    const def = side === 'p' ? E() : P();
    const g = MOVES[id];
    const am = side === 'p' ? st.pm : st.em;
    const dm = side === 'p' ? st.em : st.pm;
    const other: Side = side === 'p' ? 'e' : 'p';
    const setA = side === 'p' ? setPa : setEa;
    const setD = side === 'p' ? setEa : setPa;
    setSub('');
    await say(`${nameOf(atk)} usou ${g.name}!`, 650);
    setA('lunge');
    sfx('swing');
    await sleep(260);
    if (Math.random() * 100 >= g.accuracy) {
      setA('idle');
      sfx('miss');
      await say('Errou!', 700);
      return;
    }
    if (g.power > 0) {
      const sa = stats(atk);
      const sd = stats(def);
      const aR = d6();
      const dR = d6();
      setSub(`dados: ataque ${aR} × defesa ${dR}`);
      const { blocked, dmg, mult, crit } = computeHit({ attacker: atk, defender: def, moveId: id, atkStage: am.atk, defStage: dm.def, atkRoll: aR, defRoll: dR });
      if (blocked) {
        setA('idle');
        setD('block');
        sfx('block');
        await sleep(380);
        setD('idle');
        await say(`${nameOf(def)} defendeu!`, 800);
        return;
      }
      setFx({ side: other, color: TYPE_COLOR[g.type], k: Date.now() });
      setD('hit');
      sfx(crit ? 'crit' : 'hit');
      if (crit || dmg >= sd.maxHp * 0.3) doShake();
      if (crit) { setFlash(true); setTimeout(() => setFlash(false), 110); }
      def.hp = Math.max(0, def.hp - dmg);
      pop(other, String(dmg), crit ? 'crit' : mult > 1 ? 'super' : mult < 1 ? 'weak' : '');
      force();
      await sleep(450);
      setA('idle');
      setD('idle');
      if (crit) await say('Golpe crítico!', 650);
      if (mult > 1) await say('É super eficaz!', 750);
      else if (mult < 1) await say('Não foi muito eficaz...', 750);
      if (g.effect?.drain && atk.hp > 0) {
        const h = Math.max(1, Math.round(dmg * g.effect.drain));
        atk.hp = Math.min(sa.maxHp, atk.hp + h);
        pop(side, `+${h}`, 'heal');
        force();
        await say(`${nameOf(atk)} drenou a vida do oponente!`, 750);
      }
    } else {
      await sleep(150);
      setA('idle');
    }
    const ef = g.effect;
    if (!ef) return;
    if (ef.chance !== undefined && Math.random() > ef.chance) return;
    if (ef.selfAtk) { am.atk = clamp(am.atk + ef.selfAtk, -3, 4); sfx('buff'); force(); await say(`O ataque de ${nameOf(atk)} aumentou!`, 750); }
    if (ef.selfDef) { am.def = clamp(am.def + ef.selfDef, -3, 4); sfx('buff'); force(); await say(`A defesa de ${nameOf(atk)} aumentou!`, 750); }
    if (ef.targetAtk && def.hp > 0) { dm.atk = clamp(dm.atk + ef.targetAtk, -3, 4); sfx('debuff'); force(); await say(`O ataque de ${nameOf(def)} diminuiu!`, 750); }
    if (ef.targetDef && def.hp > 0) { dm.def = clamp(dm.def + ef.targetDef, -3, 4); sfx('debuff'); force(); await say(`A defesa de ${nameOf(def)} diminuiu!`, 750); }
    if (ef.poison && def.hp > 0 && !def.poisoned && SPECIES[def.sp].type !== 'poison') {
      def.poisoned = true;
      sfx('poison');
      force();
      await say(`${nameOf(def)} foi envenenado!`, 800);
    }
    if (ef.heal) {
      const max = stats(atk).maxHp;
      const h = Math.min(max - atk.hp, Math.round(max * ef.heal));
      if (h > 0) { atk.hp += h; sfx('heal'); pop(side, `+${h}`, 'heal'); force(); await say(`${nameOf(atk)} recuperou vida!`, 750); }
    }
    if (ef.cleanse && atk.poisoned) { atk.poisoned = false; force(); await say('O veneno foi purificado!', 700); }
  }

  async function showEvents(m: Mon, ev: LevelEvent[]) {
    for (const e of ev) {
      if (e.kind === 'level') { sfx('levelup'); force(); await say(`${nameOf(m)} subiu para o nível ${e.lv}!`, 1100); }
      else if (e.kind === 'learn') await say(`${nameOf(m)} aprendeu ${MOVES[e.move!].name}!`, 1100);
      else await say(`${nameOf(m)} esqueceu ${MOVES[e.old!].name} e aprendeu ${MOVES[e.move!].name}!`, 1400);
    }
  }

  async function doEvolve(m: Mon) {
    const formerName = nameOf(m);
    const active = m === P();
    await say(`O quê? ${formerName} está evoluindo!`, 1100);
    if (active) setPa('evolve');
    sfx('evolve');
    await sleep(1300);
    const ev = evolve(m);
    force();
    if (active) setPa('idle');
    sfx('levelup');
    await say(`${formerName} evoluiu para ${nameOf(m)}!`, 1400);
    await showEvents(m, ev);
  }

  async function finish(outcome: BattleResult['outcome']) {
    if (st.ended) return;
    st.ended = true;
    // poison persists after the battle (cure: Antidote)
    await sleep(outcome === 'win' ? 500 : 300);
    onEnd({ outcome, enemyHp: E().hp, enemyMax: stats(E()).maxHp, playerHp: P().hp, playerMax: stats(P()).maxHp });
  }

  function pickSwitch(): Promise<number> {
    return new Promise((res) => {
      st.forced = true;
      st.pick = (i) => { st.forced = false; st.pick = null; res(i); };
      setMsg('Escolha o próximo monstrinho.');
      setCur(party.findIndex((m) => m.hp > 0));
      setPhase('switch');
    });
  }

  async function checkFaints(): Promise<false | 'end' | 'next'> {
    const e = E();
    if (e.hp <= 0) {
      setEa('faint');
      sfx('faint');
      await say(`${nameOf(e)} foi derrotado!`, 1000);
      const sp = SPECIES[e.sp];
      const base = Math.floor((sp.xp * e.lv) / 5 * (cfg.trainer ? 1.3 : 1) * (cfg.boss ? 1.5 : 1));
      const p = P();
      if (p.hp > 0) {
        const ev = gainXp(p, base);
        force();
        await say(`${nameOf(p)} ganhou ${base} de experiência!`, 900);
        await showEvents(p, ev);
      }
      for (const m of party) {
        if (m === p || m.hp <= 0) continue;
        const ev = gainXp(m, Math.floor(base / 2));
        await showEvents(m, ev);
      }
      if (st.ei < enemies.length - 1) {
        st.ei++;
        st.em = { atk: 0, def: 0 };
        setEa('enter');
        force();
        await sleep(500);
        setEa('idle');
        await say(`${cfg.trainer ?? 'O oponente'} enviou ${nameOf(E())}!`, 1000);
        return 'next';
      }
      playMusic('victory');
      game.s.battles++;
      await say(cfg.trainer ? `Você venceu ${cfg.trainer}!` : 'Vitória!', 1100);
      // against the boss, evolution is handled by the secret ending scene
      if (!cfg.party && !cfg.boss) {
        for (const m of party) {
          const evolution = SPECIES[m.sp].evolution;
          if (evolution && m.lv >= evolution.level && m.hp > 0) await doEvolve(m);
        }
      }
      await finish('win');
      return 'end';
    }
    const p = P();
    if (p.hp <= 0) {
      setPa('faint');
      sfx('faint');
      await say(`${nameOf(p)} não aguenta mais!`, 1000);
      if (!party.some((m) => m.hp > 0)) {
        await say(party.length > 1 ? 'Nenhum monstrinho pode mais lutar...' : 'Adriana perdeu a batalha...', 1200);
        await finish('lose');
        return 'end';
      }
      const i = await pickSwitch();
      setPhase('busy');
      st.pi = i;
      st.pm = { atk: 0, def: 0 };
      setPa('enter');
      force();
      await sleep(450);
      setPa('idle');
      await say(`Vai, ${nameOf(P())}!`, 800);
      return 'next';
    }
    return false;
  }

  async function useItem(id: string) {
    const it = ITEMS[id];
    const p = P();
    const max = stats(p).maxHp;
    game.give(id, -1);
    await say(`Adriana usou ${it.name}!`, 700);
    if (it.type === 'heal' || it.type === 'fullHeal') {
      const h = it.type === 'heal' ? Math.min(it.amount!, max - p.hp) : max - p.hp;
      p.hp += h;
      sfx('heal');
      pop('p', `+${h}`, 'heal');
      force();
      await say(`${nameOf(p)} recuperou ${h} de vida!`, 900);
    } else if (it.type === 'attack') {
      st.pm.atk = clamp(st.pm.atk + 2, -3, 4);
      sfx('buff');
      force();
      await say(`${nameOf(p)} ganhou muito mais ataque!`, 900);
    } else if (it.type === 'antidote') {
      p.poisoned = false;
      sfx('heal');
      force();
      await say(`${nameOf(p)} não está mais envenenado!`, 900);
    } else if (it.type === 'revive') {
      const m = party.find((x) => x.hp <= 0)!;
      m.hp = Math.floor(stats(m).maxHp / 2);
      sfx('heal');
      force();
      await say(`${nameOf(m)} se recuperou e pode lutar de novo!`, 1000);
    }
  }

  async function doSwitch(i: number) {
    await say(`Volte, ${nameOf(P())}!`, 600);
    setPa('out');
    await sleep(350);
    st.pi = i;
    st.pm = { atk: 0, def: 0 };
    setPa('enter');
    force();
    await sleep(450);
    setPa('idle');
    await say(`Vai, ${nameOf(P())}!`, 700);
  }

  async function tryFlee(): Promise<boolean> {
    const diff = stats(P()).spd - stats(E()).spd;
    if (Math.random() < clamp(0.6 + diff * 0.04, 0.3, 0.95)) {
      sfx('run');
      await say('Adriana e seu monstrinho fugiram!', 900);
      await finish('flee');
      return true;
    }
    await say('Não conseguiram fugir!', 800);
    return false;
  }

  async function turn(a: Action) {
    setPhase('busy');
    const eMove = pickEnemyMove();
    // Strict alternation: speed only decides who opens the battle (see opening);
    // from then on it's always player, then enemy. The same side never attacks twice in a row.
    const order: Side[] = ['p', 'e'];
    const enemyAtStart = st.ei;
    for (const side of order) {
      if (side === 'p') {
        if (P().hp <= 0) continue;
        if (a.k === 'move') await act('p', a.id);
        else if (a.k === 'item') await useItem(a.id);
        else if (a.k === 'switch') await doSwitch(a.i);
        else if (await tryFlee()) return;
      } else {
        if (st.ei !== enemyAtStart || E().hp <= 0) continue;
        await act('e', eMove);
      }
      const r = await checkFaints();
      if (r === 'end') return;
      if (r === 'next') { toMenu(); return; }
    }
    for (const side of ['p', 'e'] as Side[]) {
      const m = side === 'p' ? P() : E();
      if (m.hp > 0 && m.poisoned) {
        const dmg = Math.max(1, Math.floor(stats(m).maxHp / 12));
        m.hp = Math.max(0, m.hp - dmg);
        sfx('poison');
        pop(side, String(dmg), 'poison');
        force();
        await say(`${nameOf(m)} sofre com o veneno!`, 800);
        const r = await checkFaints();
        if (r === 'end') return;
        if (r === 'next') { toMenu(); return; }
      }
    }
    toMenu();
  }

  // HP in the red (20% or less): repeated alert beep while it lasts
  const lowHp = P().hp > 0 && P().hp <= stats(P()).maxHp * 0.2;
  useEffect(() => {
    if (!lowHp) return;
    sfx('alert');
    const id = setInterval(() => { if (!st.ended) sfx('alert'); }, 1400);
    return () => clearInterval(id);
  }, [lowHp]);

  // Opening
  useEffect(() => {
    (async () => {
      playMusic(cfg.music ?? (cfg.boss ? 'boss' : 'battle'));
      await sleep(550);
      setEa('idle');
      setPa('idle');
      const en = nameOf(E());
      if (cfg.trainer) {
        await say(`${cfg.trainer} quer lutar!`, 1000);
        await say(`${cfg.trainer} enviou ${en}!`, 900);
      } else if (cfg.boss) await say(`${en} ataca!`, 1200);
      else await say(`Um ${en} agressivo apareceu!`, 1100);
      await say(`Vai, ${nameOf(P())}!`, 800);
      // Who opens: enemy surprise/charge, or the fastest (tie: coin flip).
      // "We attack first" (firstStrike) guarantees the opening to the player.
      const vp = stats(P()).spd;
      const ve = stats(E()).spd;
      const enemyOpens = cfg.surprise || (!cfg.firstStrike && (ve > vp || (ve === vp && Math.random() < 0.5)));
      if (enemyOpens) {
        await say(cfg.surprise ? (cfg.openingMessage ?? 'É um ataque surpresa!') : `${nameOf(E())} é mais rápido!`, 800);
        await act('e', pickEnemyMove());
        const r = await checkFaints();
        if (r === 'end') return;
      }
      toMenu();
    })();
  }, []);

  // "Equipe" only makes sense when Adriana has more than one monster
  const MENU = party.length > 1 ? ['Lutar', 'Itens', 'Equipe', 'Fugir'] : ['Lutar', 'Itens', 'Fugir'];
  const bagItems = Object.keys(game.s.bag).filter((k) => game.item(k) > 0 && ITEMS[k]);

  function itemUseful(id: string) {
    const it = ITEMS[id];
    const p = P();
    if (it.type === 'heal' || it.type === 'fullHeal') return p.hp < stats(p).maxHp;
    if (it.type === 'antidote') return !!p.poisoned;
    if (it.type === 'attack') return st.pm.atk < 4;
    if (it.type === 'revive') return party.some((m) => m.hp <= 0);
    return true;
  }

  function select(i: number) {
    if (phase === 'menu') {
      sfx('confirm');
      const option = MENU[i];
      if (option === 'Lutar') { setPhase('moves'); setCur(0); setMsg('Escolha um golpe.'); }
      else if (option === 'Itens') {
        if (!bagItems.length) { setMsg('A mochila está vazia.'); return; }
        setPhase('items'); setCur(0); setMsg('Escolha um item.');
      } else if (option === 'Equipe') {
        setPhase('switch'); setCur(st.pi); setMsg('Trocar de monstrinho?');
      } else {
        if (!cfg.canFlee) { setMsg('Não dá para fugir desta batalha!'); sfx('bump'); return; }
        setPhase('fleeConfirm'); setCur(0); setMsg('Tem certeza que quer fugir?');
      }
    } else if (phase === 'moves') {
      sfx('confirm');
      void turn({ k: 'move', id: P().moves[i] });
    } else if (phase === 'items') {
      const id = bagItems[i];
      if (!itemUseful(id)) { sfx('bump'); setMsg('Não terá efeito agora.'); return; }
      sfx('confirm');
      void turn({ k: 'item', id });
    } else if (phase === 'fleeConfirm') {
      if (i === 0) { sfx('confirm'); void turn({ k: 'flee' }); }
      else backToFlee();
    } else if (phase === 'switch') {
      const m = party[i];
      if (m.hp <= 0) { sfx('bump'); setMsg(`${nameOf(m)} não pode lutar.`); return; }
      if (i === st.pi && !st.forced) { sfx('bump'); setMsg(`${nameOf(m)} já está lutando!`); return; }
      if (st.forced && i === st.pi) { sfx('bump'); return; }
      sfx('confirm');
      if (st.pick) st.pick(i);
      else void turn({ k: 'switch', i });
    }
  }

  // cancelling the flee goes back to the menu with the cursor on "Fugir"
  function backToFlee() {
    sfx('cancel');
    toMenu();
    setCur(MENU.indexOf('Fugir'));
  }

  const count = phase === 'fleeConfirm' ? 2 : phase === 'menu' ? MENU.length : phase === 'moves' ? P().moves.length : phase === 'items' ? bagItems.length : party.length;

  useEffect(() => pushHandler((b: Btn) => {
    if (phase === 'busy') { if (b === 'a' || b === 'b') skip.current?.(); return; }
    if (b === 'a') { select(cur); return; }
    if (b === 'b' || b === 'start') {
      if (phase === 'menu') { const f = MENU.indexOf('Fugir'); if (cur !== f) { sfx('blip'); setCur(f); } } // B moves the cursor to "Fugir"
      else if (phase === 'fleeConfirm') backToFlee();
      else if (!st.forced) { sfx('cancel'); toMenu(); }
      return;
    }
    let n = cur;
    if (phase === 'menu' || phase === 'moves') {
      if (b === 'left') n = cur % 2 === 1 ? cur - 1 : cur;
      if (b === 'right') n = cur % 2 === 0 && cur + 1 < count ? cur + 1 : cur;
      if (b === 'up') n = cur >= 2 ? cur - 2 : cur;
      if (b === 'down') n = cur + 2 < count ? cur + 2 : cur;
    } else {
      if (b === 'up' || b === 'left') n = Math.max(0, cur - 1);
      if (b === 'down' || b === 'right') n = Math.min(count - 1, cur + 1);
    }
    if (n !== cur) { sfx('blip'); setCur(n); }
  }), [phase, cur, count]);

  const p = P();
  const e = E();
  const remaining = enemies.length - st.ei;

  return (
    <div className={`battle bg-${cfg.bg ?? 'river'}${shake ? ' shake' : ''}`}>
      <BattleBackground id={cfg.bg ?? 'river'} />
      {flash && <div className="b-flash" />}
      <div className="b-field">
        <Hud m={e} side="e" mods={st.em} extra={enemies.length > 1 ? remaining : 0} />
        <MonView m={e} side="e" anim={ea} fx={fx?.side === 'e' ? fx : null} pops={pops.filter((x) => x.side === 'e')} bg={cfg.bg ?? 'river'} />
        <MonView m={p} side="p" anim={pa} fx={fx?.side === 'p' ? fx : null} pops={pops.filter((x) => x.side === 'p')} bg={cfg.bg ?? 'river'} />
        <Hud m={p} side="p" mods={st.pm} />
      </div>
      <div className="b-bottom">
        <div className="b-msg">
          <p>{msg}</p>
          {sub && <small>{sub}</small>}
        </div>
        {phase !== 'busy' && (
          <div className={`b-cmd b-${phase}`}>
            {phase === 'fleeConfirm' && ['Sim, fugir', 'Não'].map((t, i) => (
              <button key={t} className={cur === i ? 'sel' : ''} onClick={() => { setCur(i); select(i); }}>{t}</button>
            ))}
            {phase === 'menu' && MENU.map((t, i) => (
              <button key={t} className={cur === i ? 'sel' : ''} onClick={() => { setCur(i); select(i); }}>{t}</button>
            ))}
            {phase === 'moves' && p.moves.map((id, i) => {
              const g = MOVES[id];
              return (
                <button key={id} className={cur === i ? 'sel' : ''} onClick={() => { setCur(i); select(i); }} style={{ '--tc': TYPE_COLOR[g.type] } as CSSProperties}>
                  <span>{g.name}</span>
                  <small>{TYPE_NAME[g.type]} · {g.power ? `poder ${g.power}` : 'status'}</small>
                </button>
              );
            })}
            {phase === 'items' && bagItems.map((id, i) => (
              <button key={id} className={cur === i ? 'sel' : ''} onClick={() => { setCur(i); select(i); }}>
                <span>{ITEMS[id].name} ×{game.item(id)}</span>
                <small>{ITEMS[id].desc}</small>
              </button>
            ))}
            {phase === 'switch' && party.map((m, i) => {
              const s = stats(m);
              return (
                <button key={i} className={`${cur === i ? 'sel' : ''}${m.hp <= 0 ? ' ko' : ''}`} onClick={() => { setCur(i); select(i); }}>
                  <span>{nameOf(m)} Nv {m.lv}{i === st.pi ? ' (lutando)' : ''}</span>
                  <small>Vida {m.hp}/{s.maxHp}{m.poisoned ? ' · envenenado' : ''}</small>
                </button>
              );
            })}
            {phase !== 'menu' && phase !== 'fleeConfirm' && !st.forced && <button className="back" onClick={() => { sfx('cancel'); toMenu(); }}>Voltar</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function Hud({ m, side, mods, extra = 0 }: { m: Mon; side: Side; mods: Mods; extra?: number }) {
  const s = stats(m);
  const sp = SPECIES[m.sp];
  const pct = (m.hp / s.maxHp) * 100;
  const color = pct > 50 ? '#4ade80' : pct > 20 ? '#facc15' : '#ef4444';
  const xpPct = ((m.xp - xpFor(m.lv)) / (xpFor(m.lv + 1) - xpFor(m.lv))) * 100;
  const arrow = (v: number) => (v > 0 ? '▲'.repeat(Math.min(v, 3)) : '▼'.repeat(Math.min(-v, 3)));
  return (
    <div className={`hud hud-${side}`}>
      <div className="hud-top">
        <b>{sp.name}</b>
        <span>Nv {m.lv}</span>
      </div>
      <div className="hud-tags">
        <span className="type-badge" style={{ background: TYPE_COLOR[sp.type] }}>{TYPE_NAME[sp.type]}</span>
        {m.poisoned && <span className="tag poison">ENVENENADO</span>}
        {mods.atk !== 0 && <span className="tag">ATQ {arrow(mods.atk)}</span>}
        {mods.def !== 0 && <span className="tag">DEF {arrow(mods.def)}</span>}
        {extra > 1 && <span className="tag">restam {extra}</span>}
      </div>
      <div className="hp"><i style={{ width: `${pct}%`, background: color }} /></div>
      {side === 'p' && (
        <>
          <div className="hp-num">{m.hp} / {s.maxHp}</div>
          <div className="xp"><i style={{ width: `${Math.max(0, Math.min(100, xpPct))}%` }} /></div>
        </>
      )}
    </div>
  );
}

function MonView({ m, side, anim, fx, pops, bg }: { m: Mon; side: Side; anim: Anim; fx: Fx | null; pops: Pop[]; bg: string }) {
  const sp = SPECIES[m.sp];
  // The player stands on the left facing right; the enemy on the right facing left.
  const mirror = side === 'p' ? !sp.facesRight : !!sp.facesRight;
  return (
    <div className={`b-mon b-${side} a-${anim}${sp.big ? ' big' : ''}${mirror ? ' mirror' : ''}`}>
      <BattlePlatform id={bg} />
      <div className={`b-bob${sp.flies ? ' flies' : ''}`}>
        <div className="b-art" style={{ backgroundImage: `url(${sp.img})`, filter: sp.filter }} />
      </div>
      {fx && (
        <div key={fx.k} className="b-fx" style={{ '--c': fx.color } as CSSProperties}>
          {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ '--a': `${i * 45}deg` } as CSSProperties} />)}
        </div>
      )}
      {pops.map((p) => <span key={p.id} className={`b-pop ${p.cls}`}>{p.text}</span>)}
    </div>
  );
}
