// Duel rules: energy, Resonance combos, Guard lines, readable enemy intent.
// Pure state transitions — rendering and sound live elsewhere.
import { buildDeck, seededRng } from './cards.js';

export const BOARD_MAX = 5;
export const HAND_MAX = 8;

function makeSide(name, title, face, deck, life = 24) {
  return { name, title, face, life, maxLife: life, deck, hand: [], board: [], energy: 0, maxEnergy: 0 };
}

// A three-duel campaign ladder: each rival is tougher, and winning earns a draft pick.
export const STAGES = [
  { name: 'Vex', title: 'the Ashen Duelist', face: '😈', life: 24 },
  { name: 'Morvain', title: 'Witch of the Drowned Court', face: '🧙‍♀️', life: 28 },
  { name: 'Ember Tyrant', title: 'Keeper of the Last Flame', face: '👹', life: 34 },
];

export function newDuel(seed = Date.now() % 100000, stage = 0, bonusNames = []) {
  const rng = seededRng(seed);
  const state = {
    seed, rng, stage, bonusNames, turn: 1, active: 'player', phase: 'title',
    player: makeSide('You', 'Emberfall Champion', '🧙', buildDeck(rng, bonusNames)),
    enemy: makeSide(STAGES[stage].name, STAGES[stage].title, STAGES[stage].face, buildDeck(rng), STAGES[stage].life),
    lastSuitPlayed: null, selectedId: null, log: [], stats: { played: 0, kills: 0, damage: 0 },
    intent: '', winner: null,
  };
  for (let i = 0; i < 4; i++) { draw(state.player); draw(state.enemy); }
  startTurn(state, 'player');
  state.phase = 'title';
  return state;
}

export function draw(side) {
  if (side.deck.length === 0) { side.life -= 1; return null; } // fatigue
  const card = side.deck.pop();
  if (side.hand.length < HAND_MAX) side.hand.push(card);
  return card;
}

export function startTurn(state, who) {
  state.active = who;
  const side = state[who];
  side.maxEnergy = Math.min(8, side.maxEnergy + 1);
  side.energy = side.maxEnergy;
  side.board.forEach((c) => { c.sick = false; c.exhausted = false; });
  state.lastSuitPlayed = null;
  state.selectedId = null;
  if (state.turn > 1 || who === 'enemy') draw(side);
  if (who === 'enemy') state.intent = describeIntent(state);
}

export function endTurn(state) {
  if (state.phase !== 'play') return;
  if (state.active === 'player') {
    startTurn(state, 'enemy');
  } else {
    state.turn += 1;
    startTurn(state, 'player');
  }
  checkWinner(state);
}

// Resonance: chaining the same suit in one turn buffs the new arrival +1/+1.
export function resonanceApplies(state, card) {
  return state.lastSuitPlayed === card.suit;
}

export function canPlay(state, who, card) {
  const side = state[who];
  return state.phase === 'play' && state.active === who
    && card.cost <= side.energy && side.board.length < BOARD_MAX;
}

export function playCard(state, who, cardId) {
  const side = state[who];
  const idx = side.hand.findIndex((c) => c.id === cardId);
  if (idx < 0) return null;
  const card = side.hand[idx];
  if (!canPlay(state, who, card)) return null;
  side.hand.splice(idx, 1);
  side.energy -= card.cost;
  const resonant = resonanceApplies(state, card);
  if (resonant) { card.atk += 1; card.hp += 1; card.maxHp += 1; }
  card.sick = !card.keywords.includes('Rush');
  card.exhausted = false;
  side.board.push(card);
  state.lastSuitPlayed = card.suit;
  if (who === 'player') state.stats.played += 1;
  const events = [{ type: 'play', who, card, resonant }];
  if (card.keywords.includes('Spark')) {
    const foe = state[who === 'player' ? 'enemy' : 'player'];
    foe.life -= 1;
    events.push({ type: 'spark', who, amount: 1 });
  }
  pushLog(state, `<b>${side.name}</b> plays <b>${card.name}</b>${resonant ? ' — Resonance +1/+1!' : ''}`);
  checkWinner(state);
  return events;
}

export function legalTargets(state, who) {
  const foe = state[who === 'player' ? 'enemy' : 'player'];
  const guards = foe.board.filter((c) => c.keywords.includes('Guard'));
  return guards.length > 0 ? guards : foe.board;
}

export function canAttackFace(state, who) {
  const foe = state[who === 'player' ? 'enemy' : 'player'];
  return !foe.board.some((c) => c.keywords.includes('Guard'));
}

