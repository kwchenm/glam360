// Hidden titles: a certain mix of pieces, hair and makeup. Names and hints are in js/lang.
// any() = one of these pieces is worn; all() = every one of them.
const all = (s, ...ids) => { const w = Object.values(s.items).map((x) => x?.id); return ids.every((i) => w.includes(i)); };
const any = (s, ...ids) => Object.values(s.items).some((x) => ids.includes(x?.id));
const hair = (s, ...ids) => ids.includes(s.hair.style);
const EGGS = [
  ['redcarpet', (s) => any(s, 'gown', 'mgown') && all(s, 'tiara', 'drops') && hair(s, 'wavy') && s.mk.shadow === 'smoky'],
  ['rockwolf', (s) => all(s, 'biker', 'combat', 'choker') && hair(s, 'wolf') && s.mk.liner === 'smoky'],
  ['pariscat', (s) => all(s, 'breton', 'beret') && s.mk.liner === 'cat' && s.mk.expr === 'cat'],
  ['swan', (s) => all(s, 'tulle', 'flat', 'tiara') && hair(s, 'bun') && s.mk.extras.includes('gems')],
  ['disco', (s) => all(s, 'flare', 'hoops') && any(s, 'platform', 'sandal') && hair(s, 'curly') && s.mk.shadow === 'glitter'],
  ['catcafe', (s) => all(s, 'catears') && s.mk.iris === 'cat' && s.mk.expr === 'cat' && s.mk.eye === 'cat'],
  ['elf', (s) => all(s, 'flowers', 'tier', 'basket') && hair(s, 'pixie') && s.mk.iris === 'star'],
  ['library', (s) => all(s, 'round', 'pleat') && any(s, 'shirt', 'sailor') && hair(s, 'braids') && s.mk.extras.includes('lines')],
  ['summer', (s) => all(s, 'sundress', 'straw', 'basket') && s.mk.blush === 'sunburn' && s.mk.extras.includes('freckle')],
  ['moon', (s) => all(s, 'hanfu', 'pearlclip') && hair(s, 'buns') && s.mk.lip === 'heart' && s.mk.extras.includes('gems')],
  ['shanghai', (s) => all(s, 'qipao', 'furcoat', 'drops') && hair(s, 'wavy')],
  ['santa', (s) => all(s, 'santa', 'bells', 'puffer') && hair(s, 'buns', 'twin') && s.mk.extras.includes('nose')],
  ['millennium', (s) => all(s, 'heartsg', 'crop', 'heartbag', 'loose') && s.mk.iris === 'heart'],
].map(([id, test]) => ({ id, test }));
export { EGGS };
export const eggsOf = (look) => EGGS.filter((e) => e.test(look)).map((e) => e.id);
