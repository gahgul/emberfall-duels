// Emberfall Duels — input, turn flow, AI pacing, and screenshot staging.
// Click a glowing hand card to play it; click a ready creature, then a target.
import { newDuel, playCard, attack, endTurn, aiStep, describeIntent } from './state.js';
import { cardByName, draftChoices, seededRng } from './cards.js';
import { render, showTitle, showResult, showDraft, hideOverlay } from './render.js';
import { startEmbers, floaterOn, sfx, setSound, isSoundOn } from './fx.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 100000);
let state = newDuel(seed);
let busy = false;

startEmbers(document.getElementById('embers'));

const handlers = {
  onHandCard(id) {
    if (busy || state.phase !== 'play' || state.active !== 'player') return;
    const events = playCard(state, 'player', id);
    if (events) { animate(events); sfx.play(); afterAction(); }
  },
  onOwnCreature(id) {
    if (busy || state.phase !== 'play' || state.active !== 'player') return;
    const card = state.player.board.find((c) => c.id === id);
    if (!card || card.sick || card.exhausted) return;
    state.selectedId = state.selectedId === id ? null : id;
    render(state, handlers);
  },
  onEnemyCreature(id) {
    if (busy || !state.selectedId) return;
    const events = attack(state, 'player', state.selectedId, id);
    if (events) { sfx.attack(); animate(events); afterAction(); }
  },
  onEnemyHero() {
    if (busy || !state.selectedId) return;
    const events = attack(state, 'player', state.selectedId, null);
    if (events) { sfx.attack(); animate(events); afterAction(); }
  },
};

function cardNode(id) {
  return document.querySelector(`[data-card-id="${id}"]`);
}

function animate(events) {
  render(state, handlers);
  for (const ev of events) {
    if (ev.type === 'play') {
      cardNode(ev.card.id)?.classList.add('played');
      if (ev.resonant) floaterOn(cardNode(ev.card.id), 'RESONANCE +1/+1', '#ffd166');
    }
    if (ev.type === 'clash') {
      cardNode(ev.attacker.id)?.classList.add(ev.who === 'player' ? 'lunge-up' : 'lunge-down');
      cardNode(ev.defender.id)?.classList.add('shake');
      floaterOn(cardNode(ev.defender.id), `-${ev.dealt}`, '#ff8a70');
      floaterOn(cardNode(ev.attacker.id), `-${ev.taken}`, '#ffb35c');
      sfx.hurt();
    }
    if (ev.type === 'face') {
      const hero = document.getElementById(ev.who === 'player' ? 'enemy-hero' : 'player-hero');
      hero?.classList.add('shake');
      floaterOn(hero, `-${ev.amount} ♥`, '#ff5a3c');
      sfx.hurt();
    }
    if (ev.type === 'spark') {
      const hero = document.getElementById(ev.who === 'player' ? 'enemy-hero' : 'player-hero');
      floaterOn(hero, '⚡-1', '#ffd166');
    }
    if (ev.type === 'drain') {
      const hero = document.getElementById(ev.who === 'player' ? 'player-hero' : 'enemy-hero');
      floaterOn(hero, `+${ev.amount} ♥`, '#4ade80');
    }
    if (ev.type === 'death') sfx.death();
  }
}

function afterAction() {
  render(state, handlers);
  if (state.phase === 'over') {
    setTimeout(() => {
      if (state.winner === 'player' && state.stage < 2) {
        sfx.win();
        const choices = draftChoices(seededRng(state.seed + state.stage * 7919));
        showDraft(state, choices, (card) => {
          const bonus = [...state.bonusNames, card.name];
          state = newDuel(Date.now() % 100000, state.stage + 1, bonus);
          state.phase = 'play';
          hideOverlay();
          sfx.turn();
          render(state, handlers);
        });
      } else {
        showResult(state, restart);
        (state.winner === 'player' ? sfx.win : sfx.loss)();
      }
    }, 650);
  }
}

