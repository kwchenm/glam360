// What a player collects: the daily streak, star coins, pieces scored, S themes, hidden titles
// and card decorations. Kept only in this browser.
import { dayKey } from './looks.js';

// Card decorations and colours, bought with star coins. 'none' is always there.
export const SHOP = [
  { id: 'lace', kind: 'frame', cost: 30 }, { id: 'film', kind: 'frame', cost: 50 }, { id: 'gold', kind: 'frame', cost: 90 },
  { id: 'hearts', kind: 'sticker', cost: 20 }, { id: 'stars', kind: 'sticker', cost: 40 }, { id: 'snow', kind: 'sticker', cost: 60 },
  { id: 'candy', kind: 'colors', cost: 40, c: ['#b8f2e6', '#ffd6ff', '#caffbf', '#fdffb6', '#a0c4ff', '#ffadad'] },
  { id: 'jewel', kind: 'colors', cost: 80, c: ['#0f8b8d', '#5f0f40', '#9a031e', '#fb8b24', '#3a0ca3', '#06d6a0'] },
];
const EMPTY = { coins: 0, streak: 0, longest: 0, last: '', worn: {}, s: {}, eggs: {}, own: {}, frame: 'none', sticker: 'none' };

export class Progress {
  constructor(store) { this.store = store; this.d = { ...EMPTY, ...(store.get('progress') || {}) }; }
  save() { this.store.set('progress', this.d); }
  // Days in a row, 0 once a day was missed.
  streak(now = new Date()) {
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return this.d.last === dayKey(now) || this.d.last === dayKey(y) ? this.d.streak : 0;
  }
  doneToday(now = new Date()) { return this.d.last === dayKey(now); }
  // After a look was scored. Tells what was new, with the coins earned.
  scored({ look, theme, total, eggs }, now = new Date()) {
    const d = this.d, out = { coins: 0, checkedIn: false, newS: false, newEggs: [] };
    if (!this.doneToday(now)) {
      d.streak = this.streak(now) + 1; d.last = dayKey(now); d.longest = Math.max(d.longest, d.streak);
      out.checkedIn = true; out.coins += 10 + 2 * Math.min(d.streak, 7);
    }
    for (const x of Object.values(look.items)) d.worn[x.id] = 1;
    if (total >= 90 && !d.s[theme.id]) { d.s[theme.id] = 1; out.newS = true; out.coins += 20; }
    for (const e of eggs) if (!d.eggs[e]) { d.eggs[e] = 1; out.newEggs.push(e); out.coins += 30; }
    d.coins += out.coins;
    this.save();
    return out;
  }
  owns(id) { return id === 'none' || !!this.d.own[id]; }
  buy(id) {
    const x = SHOP.find((s) => s.id === id);
    if (!x || this.owns(id) || this.d.coins < x.cost) return false;
    this.d.coins -= x.cost; this.d.own[id] = 1;
    if (x.kind !== 'colors') this.d[x.kind] = id;
    this.save();
    return true;
  }
  use(kind, id) { if (!this.owns(id)) return; this.d[kind] = id; this.save(); }
  get colors() { return SHOP.filter((x) => x.kind === 'colors' && this.owns(x.id)).flatMap((x) => x.c); }
}
