// DOM rendering: heroes, hands, boards, energy, overlays.
// Cards are real DOM so values stay crisp and readable at thumbnail size.
import { SUITS, KEYWORDS } from './cards.js';
import { canPlay, legalTargets, canAttackFace, resonanceApplies, STAGES } from './state.js';

const $ = (id) => document.getElementById(id);

const SHORT_TEXT = {
  Rush: 'Attacks at once', Guard: 'Attack this first', Drain: 'Heals your hero',
  Spark: '⚡1 to enemy hero', Ward: 'Blocks first hit', Pierce: 'Excess hits hero',
};
function keywordText(card) {
  if (card.keywords.length === 0) return 'A steady blade.';
  return card.keywords.map((k) => `<span class="kw">${k}</span>`).join(' · ')
    + `<br>${SHORT_TEXT[card.keywords[0]]}`;
}

export function cardEl(card, opts = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = 'card' + (opts.cls ? ` ${opts.cls}` : '');
  el.style.setProperty('--suit', suit.color);
  el.dataset.cardId = card.id;
  el.title = `${card.name} — ${suit.name} ${suit.glyph}\nCost ${card.cost} · Attack ${card.atk} · Health ${card.hp}\n${card.keywords.map((k) => `${k}: ${KEYWORDS[k]}`).join('\n')}`;
  el.innerHTML = `
    <div class="suit-band"></div>
    <div class="cost-gem">${card.cost}</div>
    <div class="suit-chip" title="${suit.name}">${suit.glyph}</div>
    <div class="art">${card.art}</div>
    <div class="card-name">${card.name}</div>
    <div class="card-text">${keywordText(card)}</div>
    <div class="atk-badge${card.atk > card.baseAtk ? ' buffed' : ''}" title="Attack">⚔${card.atk}</div>
    <div class="hp-badge${card.hp < card.maxHp ? ' hurt' : ''}" title="Health">♥${card.hp}</div>`;
  if (card.wardUp) el.querySelector('.art').insertAdjacentHTML('beforeend', '<span style="position:absolute;font-size:18px;transform:translate(34px,-16px)">🛡️</span>');
  return el;
}

function heroEl(side, targetable) {
  const el = document.createElement('div');
  el.className = 'hero-card' + (targetable ? ' targetable' : '');
  el.innerHTML = `
    <div class="hero-face">${side.face}</div>
    <div class="hero-name">${side.name}</div>
    <div class="hero-title">${side.title}</div>
    <div class="hp-bar"><div class="hp-fill" style="width:${Math.max(0, Math.min(100, side.life / side.maxLife * 100))}%"></div></div>
    <div class="life-badge" title="Life">♥${side.life}</div>`;
  return el;
}

export function render(state, handlers) {
  const banner = $('turn-banner');
  banner.textContent = state.phase === 'over'
    ? (state.winner === 'player' ? 'Victory' : 'Defeat')
    : state.active === 'player' ? `Duel ${state.stage + 1}/3 · Your turn · Round ${state.turn}` : `Duel ${state.stage + 1}/3 · ${state.enemy.name} acts · Round ${state.turn}`;
  banner.classList.toggle('enemy', state.active === 'enemy' && state.phase === 'play');
  $('intent').textContent = state.phase === 'play' && state.active === 'player' ? state.intent : '';

  const selected = state.player.board.find((c) => c.id === state.selectedId);
  const enemyHero = heroEl(state.enemy, !!selected && canAttackFace(state, 'player'));
  enemyHero.id = 'enemy-hero';
  enemyHero.onclick = () => handlers.onEnemyHero();
  $('enemy-hero').replaceWith(enemyHero);
  const playerHero = heroEl(state.player, false);
  playerHero.id = 'player-hero';
  $('player-hero').replaceWith(playerHero);

  const enemyHand = $('enemy-hand');
  enemyHand.innerHTML = '';
  state.enemy.hand.forEach((_, i, arr) => {
    const back = document.createElement('div');
    back.className = 'card back';
    back.style.setProperty('--tilt', `${(i - (arr.length - 1) / 2) * 4}deg`);
    back.textContent = '✦';
    enemyHand.appendChild(back);
  });
  $('enemy-deck').innerHTML = `${state.enemy.deck.length}<small>DECK</small>`;

  const targets = selected ? legalTargets(state, 'player') : [];
  renderBoard($('enemy-board'), state.enemy.board, (card) => ({
    cls: targets.includes(card) ? 'targetable' : (card.exhausted ? 'exhausted' : ''),
    onClick: () => handlers.onEnemyCreature(card.id),
  }));
  renderBoard($('player-board'), state.player.board, (card) => {
    const ready = state.active === 'player' && state.phase === 'play' && !card.sick && !card.exhausted;
    return {
      cls: [ready ? 'ready' : '', card.id === state.selectedId ? 'selected' : '',
        card.exhausted ? 'exhausted' : '', card.sick ? 'sick' : ''].join(' '),
      onClick: () => handlers.onOwnCreature(card.id),
    };
  });

  const hand = $('player-hand');
  hand.innerHTML = '';
  state.player.hand.forEach((card, i, arr) => {
    const playable = canPlay(state, 'player', card);
    const el = cardEl(card, {
      cls: [playable ? 'playable' : 'unplayable',
        playable && resonanceApplies(state, card) ? 'resonant' : ''].join(' '),
    });
    el.style.setProperty('--tilt', `${(i - (arr.length - 1) / 2) * 3.2}deg`);
    el.onclick = () => handlers.onHandCard(card.id);
    hand.appendChild(el);
  });

  const energy = $('energy');
  energy.innerHTML = '';
  for (let i = 0; i < state.player.maxEnergy; i++) {
    const pip = document.createElement('div');
    pip.className = 'pip' + (i < state.player.energy ? ' full' : '');
    energy.appendChild(pip);
  }
  $('energy-label').textContent = `⚡ ENERGY ${state.player.energy}/${state.player.maxEnergy}`;
  $('deck-count').textContent = `Deck ${state.player.deck.length} · Hand ${state.player.hand.length}`;
  const endBtn = $('btn-end');
  endBtn.disabled = !(state.phase === 'play' && state.active === 'player');
  endBtn.textContent = state.active === 'player' ? 'End Turn ⏎' : `${state.enemy.name} acts…`;
  $('log').innerHTML = state.log.map((l) => `<div>${l}</div>`).join('');
}

