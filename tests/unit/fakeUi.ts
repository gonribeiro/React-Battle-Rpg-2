// A fake UI for running story scripts without React: records what the player would see
// and answers choices/battles from scripted values.
import { bindUI, type BattleCfg, type BattleResult, type FinalScore, type Line } from '../../src/game/director';

export interface FakeUi {
  lines: Line[];
  texts: () => string[];
  battles: BattleCfg[];
  cards: [string, string][];
  questions: string[];
  titleShown: number;
  credits: number;
  /** Next answers for d.choose (index of the option); default 0. */
  answers: number[];
  /** Next battle outcomes; default 'win'. */
  outcomes: BattleResult['outcome'][];
  starter: string;
  /** HP the player's monster ends each battle with (fraction of max); default 1 = full. */
  hpLeft: number[];
  finalScores: FinalScore[];
}

export function installFakeUi(): FakeUi {
  const ui: FakeUi = {
    lines: [], texts: () => ui.lines.map((l) => l.t), battles: [], cards: [], questions: [],
    titleShown: 0, credits: 0, answers: [], outcomes: [], starter: 'marolinho', hpLeft: [], finalScores: [],
  };
  bindUI({
    say: async (l) => { ui.lines.push(l); },
    choose: async (q) => { ui.questions.push(q); return ui.answers.shift() ?? 0; },
    battle: async (c) => {
      ui.battles.push(c);
      const outcome = ui.outcomes.shift() ?? 'win';
      const frac = ui.hpLeft.shift() ?? 1;
      return { outcome, enemyHp: outcome === 'win' ? 0 : 50, enemyMax: 100, playerHp: outcome === 'lose' ? 0 : Math.round(80 * frac), playerMax: 80 };
    },
    card: async (a, b) => { ui.cards.push([a, b]); },
    fade: async () => {},
    black: () => {},
    starter: async () => ui.starter,
    credits: async () => { ui.credits++; },
    scoreScreen: async (f) => { ui.finalScores.push(f); },
    shake: () => {},
    tremor: () => {},
    glow: async () => {},
    flash: () => {},
    toast: () => {},
    refresh: () => {},
    title: () => { ui.titleShown++; },
  });
  return ui;
}
