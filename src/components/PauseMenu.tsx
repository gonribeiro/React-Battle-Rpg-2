import { useEffect, useRef, useState } from 'react';
import { SPECIES, MOVES, ITEMS, TYPE_COLOR, TYPE_NAME } from '../game/data';
import { formatTime, game, nameOf, stats, xpFor, type Mon } from '../game/state';
import { pushHandler, type Btn } from '../game/input';
import { sfx } from '../game/audio';
import { objective, extras } from '../game/story';
import { openLink, iconFor, REPO, SITE } from './Links';
import { BackButton } from './Ui';
import { MAPS } from '../game/maps';

type View = 'main' | 'party' | 'mon' | 'items' | 'target' | 'diary' | 'leave' | 'save';

export default function PauseMenu({ onClose, onTitle }: { onClose: () => void; onTitle: () => void }) {
  const [view, setView] = useState<View>('main');
  const [cur, setCur] = useState(0);
  const [sel, setSel] = useState(0); // selected monster or item
  const [info, setInfo] = useState('');
  const [savedAt, setSavedAt] = useState(0); // time of the last "Salvar" (shows the "Salvo" tag next to the button)
  const [, setV] = useState(0);
  const party = game.s.party;
  const usable = Object.keys(game.s.bag).filter((k) => game.item(k) > 0 && ITEMS[k] && !ITEMS[k].battleOnly);

  // Bag in two columns: game actions on the left; links and exit on the right.
  const LEFT_ITEMS = [party.length > 1 ? 'Equipe' : 'Monstrinho', 'Itens', 'Diário', 'Salvar', 'Fechar'];
  const RIGHT_ITEMS = ['GitHub', 'Shonen Brasil', 'Voltar à tela inicial'];
  const main = [...LEFT_ITEMS, ...RIGHT_ITEMS];
  const BACK_INDEX = main.indexOf('Voltar à tela inicial');
  // On the sheet: "Voltar" always; "Tornar líder" only with more than one monster and if it isn't the leader.
  const canLead = party.length > 1 && sel > 0;
  const sheetOptions = canLead ? ['Tornar líder', 'Voltar'] : ['Voltar'];
  // every list has a "Voltar" at the end
  const count = view === 'main' ? main.length : view === 'party' || view === 'target' ? party.length + 1 : view === 'items' ? usable.length + 1 : view === 'mon' ? sheetOptions.length : view === 'leave' ? 3 : view === 'save' ? 2 : 1;

  const go = (v: View, c = 0) => { setView(v); setCur(c); setInfo(''); };
  const goBack = () => {
    sfx('cancel');
    if (view === 'save') { go('main', main.indexOf('Salvar')); return; }
    if (view === 'mon') { if (party.length > 1) go('party', sel); else go('main', 0); }
    else if (view === 'target') go('items', sel);
    else if (view === 'items') go('main', 1);
    else go('main');
  };

  function apply(itemId: string, m: Mon) {
    const it = ITEMS[itemId];
    const max = stats(m).maxHp;
    if (it.type === 'revive') {
      if (m.hp > 0) return 'Não terá efeito.';
      m.hp = Math.floor(max / 2);
    } else if (it.type === 'antidote') {
      if (!m.poisoned) return `${nameOf(m)} não está envenenado.`;
      m.poisoned = false;
    } else {
      if (m.hp <= 0) return 'Desmaiado. Use um Reviver.';
      if (m.hp >= max) return 'A vida já está cheia.';
      m.hp = it.type === 'heal' ? Math.min(max, m.hp + it.amount!) : max;
    }
    game.give(itemId, -1);
    sfx('heal');
    return `${nameOf(m)} usou ${it.name}!`;
  }

  function choose(i: number) {
    if (view === 'main') {
      sfx('confirm');
      const option = main[i];
      if (option === 'Monstrinho') { setSel(0); go('mon'); } // only one: go straight to its sheet
      else if (option === 'Equipe') go('party');
      else if (option === 'Itens') { if (!usable.length) setInfo('Nenhum item para usar agora.'); else go('items'); }
      else if (option === 'Diário') go('diary');
      else if (option === 'Salvar') go('save', 0);
      else if (option === 'GitHub') openLink(REPO);
      else if (option === 'Shonen Brasil') openLink(SITE);
      else if (option === 'Voltar à tela inicial') go('leave', 0);
      else onClose();
    } else if (view === 'party') {
      if (i === party.length) { goBack(); return; }
      setSel(i); go('mon'); sfx('confirm');
    } else if (view === 'mon') {
      if (sheetOptions[i] === 'Voltar') { goBack(); return; }
      if (canLead) {
        const [m] = party.splice(sel, 1);
        party.unshift(m);
        setSel(0);
        setCur(0); // the "Tornar líder" option disappears; the selection goes back to "Voltar"
        sfx('confirm');
        setInfo(`${nameOf(m)} agora lidera a equipe.`);
      }
    } else if (view === 'items') {
      if (i === usable.length) { goBack(); return; }
      setSel(i); go('target'); sfx('confirm');
    } else if (view === 'target') {
      if (i === party.length) { goBack(); return; }
      const id = usable[sel];
      const r = apply(id, party[i]);
      setV((v) => v + 1);
      if (game.item(id) <= 0) go('items'); // item ran out: back to the list
      setInfo(r); // after go(), so the message isn't cleared
    } else if (view === 'save') {
      const SAVE_INDEX = main.indexOf('Salvar');
      if (i === 0) {
        game.save();
        sfx('save');
        setSavedAt(Date.now());
        setTimeout(() => setSavedAt(0), 2200);
      } else sfx('cancel');
      go('main', SAVE_INDEX);
    } else if (view === 'leave') {
      sfx(i === 2 ? 'cancel' : 'confirm');
      if (i === 0) { game.save(); sfx('save'); onTitle(); }
      else if (i === 1) onTitle();
      else go('main', BACK_INDEX);
    } else go('main');
  }

  useEffect(() => pushHandler((b: Btn) => {
    if (view === 'main' && (b === 'up' || b === 'down' || b === 'left' || b === 'right')) {
      // ▲▼ within the column; ◀▶ switches column (same row, when it exists)
      const inRightColumn = cur >= LEFT_ITEMS.length;
      const rowIdx = inRightColumn ? cur - LEFT_ITEMS.length : cur;
      const size = inRightColumn ? RIGHT_ITEMS.length : LEFT_ITEMS.length;
      let n = cur;
      if (b === 'up') n = inRightColumn && rowIdx === 0 ? LEFT_ITEMS.length - 1 : (inRightColumn ? LEFT_ITEMS.length : 0) + Math.max(0, rowIdx - 1);
      else if (b === 'down') n = !inRightColumn && rowIdx === size - 1 ? LEFT_ITEMS.length : (inRightColumn ? LEFT_ITEMS.length : 0) + Math.min(size - 1, rowIdx + 1);
      else if (b === 'right' && !inRightColumn) n = LEFT_ITEMS.length + Math.min(RIGHT_ITEMS.length - 1, rowIdx);
      else if (b === 'left' && inRightColumn) n = Math.min(LEFT_ITEMS.length - 1, rowIdx);
      if (n !== cur) { setCur(n); sfx('blip'); }
      return;
    }
    if (b === 'up' || b === 'left') { setCur((c) => Math.max(0, c - 1)); sfx('blip'); }
    else if (b === 'down' || b === 'right') { setCur((c) => Math.min(count - 1, c + 1)); sfx('blip'); }
    else if (b === 'a') choose(cur);
    else if (b === 'b' || b === 'start') {
      sfx('cancel');
      if (view === 'main') onClose();
      else goBack();
    }
  }), [view, cur, count, sel]);

  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => { panelRef.current?.querySelector('button.sel')?.scrollIntoView({ block: 'nearest' }); }, [cur, view]);

  const btn = (label: React.ReactNode, i: number, extra = '') => (
    <button key={i} className={`${cur === i ? 'sel' : ''} ${extra}`} onClick={() => { setCur(i); choose(i); }}>{label}</button>
  );

  return (
    <div className="panel menu" ref={panelRef}>
      {/* Standard "Voltar": only one, always in the top-right corner, and it's the last option on the screen */}
      {view !== 'main' && view !== 'leave' && view !== 'save' && (
        <BackButton sel={cur === count - 1} onClick={() => { setCur(count - 1); choose(count - 1); }} />
      )}
      {view === 'main' && (
        <>
          <h3>Mochila</h3>
          <div className="bag-cols">
            <div className="bag-col">{LEFT_ITEMS.map((t, i) => btn(<span>{iconFor(t)}{t}{t === 'Salvar' && savedAt > 0 && <em className="tag-saved">Salvo</em>}</span>, i))}</div>
            <div className="bag-col bag-right">{RIGHT_ITEMS.map((t, j) => btn(<span>{iconFor(t)}{t}</span>, LEFT_ITEMS.length + j))}</div>
          </div>
        </>
      )}
      {(view === 'party' || view === 'target') && (
        <>
          <h3>{view === 'party' ? (party.length > 1 ? 'Equipe' : 'Monstrinho') : `Usar ${ITEMS[usable[sel]]?.name} em...`}</h3>
          {party.map((m, i) => {
            const s = stats(m);
            return btn(
              <>
                <span>{nameOf(m)} <em>Nv {m.lv}</em>{i === 0 && <em> · líder</em>}</span>
                <span className="mini-hp"><i style={{ width: `${(m.hp / s.maxHp) * 100}%` }} /></span>
                <small>Vida {m.hp}/{s.maxHp}</small>
                {m.poisoned && <span className="tag-poison">ENVENENADO</span>}
              </>, i, m.hp <= 0 ? 'ko' : '',
            );
          })}
        </>
      )}
      {view === 'mon' && party[sel] && <MonSheet m={party[sel]} />}
      {view === 'mon' && sheetOptions.map((t, i) => (t === 'Voltar' ? null : btn(t, i)))}
      {view === 'items' && (
        <>
          <h3>Itens</h3>
          {usable.map((id, i) => btn(<><span>{ITEMS[id].name} ×{game.item(id)}</span><small>{ITEMS[id].desc}</small></>, i))}
        </>
      )}
      {view === 'diary' && (
        <div className="diary">
          <h3>Diário da Adriana</h3>
          <p><b>{MAPS[game.s.map].name}</b></p>
          <p className="obj">{objective()}</p>
          {extras().map((x) => <p key={x} className="obj extra">{x}</p>)}
          <p>Batalhas vencidas: {game.s.battles} · Tempo: {formatTime(game.s.time + (Date.now() - game.started) / 1000)}</p>
        </div>
      )}
      {view === 'save' && (
        <>
          <h3>Salvar o jogo?</h3>
          {btn('Sim, salvar', 0)}
          {btn('Cancelar', 1)}
        </>
      )}
      {view === 'leave' && (
        <>
          <h3>Voltar à tela inicial?</h3>
          {btn('Salvar e sair', 0)}
          {btn('Sair sem salvar', 1)}
          {btn('Cancelar', 2)}
          <p className="panel-info">Sem salvar, o progresso desde o último salvamento será perdido.</p>
        </>
      )}
      {info && <p className="panel-info">{info}</p>}
    </div>
  );
}

