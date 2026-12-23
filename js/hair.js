// Hairstyle and colour lists. The pictures are in assets/2d/hair.
// The order matters: share codes store the position in these lists.
export const HAIR_STYLES = [
  ['long', '長直髮', ['elegant', 'school', 'sweet']], ['wavy', '大波浪', ['elegant', 'party', 'luxe', 'sweet']],
  ['bob', '鮑伯頭', ['french', 'cool', 'office']], ['lob', '內彎中長髮', ['office', 'sweet', 'casual']],
  ['pony', '高馬尾', ['sporty', 'casual', 'street']], ['twin', '雙馬尾', ['cute', 'y2k', 'school']],
  ['bun', '丸子頭', ['ballet', 'casual', 'chinese']], ['buns', '包包頭', ['cute', 'chinese', 'y2k']],
  ['halfup', '公主頭', ['sweet', 'elegant', 'french']], ['braids', '雙麻花辮', ['forest', 'cute', 'school']],
  ['sidebraid', '側邊辮', ['forest', 'french', 'elegant']], ['wolf', '狼尾剪', ['cool', 'street', 'y2k']],
  ['pixie', '精靈短髮', ['cool', 'french', 'sporty']], ['curly', '蓬鬆捲髮', ['retro', 'party', 'forest']],
].map(([id, name, tags]) => ({ id, name, tags }));
export const BANGS = [['air', '空氣瀏海'], ['blunt', '齊瀏海'], ['curtain', '八字瀏海'], ['side', '斜瀏海'], ['none', '無瀏海']].map(([id, name]) => ({ id, name }));
export const HAIR_COLORS = ['#1d1614', '#2e211c', '#4a3226', '#6b4a35', '#8a5a3a', '#a8774f', '#c79a6b', '#e2c49a', '#f1dfc0', '#d9d4cf', '#9a9aa2', '#7a2a2a', '#b0413e', '#d8735a', '#e89ab0', '#f4c4d4', '#b08ad0', '#6a5aa8', '#5a84c4', '#9ad0e0', '#6aa89a', '#2e3a5a'];
export const STREAKS = [['none', '無'], ['ombre', '漸層'], ['inner', '內層挑染'], ['front', '前挑染'], ['tips', '髮尾挑染']].map(([id, name]) => ({ id, name }));

// Styles without a picture yet keep their place in the list but are never offered.
const hidden = new Set();
export const hideHair = (ids) => ids.forEach((id) => hidden.add(id));
export const isHiddenHair = (id) => hidden.has(id);
export const shownHair = () => HAIR_STYLES.filter((x) => !hidden.has(x.id));
