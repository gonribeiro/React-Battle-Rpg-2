import { useEffect, useRef, useState, type CSSProperties } from 'react';
import SceneView from './SceneView';
import type { Line, Portrait } from '../game/director';
import { SPECIES, MOVES, ITEMS, TYPE_COLOR, TYPE_NAME } from '../game/data';
import { formatTime, game } from '../game/state';
import { hold, press, pushHandler, TOUCH, type Btn } from '../game/input';
import { getVolumes, isMuted, onAudioChange, playMusic, setMuted, setEffectsVolume, setMusicVolume, sfx, unlockAudio } from '../game/audio';

// ---------- Dialogue with typewriter effect ----------
/** `sameImage`: the previous line showed the same image/monster, so it doesn't replay its entrance. */
export function Dialogue({ line, onDone, sameImage = false }: { line: Line; onDone: () => void; sameImage?: boolean }) {
  let who = line.who;
  let text = line.t;
  let narr = false;
  if (!who && /^\[[\s\S]*\]$/.test(text)) { narr = true; text = text.slice(1, -1); }
  else if (!who && text.startsWith('"')) { who = 'Adriana'; text = text.replace(/^"/, '').replace(/"$/, ''); }
  // Speaker portrait: Adriana on the left; Adriana running and Seu Zé on the right
  // in the bad ending, text only: no portraits
  const portrait: Portrait | null = game.flag('epilogue') ? null
    : line.portrait !== undefined ? line.portrait
    : who === 'Adriana' ? (game.flag('chase') ? 'running' : 'adriana')
    : who === 'Seu Zé' ? 'ze' : null;
  const portraitSide = portrait === 'running' || portrait === 'ze' ? 'side-right' : 'side-left'; // only Seu Zé and Adriana running go on the right
  const [n, setN] = useState(0);
  const nRef = useRef(0);
  useEffect(() => {
    nRef.current = 0;
    setN(0);
    const id = setInterval(() => {
      nRef.current = Math.min(text.length, nRef.current + 1);
      setN(nRef.current);
      if (nRef.current >= text.length) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [text]);
  useEffect(() => pushHandler((b: Btn) => {
    if (b !== 'a' && b !== 'b') return;
    if (nRef.current < text.length) { nRef.current = text.length; setN(text.length); return; }
    sfx('blip');
    onDone();
  }), [text, onDone]);
  const sp = line.mon ? SPECIES[line.mon] : null;
  const done = n >= text.length;
  return (
    <div className={`dlg-wrap${sameImage ? ' same-image' : ''}`} onClick={() => press('a')}>
      {sp?.aura && (
        // colored aura in the background; the pulse phase follows the clock so it doesn't restart on every line
        <div className="aura" style={{ '--aura': sp.aura, animationDelay: `-${(Date.now() % 2400) / 1000}s` } as CSSProperties} />
      )}
      {line.img?.startsWith('scene:') && <SceneView id={line.img.slice('scene:'.length)} />}
      {line.img && !line.img.startsWith('scene:') && (
        <img
          className="dlg-img tall"
          src={line.img}
          alt=""
          // very wide images (like the moon) fill the width; the others, the height
          onLoad={(e) => { const i = e.currentTarget; i.className = `dlg-img ${i.naturalWidth / i.naturalHeight > 2.2 ? 'wide' : 'tall'}`; }}
        />
      )}
      {sp && (
        <div className="dlg-mon" style={sp.aura ? { filter: `drop-shadow(0 0 18px ${sp.aura}) drop-shadow(0 0 6px ${sp.aura})` } : undefined}>
          {/* bobbing phase computed from the clock: it doesn't "jump" when the line changes */}
          <div className={`b-bob${sp.flies ? ' flies' : ''}`} style={{ animationDelay: `-${(Date.now() % (sp.flies ? 2200 : 1700)) / 1000}s` }}>
            <div className="b-art" style={{ backgroundImage: `url(${sp.img})`, filter: sp.filter }} />
          </div>
        </div>
      )}
      <div className={`dlg${narr ? ' narr' : ''}${portrait ? ` with-portrait ${portraitSide}` : ''}`}>
        {portrait && <img className={`speaker ${portraitSide}`} src={`img/characters/${portrait === 'adriana' || portrait === 'ze' ? portrait : `adriana_${portrait}`}.webp`} alt="" />}
        {who && <div className="dlg-who">{who}</div>}
        <p>{text.slice(0, n)}</p>
        {done && <span className="dlg-next">▼</span>}
      </div>
    </div>
  );
}

// ---------- Choice ----------
export function Choice({ q, opts, cancel, onPick }: { q: string; opts: string[]; cancel?: number; onPick: (i: number) => void }) {
  const [cur, setCur] = useState(0);
  useEffect(() => pushHandler((b: Btn) => {
    if (b === 'up' || b === 'left') { setCur((c) => Math.max(0, c - 1)); sfx('blip'); }
    if (b === 'down' || b === 'right') { setCur((c) => Math.min(opts.length - 1, c + 1)); sfx('blip'); }
    if (b === 'a') { sfx('confirm'); onPick(cur); }
    if ((b === 'b' || b === 'start') && cancel !== undefined) { sfx('cancel'); onPick(cancel); }
  }), [cur, opts, cancel, onPick]);
  return (
    <div className="dlg-wrap">
      <div className="choice">
        {opts.map((o, i) => (
          <button key={o} className={cur === i ? 'sel' : ''} onClick={() => { sfx('confirm'); onPick(i); }}>{o}</button>
        ))}
      </div>
      <div className="dlg"><p>{q}</p></div>
    </div>
  );
}

// ---------- Chapter card ----------
export function ChapterCard({ a, b, onDone }: { a: string; b: string; onDone: () => void }) {
  const ready = useRef(false);
  useEffect(() => {
    sfx('save');
    const t1 = setTimeout(() => { ready.current = true; }, 900);
    const t2 = setTimeout(onDone, 3200);
    const pop = pushHandler((k) => { if ((k === 'a' || k === 'b') && ready.current) onDone(); });
    return () => { clearTimeout(t1); clearTimeout(t2); pop(); };
  }, [onDone]);
  return (
    <div className="card" onClick={() => ready.current && onDone()}>
      <small>{a}</small>
      <h2>{b}</h2>
    </div>
  );
}

// ---------- Starter selection ----------
const STARTERS = [
  { sp: 'marolinho', difficulty: 'Normal' },
  { sp: 'faiscal', difficulty: 'Fácil' },
  { sp: 'raizudo', difficulty: 'Difícil' },
];

export function StarterSelect({ onPick }: { onPick: (sp: string) => void }) {
  const [cur, setCur] = useState(0);
  const [confirming, setConfirming] = useState(false); // "Deseja escolher este monstrinho?" window
  const [option, setOption] = useState(0); // 0 = yes, 1 = no
  const chosen = SPECIES[STARTERS[cur].sp];
  const ask = (i: number) => { setCur(i); setOption(0); setConfirming(true); sfx('confirm'); };
  const answer = (yes: boolean) => {
    if (yes) { sfx('confirm'); onPick(STARTERS[cur].sp); }
    else { sfx('cancel'); setConfirming(false); }
  };
  useEffect(() => pushHandler((b: Btn) => {
    if (confirming) {
      if (b === 'up' || b === 'down' || b === 'left' || b === 'right') { setOption((o) => 1 - o); sfx('blip'); }
      else if (b === 'a') answer(option === 0);
      else if (b === 'b' || b === 'start') answer(false);
      return;
    }
    if (b === 'left' || b === 'up') { setCur((c) => (c + 2) % 3); sfx('blip'); }
    if (b === 'right' || b === 'down') { setCur((c) => (c + 1) % 3); sfx('blip'); }
    if (b === 'a') ask(cur);
  }), [cur, confirming, option, onPick]);
  return (
    <div className="starter">
      <h2>Quem acompanha a Adriana?</h2>
      <div className="starter-row">
        {STARTERS.map((o, i) => {
          const s = SPECIES[o.sp];
          return (
            <button key={o.sp} className={`st-card${cur === i ? ' sel' : ''}`} onClick={() => ask(i)}>
              <div className="st-art"><div className="b-bob"><div className="b-art" style={{ backgroundImage: `url(${s.img})` }} /></div></div>
              <div className="st-name">
                <b>{s.name}</b>
                <span className="type-badge" style={{ background: TYPE_COLOR[s.type] }}>{TYPE_NAME[s.type]}</span>
              </div>
              <div className="st-stats">
                {(['hp', 'atk', 'def', 'spd'] as const).map((k) => (
                  <div key={k}><em>{{ hp: 'Vida', atk: 'Ataque', def: 'Defesa', spd: 'Veloc.' }[k]}</em><i style={{ width: `${s.base[k] * 12}%` }} /></div>
                ))}
              </div>
              <small>{s.desc}</small>
              <small className="difficulty">Dificuldade: {o.difficulty}</small>
            </button>
          );
        })}
      </div>
      <p className="st-hint">{TOUCH ? 'Toque em um monstrinho para escolher.' : 'Use as setas e Z para escolher.'}</p>
      {confirming && (
        <div className="st-conf">
          <div className="panel st-conf-box">
            <div className="st-conf-art"><div className="b-bob"><div className="b-art" style={{ backgroundImage: `url(${chosen.img})` }} /></div></div>
            <h3>Deseja escolher {chosen.name}?</h3>
            <button className={option === 0 ? 'sel' : ''} onClick={() => answer(true)}>Sim, continuar</button>
            <button className={option === 1 ? 'sel' : ''} onClick={() => answer(false)}>Não, escolher outro</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Credits ----------
export function Credits({ onDone }: { onDone: () => void }) {
  const [canSkip, setCanSkip] = useState(false);
  useEffect(() => {
    playMusic('ending');
    const t = setTimeout(() => setCanSkip(true), 6000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => pushHandler((b) => { if (canSkip && (b === 'a' || b === 'b')) onDone(); }), [canSkip, onDone]);
  game.tickTime();
  const route = game.flag('route') === 'secret' ? 'Secreta (evolução)' : 'Boa (resgate do Labareda)';
  return (
    <div className="credits" onClick={() => canSkip && onDone()}>
      <div className="credits-roll">
        <h2>React Battle RPG</h2>
        <h3>v2</h3>
        <p><b>História, personagens e criação</b><br />Tiago Ribeiro</p>
        <p><b>Artes dos monstrinhos e personagens</b><br />Geradas por IA</p>
        <p><b>Música e efeitos</b><br />Trilha original em 16 bits, sintetizada no navegador</p>
        <p><b>Cenários e personagens em pixel art</b><br />Desenhados em código</p>
        <p><b>Feito com</b><br />React, TypeScript e Vite</p>
        <p><b>Código aberto</b><br />github.com/gonribeiro/React-Battle-Rpg-v2</p>
        <p><b>Mais jogos</b><br />www.shonenbrasil.com/games</p>
        <hr />
        <p>Rota: {route}<br />Tempo de jogo: {formatTime(game.s.time)}<br />Batalhas vencidas: {game.s.battles}</p>
        <p className="credits-end">Obrigado por jogar!</p>
      </div>
      {canSkip && <span className="credits-skip">{TOUCH ? 'Toque para continuar' : 'Z para continuar'}</span>}
    </div>
  );
}

// ---------- Touch controls ----------
export function TouchControls({ showBag, onSound }: { showBag: boolean; onSound: () => void }) {
  const bind = (b: Btn) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); hold(b, true); press(b); },
    onPointerUp: () => hold(b, false),
    onPointerCancel: () => hold(b, false),
    onPointerLeave: () => hold(b, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  return (
    <div className="touch">
      <div className="dpad">
        <button className="up" {...bind('up')}>▲</button>
        <button className="left" {...bind('left')}>◀</button>
        <button className="right" {...bind('right')}>▶</button>
        <button className="down" {...bind('down')}>▼</button>
      </div>
      <div className="t-mid">
        {showBag && <button className="t-start" {...bind('start')}>MOCHILA</button>}
        <SoundButton className="t-sound" onOpen={onSound} />
      </div>
      <div className="ab">
        <button className="b" {...bind('b')} style={{ '--k': '"X"' } as CSSProperties}>B</button>
        <button className="a" {...bind('a')}>A</button>
      </div>
    </div>
  );
}

export const moveInfo = (id: string) => MOVES[id];

// ---------- Sound (volumes) ----------
export function Settings({ onClose }: { onClose: () => void }) {
  // Rows: 0 sound on/off, 1 music, 2 effects, 3 back
  const CLOSE_ROW = 3;
  const [cur, setCur] = useState(0);
  const [vol, setVol] = useState(getVolumes());
  const [mutedState, setMutedState] = useState(isMuted());
  const adjust = (rowIdx: number, delta: number) => {
    unlockAudio();
    if (rowIdx === 0) { setMuted(!isMuted()); setMutedState(isMuted()); sfx('confirm'); return; }
    if (rowIdx === 1) setMusicVolume(vol.music + delta);
    else if (rowIdx === 2) setEffectsVolume(vol.effects + delta);
    sfx('blip');
    setVol(getVolumes());
    setMutedState(isMuted()); // raising a volume turns the sound back on
  };
  useEffect(() => pushHandler((b: Btn) => {
    if (b === 'up') { setCur((c) => (c + 3) % 4); sfx('blip'); }
    else if (b === 'down') { setCur((c) => (c + 1) % 4); sfx('blip'); }
    else if (b === 'left' && cur < CLOSE_ROW) adjust(cur, -1);
    else if (b === 'right' && cur < CLOSE_ROW) adjust(cur, 1);
    else if (b === 'a') { if (cur === CLOSE_ROW) { sfx('cancel'); onClose(); } else if (cur === 0) adjust(0, 0); }
    else if (b === 'b' || b === 'start') { sfx('cancel'); onClose(); }
  }), [cur, vol, onClose]);
  const volumeBar = (rowIdx: number, name: string, v: number) => (
    <div className={`cfg-row${cur === rowIdx ? ' sel' : ''}`} onClick={() => setCur(rowIdx)}>
      <span>{name}</span>
      <button onClick={() => adjust(rowIdx, -1)} aria-label="Diminuir">◀</button>
      <span className="cfg-bar">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < v ? 'on' : ''} />)}</span>
      <button onClick={() => adjust(rowIdx, 1)} aria-label="Aumentar">▶</button>
      <em>{v}</em>
    </div>
  );
  return (
    <div className="panel cfg">
      <h3>Som</h3>
      <div className={`cfg-row${cur === 0 ? ' sel' : ''}`} onClick={() => { setCur(0); adjust(0, 0); }}>
        <span>Som</span><b className="cfg-toggle">{mutedState ? 'desligado' : 'ligado'}</b>
      </div>
      {volumeBar(1, 'Música', vol.music)}
      {volumeBar(2, 'Efeitos', vol.effects)}
      <BackButton sel={cur === CLOSE_ROW} onClick={() => { sfx('cancel'); onClose(); }} />
    </div>
  );
}

// ---------- Volume button (toggles sound) ----------
export function SoundButton({ className, onOpen }: { className: string; onOpen: () => void }) {
  const [mutedState, setMutedState] = useState(isMuted());
  useEffect(() => onAudioChange(() => setMutedState(isMuted())), []);
  return (
    <button
      className={className}
      title="Som"
      aria-label={mutedState ? 'Som (desligado)' : 'Som'}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); unlockAudio(); sfx('confirm'); onOpen(); }}
    >
      <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
        <path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z" />
        {mutedState
          ? <path fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M16 9l6 6M22 9l-6 6" />
          : <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />}
      </svg>
    </button>
  );
}

// ---------- "Voltar" button (standard for every panel) ----------
/** Always in the panel's top-right corner, with a yellow border; highlighted when selected. */
export function BackButton({ sel, onClick }: { sel: boolean; onClick: () => void }) {
  return (
    <button className={`back-btn${sel ? ' sel' : ''}`} onClick={onClick}>Voltar</button>
  );
}
