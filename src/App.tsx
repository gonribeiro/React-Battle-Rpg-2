import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import Overworld from './components/Overworld';
import Battle from './components/Battle';
import Title from './components/Title';
import { ScoreScreen } from './components/Ranking';
import type { FinalScore } from './game/director';
import PauseMenu from './components/PauseMenu';
import { ChapterCard, Choice, Credits, Dialogue, Settings, StarterSelect, TouchControls } from './components/Ui';
import { bindUI, mapMusic, run, type BattleCfg, type BattleResult, type Line } from './game/director';
import { game } from './game/state';
import { isMuted, onAudioChange, playAmbience, playMusic, setMuted, sfx, unlockAudio } from './game/audio';
import { installKeyboard, onRawKey, TOUCH } from './game/input';
import * as S from './game/story';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let seq = 0;

export default function App() {
  const [scene, setScene] = useState<'title' | 'game'>('title');
  const [dlg, setDlg] = useState<{ line: Line; res: () => void; k: number; sameImage?: boolean } | null>(null);
  // image/monster from the previous line: if the next one shows the same, it doesn't "re-enter"
  const lastImage = useRef<string | null>(null);
  const [choice, setChoice] = useState<{ q: string; opts: string[]; cancel?: number; res: (i: number) => void; k: number } | null>(null);
  const [battle, setBattle] = useState<{ cfg: BattleCfg; res: (r: BattleResult) => void; k: number } | null>(null);
  const [card, setCard] = useState<{ a: string; b: string; res: () => void } | null>(null);
  const [starter, setStarter] = useState<{ res: (sp: string) => void } | null>(null);
  const [credits, setCredits] = useState<{ res: () => void } | null>(null);
  const [finalScore, setFinalScore] = useState<{ f: FinalScore; res: () => void } | null>(null);
  const [menu, setMenu] = useState(false);
  const menuOpen = useRef(false);
  menuOpen.current = menu;
  const [soundOpen, setSoundOpen] = useState(false); // sound panel (opened by the speaker button)
  const [fade, setFade] = useState(false);
  const [black, setBlack] = useState(false);
  const [trans, setTrans] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [tremor, setTremor] = useState(false);
  const [glow, setGlow] = useState<number | null>(null); // duration of the glow in progress
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);
  const [place, setPlace] = useState<{ name: string; k: number } | null>(null);
  const placeTimer = useRef<number>();
  // portrait mode: screen taller than wide (phone held upright) — the layout rearranges itself
  const screenRef = useRef<HTMLDivElement>(null);
  const [portraitMode, setPortraitMode] = useState(false);
  useEffect(() => {
    const el = screenRef.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setPortraitMode(el.clientHeight > el.clientWidth * 1.05));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const toastT = useRef<number>();

  const showToast = useCallback((t: string) => {
    setToast({ t, k: ++seq });
    clearTimeout(toastT.current);
    toastT.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  const displayPlace = useCallback((name: string) => {
    setPlace({ name, k: ++seq });
    clearTimeout(placeTimer.current);
    placeTimer.current = window.setTimeout(() => setPlace(null), 2400);
  }, []);
  // With a dark screen (intro/scenes), the place name waits for the map to appear.
  const darkRef = useRef(false);
  const pendingPlace = useRef<string | null>(null);
  const showPlace = useCallback((name: string) => {
    if (darkRef.current) { pendingPlace.current = name; return; }
    displayPlace(name);
  }, [displayPlace]);
  const setDarkScreen = useCallback((on: boolean) => {
    darkRef.current = on;
    setBlack(on);
    if (on) { setPlace(null); return; }
    if (pendingPlace.current) { displayPlace(pendingPlace.current); pendingPlace.current = null; }
  }, [displayPlace]);

  const resetUi = () => {
    setDlg(null); setChoice(null); setBattle(null); setCard(null); setStarter(null);
    setCredits(null); setFinalScore(null); setMenu(false); setFade(false); setBlack(false); setTrans(false); setTremor(false);
    darkRef.current = false; pendingPlace.current = null;
  };

  useEffect(() => {
    installKeyboard();
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    const off = onRawKey((e) => {
      if (e.code === 'KeyM') setMuted(!isMuted());
    });
    bindUI({
      say: (line) => new Promise((res) => {
        const img = line.mon ? 'mon:' + line.mon : line.img ?? null;
        const sameImage = !!img && img === lastImage.current;
        lastImage.current = img;
        setDlg({ line, res, k: ++seq, sameImage });
      }),
      choose: (q, opts, cancel) => new Promise((res) => setChoice({ q, opts, cancel, res, k: ++seq })),
      battle: async (cfg) => {
        lastImage.current = null; // after a battle, the image "enters" again
        sfx('encounter');
        playMusic(cfg.music ?? (cfg.boss ? 'boss' : 'battle'));
        playAmbience(null); // battles have no place sounds
        setTrans(true);
        await wait(750);
        return new Promise<BattleResult>((res) => {
          setBattle({ cfg, k: ++seq, res: (r) => { setBattle(null); mapMusic(); res(r); } });
          setTrans(false);
        });
      },
      card: (a, b) => { lastImage.current = null; return new Promise((res) => setCard({ a, b, res })); },
      fade: (on) => { setFade(on); return wait(380); },
      black: setDarkScreen,
      starter: () => new Promise((res) => setStarter({ res })),
      credits: () => new Promise((res) => setCredits({ res })),
      scoreScreen: (f: FinalScore) => new Promise((res) => setFinalScore({ f, res })),
      shake: () => { setShake(true); setTimeout(() => setShake(false), 500); },
      tremor: setTremor,
      glow: async (ms) => { setGlow(ms); await wait(ms); setGlow(null); },
      flash: (c = '#fff') => { setFlash(c); setTimeout(() => setFlash(null), 200); },
      toast: showToast,
      refresh: bump,
      title: () => { resetUi(); setScene('title'); playMusic(null); playAmbience(null); },
    });
    // with the bag open, "Salvo" appears next to the Save button (not in the middle of the screen)
    const offSaved = game.onSave(() => { if (!menuOpen.current) showToast('Salvo'); });
    const offSound = onAudioChange(() => showToast(isMuted() ? 'Som desligado' : 'Som ligado'));
    const autosave = window.setInterval(() => { if (game.s.party.length && !game.busy) game.tickTime(); }, 10000);
    return () => { off(); offSaved(); offSound(); clearInterval(autosave); };
  }, [showToast]);

  const goToTitle = useCallback(() => { resetUi(); setScene('title'); playMusic(null); playAmbience(null); }, []);

  function startNewGame() {
    game.newGame();
    game.busy = 0;
    resetUi();
    setScene('game');
    void run(S.intro);
  }

  function continueGame() {
    if (!game.load()) { startNewGame(); return; }
    game.busy = 0;
    resetUi();
    setScene('game');
    const p = game.flag('pending');
    if (typeof p === 'string' && S.PENDING[p]) void run(S.PENDING[p]);
    else mapMusic();
  }

  const endDlg = useCallback(() => { setDlg((d) => { d?.res(); return null; }); }, []);
  const endChoice = useCallback((i: number) => { setChoice((c) => { c?.res(i); return null; }); }, []);
  const endCard = useCallback(() => { setCard((c) => { c?.res(); return null; }); }, []);

  return (
    <div className="app">
      <div ref={screenRef} className={`screen${portraitMode ? ' portrait-mode' : ''}`}>
        {scene === 'title' && <Title onNew={startNewGame} onContinue={continueGame} />}
        {scene === 'game' && (
          <>
            {/* only the scenery shakes: the dialogue, choices and buttons stay still so the text can be read */}
            <div className={`stage${shake ? ' shake' : ''}${tremor ? ' tremor' : ''}`}>
              <Overworld onMenu={() => { sfx('confirm'); setMenu(true); }} onPlace={showPlace} />
            </div>
            {black && <div className="blackout" />}
            {battle && <Battle key={battle.k} cfg={battle.cfg} onEnd={battle.res} />}
            {starter && <StarterSelect onPick={(sp) => { const r = starter.res; setStarter(null); r(sp); }} />}
            {dlg && <Dialogue key={dlg.k} line={dlg.line} onDone={endDlg} sameImage={dlg.sameImage} />}
            {choice && <Choice key={choice.k} q={choice.q} opts={choice.opts} cancel={choice.cancel} onPick={endChoice} />}
            {menu && (
              <PauseMenu
                onClose={() => setMenu(false)}
                onTitle={goToTitle}
              />
            )}
            {card && <ChapterCard a={card.a} b={card.b} onDone={endCard} />}
            {credits && <Credits onDone={() => { const r = credits.res; setCredits(null); r(); }} />}
            {finalScore && <ScoreScreen final={finalScore.f} onDone={() => { const r = finalScore.res; setFinalScore(null); r(); }} />}
          </>
        )}
        <div className={`fade${fade ? ' on' : ''}`} />
        {trans && <div className="enc-trans"><i /><i /><i /><i /><i /><i /></div>}
        {flash && <div className="flash" style={{ background: flash }} />}
        {glow && <div className="glow" style={{ animationDuration: `${glow}ms` }} />}
        {/* centered notices: the place name and "Salvo" stack up without overlapping */}
        <div className="notices">
          {place && <div key={place.k} className="place-notice">{place.name}</div>}
          {toast && <div key={toast.k} className="toast">{toast.t}</div>}
        </div>
        {soundOpen && <div className="cfg-global" onClick={(e) => { if (e.target === e.currentTarget) setSoundOpen(false); }}><Settings onClose={() => setSoundOpen(false)} /></div>}
        <TouchControls showBag={scene === 'game' && game.s.party.length > 0 && !starter && !black && !card && !credits && !finalScore} onSound={() => setSoundOpen((v) => !v)} />
      </div>
    </div>
  );
}