async function runEnemyTurn() {
  busy = true;
  render(state, handlers);
  await sleep(750);
  let guard = 0;
  while (state.phase === 'play' && state.active === 'enemy' && guard++ < 24) {
    const events = aiStep(state);
    if (!events) break;
    animate(events);
    if (events.some((e) => e.type === 'play')) sfx.play();
    await sleep(720);
  }
  if (state.phase === 'play') {
    endTurn(state);
    state.intent = describeIntent(state);
    sfx.turn();
  }
  busy = false;
  afterAction();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function playerEndTurn() {
  if (busy || state.phase !== 'play' || state.active !== 'player') return;
  state.selectedId = null;
  endTurn(state);
  render(state, handlers);
  runEnemyTurn();
}

function restart() {
  state = newDuel(Date.now() % 100000);
  state.phase = 'play';
  busy = false;
  hideOverlay();
  render(state, handlers);
}

document.getElementById('btn-end').onclick = playerEndTurn;
document.getElementById('btn-restart').onclick = restart;
document.getElementById('btn-sound').onclick = (e) => {
  setSound(!isSoundOn());
  e.target.textContent = isSoundOn() ? 'Sound on' : 'Sound off';
};
addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playerEndTurn(); }
  if (e.key === 'Escape') { state.selectedId = null; render(state, handlers); }
});

// ---- Screenshot staging (?shot=title|table|win|loss): real states, real renders. ----
function stageTable() {
  state = newDuel(seed, 1, ['Eclipse Assassin']);
  state.phase = 'play';
  state.turn = 6;
  state.active = 'player';
  const P = state.player; const E = state.enemy;
  P.life = 14; E.life = 11;
  P.maxEnergy = 6; P.energy = 4;
  const put = (side, name, tweak = {}) => {
    const card = cardByName(name);
    Object.assign(card, { sick: false, exhausted: false }, tweak);
    side.board.push(card);
    return card;
  };
  put(E, 'Magma Golem');
  put(E, 'Bramble Bear', { hp: 3 });
  put(E, 'Comet Rider', { exhausted: true });
  put(P, 'Pyre Knight', { atk: 5, hp: 4, maxHp: 4 });
  put(P, 'Grove Warden');
  put(P, 'Reef Stalker', { hp: 2 });
  P.hand = ['Phoenix Matriarch', 'Ash Runner', 'Ember Hound', 'Moon Oracle', 'Venom Dryad'].map(cardByName);
  E.hand = E.hand.slice(0, 4);
  P.deck = P.deck.slice(0, 13);
  E.deck = E.deck.slice(0, 11);
  state.lastSuitPlayed = 'ember';
  state.selectedId = P.board[0].id;
  state.intent = describeIntent(state);
  state.log = [
    '<b>Morvain</b> plays <b>Magma Golem</b>.',
    '<b>Pyre Knight</b> clashes with <b>Bramble Bear</b> (5 dealt, 3 taken).',
    '<b>You</b> play <b>Ember Hound</b> — Resonance +1/+1!',
  ];
  state.stats = { played: 7, kills: 3, damage: 9 };
}

function stageResult(won) {
  stageTable();
  state.phase = 'over';
  state.winner = won ? 'player' : 'enemy';
  state.enemy.life = won ? 0 : 6;
  state.player.life = won ? 9 : 0;
  state.turn = 9;
  state.stats = { played: 13, kills: 6, damage: 20 };
  render(state, handlers);
  showResult(state, restart);
}

const shot = params.get('shot');
if (shot === 'table') {
  stageTable();
  render(state, handlers);
} else if (shot === 'win') {
  stageResult(true);
} else if (shot === 'draft') {
  stageTable();
  state.phase = 'over'; state.winner = 'player'; state.enemy.life = 0; state.player.life = 9;
  render(state, handlers);
  showDraft(state, ['Eclipse Assassin', 'Phoenix Matriarch', 'Abyss Leviathan'].map(cardByName), () => {});
} else if (shot === 'loss') {
  stageResult(false);
} else {
  render(state, handlers);
  showTitle(() => {
    state.phase = 'play';
    hideOverlay();
    sfx.turn();
    render(state, handlers);
  });
}