function MonSheet({ m }: { m: Mon }) {
  const sp = SPECIES[m.sp];
  const s = stats(m);
  const toNext = xpFor(m.lv + 1) - m.xp;
  return (
    <div className="sheet">
      <div className="sheet-art"><div className="b-bob"><div className="b-art" style={{ backgroundImage: `url(${sp.img})`, filter: sp.filter }} /></div></div>
      <div className="sheet-info">
        <h3>{sp.name} <em>Nv {m.lv}</em></h3>
        <span className="type-badge" style={{ background: TYPE_COLOR[sp.type] }}>{TYPE_NAME[sp.type]}</span>
        {m.poisoned && <span className="tag-poison">ENVENENADO</span>}
        <p>Vida {m.hp}/{s.maxHp} · Ataque {s.atk} · Defesa {s.def} · Velocidade {s.spd}</p>
        <p>Próximo nível: faltam {toNext} de experiência{sp.evolution ? ` · evolui no nível ${sp.evolution.level}` : ''}</p>
        <ul>
          {m.moves.map((id) => (
            <li key={id}><b style={{ color: TYPE_COLOR[MOVES[id].type] }}>{MOVES[id].name}</b> — {MOVES[id].power ? `poder ${MOVES[id].power}` : 'status'}. {MOVES[id].desc}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