function renderBoard(row, cards, describe) {
  row.innerHTML = '';
  for (const card of cards) {
    const { cls, onClick } = describe(card);
    const el = cardEl(card, { cls });
    el.onclick = onClick;
    row.appendChild(el);
  }
}

export function showTitle(onPlay) {
  const overlay = $('overlay');
  overlay.classList.remove('hidden');
  const legend = Object.values(SUITS).map((s) =>
    `<div style="--suit:${s.color}"><span style="color:${s.color}">${s.glyph} ${s.name}</span><small>${s.blurb}</small></div>`).join('');
  $('overlay-card').innerHTML = `
    <div class="game-logo">EMBERFALL</div>
    <div class="game-sub">✦ Duels ✦</div>
    <div class="suit-legend">${legend}</div>
    <p class="howto">Climb a <b>three-duel ladder</b>: Vex, Morvain, then the Ember Tyrant.
    Spend energy to summon creatures, chain the same suit for <b>Resonance +1/+1</b>,
    hide behind <b>Guard</b>, pierce through with <b>Pierce</b>, and read each rival's
    declared intent before it strikes. Win a duel, <b>draft a card</b> into your deck, climb on.</p>
    <button class="big-btn" id="btn-play">▶ &nbsp;DUEL</button>
    <p class="howto" style="margin-top:18px;font-size:13px">Click a glowing card to play it ·
    click a ready creature, then its target · Enter ends your turn</p>`;
  $('btn-play').onclick = onPlay;
}

export function showDraft(state, choices, onPick) {
  const overlay = $('overlay');
  overlay.classList.remove('hidden');
  $('overlay-card').innerHTML = `
    <div class="result-title win" style="font-size:54px">🏆 DUEL ${state.stage + 1} WON</div>
    <p class="result-line">${state.enemy.name} falls. Draft one card into your deck for
    <b>${STAGES[state.stage + 1].name}</b>, ${STAGES[state.stage + 1].title} (♥${STAGES[state.stage + 1].life}).</p>
    <div class="draft-row" id="draft-row"></div>`;
  const row = $('draft-row');
  for (const card of choices) {
    const el = cardEl(card, { cls: 'draft-card playable' });
    el.onclick = () => onPick(card);
    row.appendChild(el);
  }
}

export function showResult(state, onAgain) {
  const overlay = $('overlay');
  overlay.classList.remove('hidden');
  const won = state.winner === 'player';
  const champion = won && state.stage >= STAGES.length - 1;
  $('overlay-card').innerHTML = `
    <div class="result-title ${won ? 'win' : 'loss'}">${champion ? '👑 CHAMPION' : won ? '🏆 VICTORY' : '💀 DEFEAT'}</div>
    <p class="result-line">${champion
      ? 'The Ember Tyrant kneels. All three duels are yours — the ember crown is claimed.'
      : won ? `${state.enemy.name} bows over the ashes.`
      : `${state.enemy.name} stands over your banner. Shuffle up and take revenge.`}</p>
    <div class="result-stats">
      <div><b>${state.turn}</b><span>Rounds</span></div>
      <div><b>${state.stats.played}</b><span>Cards played</span></div>
      <div><b>${state.stats.kills}</b><span>Creatures slain</span></div>
      <div><b>${state.stats.damage}</b><span>Hero damage</span></div>
      <div><b>${Math.max(0, state.player.life)}♥</b><span>Life left</span></div>
    </div>
    <button class="big-btn" id="btn-again">↻ &nbsp;DUEL AGAIN</button>`;
  $('btn-again').onclick = onAgain;
}

export function hideOverlay() {
  $('overlay').classList.add('hidden');
}
