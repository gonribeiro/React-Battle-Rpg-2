import { useEffect, useState } from 'react';
import { game } from '../game/state';
import { openLink, iconFor, REPO, SITE } from './Links';
import { pushHandler, TOUCH, type Btn } from '../game/input';
import { playMusic, sfx, unlockAudio } from '../game/audio';
import TitleScene from './TitleScene';
import { RankingBoard } from './Ranking';
import { currentSession, isCancel, loginRequired, signInWithGoogle, type Session } from '../game/ranking';


// Becomes true after the first "press to start" of this page visit.
let alreadyStarted = false;

export default function Title({ onNew, onContinue }: { onNew: () => void; onContinue: () => void }) {
  // When the game opens, it always asks "press to start"; when returning from the game, it shows the options directly.
  const [started, setStartedState] = useState(alreadyStarted);
  const setStarted = (v: boolean) => { alreadyStarted = v; setStartedState(v); };
  const [view, setView] = useState<'menu' | 'how' | 'confirm' | 'ranking' | 'login'>('menu');
  // Playing requires a Google sign-in: "Novo jogo"/"Continuar" ask for it first (then carry on).
  const [session, setSession] = useState<Session | null>(currentSession());
  const [pending, setPending] = useState<'new' | 'continue'>('new');
  const [loginMsg, setLoginMsg] = useState('');
  const [cur, setCur] = useState(0);
  const hasSave = game.hasSave();
  const opts = [...(hasSave ? ['Continuar'] : []), 'Novo jogo', 'Classificação', 'Como jogar', 'GitHub', 'Shonen Brasil'];

  function choose(i: number) {
    const o = opts[i];
    sfx('confirm');
    if (o === 'Continuar') requireLogin('continue');
    else if (o === 'Novo jogo') requireLogin('new');
    else if (o === 'Classificação') setView('ranking');
    else if (o === 'Como jogar') setView('how');
    else if (o === 'GitHub') openLink(REPO);
    else if (o === 'Shonen Brasil') openLink(SITE);
  }

  function proceed(action: 'new' | 'continue') {
    if (action === 'continue') onContinue();
    else if (hasSave) { setView('confirm'); setCur(1); } else onNew();
  }

  function requireLogin(action: 'new' | 'continue') {
    if (!loginRequired() || currentSession()) { proceed(action); return; }
    setPending(action); setLoginMsg(''); setView('login'); setCur(0);
  }

  async function login() {
    setLoginMsg('Entrando...');
    try {
      const s = await signInWithGoogle();
      setSession(s);
      setView('menu');
      proceed(pending);
    } catch (e) {
      setLoginMsg(isCancel(e) ? '' : 'Não foi possível entrar. Tente de novo.');
    }
  }

  // The title screen stays silent (a long-looping song gets tiring); only button sound effects play.
  useEffect(() => { playMusic(null); unlockAudio(); }, []);

  useEffect(() => pushHandler((b: Btn) => {
    if (!started) { unlockAudio(); playMusic(null); sfx('start'); setStarted(true); return; }
    if (view === 'how' && (b === 'up' || b === 'down')) { document.querySelector('.how')?.scrollBy({ top: b === 'up' ? -60 : 60, behavior: 'smooth' }); return; }
    if (view === 'how' || view === 'ranking') { if (b === 'a' || b === 'b' || b === 'start') { setView('menu'); sfx('cancel'); } return; }
    const n = view === 'confirm' || view === 'login' ? 2 : opts.length;
    if (b === 'up') { setCur((c) => (c + n - 1) % n); sfx('blip'); }
    if (b === 'down') { setCur((c) => (c + 1) % n); sfx('blip'); }
    if (b === 'a') {
      if (view === 'confirm') { if (cur === 0) onNew(); else { setView('menu'); setCur(0); } }
      else if (view === 'login') { if (cur === 0) void login(); else { setView('menu'); setCur(0); } }
      else choose(cur);
    }
    if (b === 'b' && (view === 'confirm' || view === 'login')) { setView('menu'); setCur(0); }
  }), [started, view, cur, opts.length]);

  return (
    <div className="title" onClick={() => { if (!started) { unlockAudio(); playMusic(null); sfx('start'); setStarted(true); } }}>
      <TitleScene />
      <div className="title-logo">
        <h1>React Battle<br /><span>RPG v2</span></h1>
      </div>
      {!started && <p className="title-press">{TOUCH ? 'Toque para começar' : 'Pressione Z ou Enter para começar'}</p>}
      {started && view === 'menu' && (
        <div className="title-menu">
          {opts.map((o, i) => (
            <button key={o} className={cur === i ? 'sel' : ''} onClick={() => { setCur(i); choose(i); }}>
              {iconFor(o)}
              {o}
              {o === 'Novo jogo' && loginRequired() && !session && <small className="title-hint"> (requer login Google)</small>}
            </button>
          ))}
        </div>
      )}
      {started && view === 'menu' && session && <p className="title-user">Conectado como {session.name || 'você'}</p>}
      {started && view === 'login' && (
        <div className="title-menu">
          <p>Para jogar, entre com a sua conta Google. A pontuação de cada partida vai para a classificação geral.</p>
          {['Entrar com Google', 'Voltar'].map((o, i) => (
            <button key={o} className={cur === i ? 'sel' : ''} onClick={() => { setCur(i); sfx('confirm'); if (i === 0) void login(); else setView('menu'); }}>{o}</button>
          ))}
          {loginMsg && <p className="title-login-msg">{loginMsg}</p>}
        </div>
      )}
      {started && view === 'confirm' && (
        <div className="title-menu">
          <p>Começar de novo apaga o jogo salvo. Continuar?</p>
          {['Sim, novo jogo', 'Não'].map((o, i) => (
            <button key={o} className={cur === i ? 'sel' : ''} onClick={() => (i === 0 ? onNew() : setView('menu'))}>{o}</button>
          ))}
        </div>
      )}
      {view === 'ranking' && <RankingBoard onBack={() => { sfx('cancel'); setView('menu'); }} />}
      {view === 'how' && (
        <div className="panel how" onClick={() => setView('menu')}>
          <h3>Como jogar</h3>
          {TOUCH
            ? <p><b>Andar:</b> direcional (segure B para correr). <b>Interagir / confirmar:</b> botão A. <b>Voltar:</b> botão B. <b>Mochila:</b> botão MOCHILA.</p>
            : <p><b>Andar:</b> setas ou WASD (segure X ou Shift para correr). <b>Interagir / confirmar:</b> Z, Enter ou Espaço. <b>Voltar:</b> X. <b>Mochila:</b> Esc.</p>}
          <p><b>Exploração:</b> converse com as pessoas, examine objetos e siga o objetivo do Diário (na mochila). No mato alto e em lugares escuros, monstrinhos agressivos podem atacar.</p>
          <p><b>Batalha:</b> cada golpe soma o ataque com um dado de 1 a 6, contra a defesa somada a outro dado. Tirar 6 pode virar golpe crítico; o defensor que tira 6 contra um 1 bloqueia tudo.</p>
          <p><b>Tipos:</b> Água vence Fogo · Fogo vence Planta, Veneno e Sombra · Planta vence Água · Veneno vence Planta.</p>
          <p><b>Finais:</b> há três finais: bom, ruim e secreto.</p>
          <p><b>Pontuação:</b> cada batalha da história vencida vale 100 pontos, mais 100 por item na mochila, mais até 100 pela vida que sobrou (250 a mais se terminar com a vida cheia). O final secreto dá 1000 pontos de bônus, e há segredos escondidos que também dão pontos. As batalhas no mato alto não dão pontos, mas dão experiência. No fim, dá para colocar a pontuação na classificação geral, entrando com a conta Google.</p>
          <p><b>Evolução:</b> vencer dá experiência; ao subir de nível, os monstrinhos aprendem golpes novos e, um dia, podem evoluir.</p>
          <p><b>Salvamento:</b> o jogo salva sozinho ao trocar de lugar e em momentos importantes. Também dá para salvar pela mochila.</p>
          <p className="panel-info">{TOUCH ? 'Arraste para ler tudo · toque para voltar' : '▲▼ para rolar · Z para voltar'}</p>
        </div>
      )}
    </div>
  );
}
