// End-of-game score screen (send to the ranking with Google) and the ranking board.
import { useEffect, useRef, useState } from 'react';
import { SPECIES } from '../game/data';
import type { FinalScore } from '../game/director';
import { pushHandler, type Btn } from '../game/input';
import { sfx } from '../game/audio';
import { currentSession, fetchRanking, isCancel, rankingEnabled, signInWithGoogle, submitScore, type RankingEntry } from '../game/ranking';
import { BackButton } from './Ui';

const ENDING_NAME: Record<FinalScore['ending'], string> = { bad: 'Final ruim', good: 'Final bom', secret: 'Final secreto' };

/** Keyboard/touch navigation over a list of named options (identified by name, not position). */
function useOptions(opts: string[], onPick: (o: string) => void, onBack?: () => void) {
  const [cur, setCur] = useState(0);
  useEffect(() => { setCur((c) => Math.min(c, Math.max(0, opts.length - 1))); }, [opts.length]);
  useEffect(() => {
    if (!opts.length) return undefined; // nothing to choose: don't capture the keys (e.g. the ranking board shown on top)
    return pushHandler((b: Btn) => {
    if (b === 'up' || b === 'left') { setCur((c) => Math.max(0, c - 1)); sfx('blip'); }
    if (b === 'down' || b === 'right') { setCur((c) => Math.min(opts.length - 1, c + 1)); sfx('blip'); }
    if (b === 'a') { sfx('confirm'); onPick(opts[cur]); }
    if (b === 'b' && onBack) { sfx('cancel'); onBack(); }
    });
  }, [cur, opts, onPick, onBack]);
  return [cur, setCur] as const;
}

// ---------- End of the game: score, registered automatically ----------
// Every finished playthrough goes to the ranking (playing requires a Google sign-in). If the sign-in
// expired during a long playthrough, one click renews it; only if the server fails can the player skip.
type Step = 'sending' | 'login' | 'sent' | 'error' | 'off';

export function ScoreScreen({ final, onDone }: { final: FinalScore; onDone: () => void }) {
  const [step, setStep] = useState<Step>(() => (!rankingEnabled() ? 'off' : currentSession() ? 'sending' : 'login'));
  const [position, setPosition] = useState(0);

  async function send(token: string) {
    setStep('sending');
    try {
      const r = await submitScore(token, final);
      setPosition(r.position);
      sfx('save');
      setStep('sent');
    } catch (e) {
      console.warn('ranking:', (e as Error).message);
      setStep('error');
    }
  }

  async function loginAndSend() {
    try {
      const s = await signInWithGoogle();
      await send(s.token);
    } catch (e) {
      setStep(isCancel(e) ? 'login' : 'error');
    }
  }

  // registers right away when the player is signed in (only once, even if React runs the effect twice)
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const s = currentSession();
    if (step === 'sending' && s) void send(s.token);
  }, []);

  const opts = step === 'login' ? ['Registrar pontuação']
    : step === 'error' ? ['Tentar de novo', 'Continuar sem registrar']
    : step === 'off' ? ['Continuar'] : [];
  const pick = (o: string) => {
    if (o === 'Registrar pontuação') void loginAndSend();
    else if (o === 'Tentar de novo') { const s = currentSession(); if (s) void send(s.token); else void loginAndSend(); }
    else onDone();
  };
  const [cur, setCur] = useOptions(opts, pick);

  if (step === 'sent') return <RankingBoard highlight={position} title={`Você ficou em ${position}º lugar!`} onBack={onDone} backLabel="Continuar" />;

  return (
    <div className="score-screen">
      <div className="score-box">
        <p className="score-ending">{ENDING_NAME[final.ending]}</p>
        <h2>Pontuação</h2>
        <p className="score-value">{final.score}</p>
        {step === 'sending' && <p>Registrando na classificação geral...</p>}
        {step === 'login' && <p>O seu acesso com o Google expirou. Entre de novo para registrar a pontuação.</p>}
        {step === 'error' && <p>Não foi possível registrar a pontuação agora.</p>}
        <div className="score-options">
          {opts.map((o, i) => (
            <button key={o} className={cur === i ? 'sel' : ''} onClick={() => { setCur(i); sfx('confirm'); pick(o); }}>{o}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Ranking board ----------
export function RankingBoard({ highlight, title = 'Classificação', onBack, backLabel }: { highlight?: number; title?: string; onBack: () => void; backLabel?: string }) {
  const [entries, setEntries] = useState<RankingEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    if (!rankingEnabled()) { setFailed(true); return; }
    fetchRanking().then((e) => { if (live) setEntries(e); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  useEffect(() => pushHandler((b: Btn) => { if (b === 'a' || b === 'b') { sfx(b === 'a' ? 'confirm' : 'cancel'); onBack(); } }), [onBack]);
  useEffect(() => { document.querySelector('.ranking-row.me')?.scrollIntoView({ block: 'nearest' }); }, [entries]);

  return (
    <div className="panel ranking">
      {backLabel ? <button className="back-btn sel" onClick={onBack}>{backLabel}</button> : <BackButton sel onClick={onBack} />}
      <h3>{title}</h3>
      {failed && <p>Classificação indisponível no momento.</p>}
      {!failed && !entries && <p>Carregando...</p>}
      {entries && !entries.length && <p>Ninguém pontuou ainda. Seja o primeiro!</p>}
      {entries && entries.length > 0 && (
        <ol className="ranking-list">
          {entries.map((e) => (
            <li key={`${e.position}-${e.date}`} className={`ranking-row${e.position === highlight ? ' me' : ''}`}>
              <span className="ranking-pos">{e.position}º</span>
              {e.avatar ? <img className="ranking-avatar" src={e.avatar} alt="" referrerPolicy="no-referrer" /> : <span className="ranking-avatar" />}
              <span className="ranking-name">{e.name}<small>{ENDING_NAME[e.ending]}</small></span>
              {SPECIES[e.monster] && <span className="ranking-mon" style={{ backgroundImage: `url(${SPECIES[e.monster].img})`, filter: SPECIES[e.monster].filter }} title={SPECIES[e.monster].name} />}
              <b className="ranking-score">{e.score}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