export function attack(state, who, attackerId, targetId /* null = enemy hero */) {
  const side = state[who];
  const foeName = who === 'player' ? 'enemy' : 'player';
  const foe = state[foeName];
  const attacker = side.board.find((c) => c.id === attackerId);
  if (!attacker || attacker.sick || attacker.exhausted) return null;
  const events = [];
  if (targetId === null) {
    if (!canAttackFace(state, who)) return null;
    foe.life -= attacker.atk;
    if (who === 'player') state.stats.damage += attacker.atk;
    events.push({ type: 'face', who, attacker, amount: attacker.atk });
    pushLog(state, `<b>${attacker.name}</b> strikes <b>${foe.name}</b> for ${attacker.atk}.`);
  } else {
    const defender = foe.board.find((c) => c.id === targetId);
    if (!defender || !legalTargets(state, who).includes(defender)) return null;
    const hpBefore = defender.hp;
    const dealt = damageCreature(defender, attacker.atk);
    const taken = damageCreature(attacker, defender.atk);
    if (attacker.keywords.includes('Pierce') && dealt >= hpBefore && attacker.atk > hpBefore) {
      const excess = attacker.atk - hpBefore;
      foe.life -= excess;
      events.push({ type: 'face', who, attacker, amount: excess });
      pushLog(state, `<b>${attacker.name}</b> pierces through for ${excess} more!`);
    }
    events.push({ type: 'clash', who, attacker, defender, dealt, taken });
    pushLog(state, `<b>${attacker.name}</b> clashes with <b>${defender.name}</b> (${dealt} dealt, ${taken} taken).`);
  }
  if (attacker.keywords.includes('Drain') && attacker.atk > 0) {
    side.life = Math.min(side.maxLife, side.life + attacker.atk);
    events.push({ type: 'drain', who, amount: attacker.atk });
  }
  attacker.exhausted = true;
  state.selectedId = null;
  sweepDead(state, events);
  checkWinner(state);
  return events;
}

function damageCreature(card, amount) {
  if (amount <= 0) return 0;
  if (card.wardUp) { card.wardUp = false; return 0; }
  card.hp -= amount;
  return amount;
}

function sweepDead(state, events) {
  for (const who of ['player', 'enemy']) {
    const side = state[who];
    for (const card of [...side.board]) {
      if (card.hp <= 0) {
        side.board.splice(side.board.indexOf(card), 1);
        events.push({ type: 'death', who, card });
        if (who === 'enemy') state.stats.kills += 1;
        pushLog(state, `<b>${card.name}</b> falls.`);
      }
    }
  }
}

function checkWinner(state) {
  if (state.player.life <= 0) { state.winner = 'enemy'; state.phase = 'over'; }
  else if (state.enemy.life <= 0) { state.winner = 'player'; state.phase = 'over'; }
}

// The enemy telegraphs its plan so the player can counter it (criterion: readable opponent).
export function describeIntent(state) {
  const foe = state.enemy;
  const ready = foe.board.filter((c) => !c.sick && !c.exhausted);
  const faceDamage = ready.reduce((sum, c) => sum + c.atk, 0);
  if (faceDamage >= state.player.life && canAttackFace(state, 'enemy')) return `⚠ ${foe.name} intends: LETHAL — every creature goes for your hero!`;
  if (state.player.board.some((c) => c.keywords.includes('Guard'))) return `${foe.name} intends: break through your Guard line.`;
  const weakest = [...state.player.board].sort((a, b) => a.hp - b.hp)[0];
  if (weakest && ready.some((c) => c.atk >= weakest.hp)) return `${foe.name} intends: hunt your ${weakest.name}.`;
  if (foe.hand.some((c) => c.cost <= foe.energy)) return `${foe.name} intends: summon reinforcements, then strike.`;
  return `${foe.name} intends: strike your hero directly.`;
}

// One AI action per call so the UI can animate each step. Returns events or null when done.
export function aiStep(state) {
  if (state.phase !== 'play' || state.active !== 'enemy') return null;
  const foe = state.enemy;
  // 1) Play the most expensive affordable card, preferring a Resonance chain.
  const playable = foe.hand.filter((c) => canPlay(state, 'enemy', c));
  if (playable.length > 0) {
    playable.sort((a, b) => (resonanceApplies(state, b) - resonanceApplies(state, a)) || (b.cost - a.cost));
    return playCard(state, 'enemy', playable[0].id);
  }
  // 2) Attack with the strongest ready creature.
  const ready = foe.board.filter((c) => !c.sick && !c.exhausted).sort((a, b) => b.atk - a.atk);
  if (ready.length === 0) return null;
  const attacker = ready[0];
  const targets = legalTargets(state, 'enemy');
  const lethalFace = canAttackFace(state, 'enemy')
    && foe.board.filter((c) => !c.sick && !c.exhausted).reduce((s, c) => s + c.atk, 0) >= state.player.life;
  if (lethalFace) return attack(state, 'enemy', attacker.id, null);
  // Favourable trade: kill a target and survive, biggest threat first.
  const trades = targets
    .filter((t) => attacker.atk >= t.hp && t.atk < attacker.hp)
    .sort((a, b) => b.atk - a.atk);
  if (trades.length > 0) return attack(state, 'enemy', attacker.id, trades[0].id);
  // Remove a Guard or a big threat even at cost, else go face.
  const mustKill = targets.filter((t) => t.keywords.includes('Guard') || t.atk >= 5)
    .sort((a, b) => b.atk - a.atk);
  if (mustKill.length > 0) return attack(state, 'enemy', attacker.id, mustKill[0].id);
  if (canAttackFace(state, 'enemy')) return attack(state, 'enemy', attacker.id, null);
  if (targets.length > 0) return attack(state, 'enemy', attacker.id, targets.sort((a, b) => a.hp - b.hp)[0].id);
  return null;
}

function pushLog(state, html) {
  state.log.push(html);
  if (state.log.length > 4) state.log.shift();
}
