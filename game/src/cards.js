// The card pool: four suits told apart by colour and shape, never by text alone.
// Ember ▲ strikes fast, Tide ● endures and drains, Thorn ◆ guards the line,
// Star ★ bends the rules. Keywords: Rush, Guard, Drain, Spark, Ward, Pierce.
export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', color: '#ff5a3c', blurb: 'fast and furious' },
  tide: { name: 'Tide', glyph: '●', color: '#3fa7ff', blurb: 'deep and draining' },
  thorn: { name: 'Thorn', glyph: '◆', color: '#4ade80', blurb: 'guards the line' },
  star: { name: 'Star', glyph: '★', color: '#ffd166', blurb: 'bends the rules' },
};

export const KEYWORDS = {
  Rush: 'Can attack the turn it is played.',
  Guard: 'Enemies must attack this first.',
  Drain: 'Damage it deals heals your hero.',
  Spark: 'On play: deal 1 to the enemy hero.',
  Ward: 'The first damage it takes is negated.',
  Pierce: 'Excess damage carries through to the enemy hero.',
};

// [name, suit, cost, attack, health, keywords, art glyph]
const POOL = [
  ['Cinder Imp', 'ember', 1, 2, 1, ['Rush'], '👺'],
  ['Ash Runner', 'ember', 2, 3, 2, ['Rush'], '🦊'],
  ['Ember Hound', 'ember', 2, 2, 3, ['Spark'], '🐺'],
  ['Pyre Knight', 'ember', 3, 4, 3, [], '♞'],
  ['Magma Golem', 'ember', 5, 6, 5, [], '🌋'],
  ['Phoenix Matriarch', 'ember', 7, 7, 6, ['Rush', 'Spark'], '🦅'],
  ['Tide Sprite', 'tide', 1, 1, 2, ['Drain'], '🧚'],
  ['Reef Stalker', 'tide', 2, 2, 3, ['Drain'], '🦈'],
  ['Mist Serpent', 'tide', 3, 3, 4, ['Ward'], '🐍'],
  ['Abyss Leviathan', 'tide', 6, 5, 8, ['Drain'], '🐙'],
  ['Stormcaller', 'tide', 4, 4, 4, ['Spark'], '🌩️'],
  ['Thorn Sprout', 'thorn', 1, 1, 3, ['Guard'], '🌱'],
  ['Bramble Bear', 'thorn', 3, 3, 5, ['Guard'], '🐻'],
  ['Elder Treant', 'thorn', 5, 4, 8, ['Guard'], '🌳'],
  ['Venom Dryad', 'thorn', 2, 3, 2, [], '🌿'],
  ['Grove Warden', 'thorn', 4, 3, 6, ['Guard', 'Ward'], '🦌'],
  ['Star Moth', 'star', 1, 2, 1, ['Spark'], '🦋'],
  ['Comet Rider', 'star', 3, 4, 2, ['Rush'], '☄️'],
  ['Moon Oracle', 'star', 2, 1, 4, ['Ward'], '🦉'],
  ['Nova Dragon', 'star', 8, 8, 8, ['Spark'], '🐉'],
  ['Void Jester', 'star', 4, 5, 3, [], '🃏'],
  ['Dawn Paladin', 'star', 5, 5, 5, ['Drain', 'Ward'], '⚔️'],
  ['Cinder Lancer', 'ember', 3, 4, 2, ['Pierce'], '🔱'],
  ['Riptide Duelist', 'tide', 4, 4, 5, ['Pierce', 'Drain'], '🌊'],
  ['Thornback Charger', 'thorn', 4, 5, 4, ['Pierce'], '🦏'],
  ['Eclipse Assassin', 'star', 5, 6, 3, ['Pierce', 'Ward'], '🌑'],
];

let nextId = 1;
export function makeCard(template) {
  const [name, suit, cost, atk, hp, keywords, art] = template;
  return {
    id: nextId++, name, suit, cost, atk, hp, maxHp: hp, baseAtk: atk,
    keywords: [...keywords], art, sick: true, exhausted: false, wardUp: keywords.includes('Ward'),
  };
}

// A 24-card deck: the whole pool plus a second copy of the two cheapest of each suit.
export function buildDeck(rng, bonusNames = []) {
  const templates = [...POOL];
  for (const suit of Object.keys(SUITS)) {
    const cheap = POOL.filter((t) => t[1] === suit).sort((a, b) => a[2] - b[2]);
    templates.push(cheap[0], cheap[1]);
  }
  for (const name of bonusNames) { const t = POOL.find((x) => x[0] === name); if (t) templates.push(t); }
  const deck = templates.map(makeCard);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function cardByName(name) {
  return makeCard(POOL.find((t) => t[0] === name));
}

// Small deterministic RNG so a seed always deals the same duel (screenshots, replays).
export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Draft reward: three distinct cards, one per choice, weighted to the strong end.
export function draftChoices(rng) {
  const strong = POOL.filter((t) => t[2] >= 3);
  const picks = [];
  while (picks.length < 3) {
    const t = strong[Math.floor(rng() * strong.length)];
    if (!picks.includes(t)) picks.push(t);
  }
  return picks.map(makeCard);
}
