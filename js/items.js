// The wardrobe: every piece with its colours and tags. The pictures are in assets/2d.
// The order matters: share codes store the position of a piece in this list.
export const SLOTS = [
  ['top', '上衣'], ['bottom', '下身'], ['dress', '洋裝'], ['outer', '外套'], ['legwear', '襪子'], ['shoes', '鞋子'],
  ['hat', '帽子'], ['hairacc', '髮飾'], ['ear', '耳環'], ['neck', '項鍊'], ['glasses', '眼鏡'], ['bag', '包包'],
].map(([id, name]) => ({ id, name }));
export const TAGS = {
  sweet: '甜美', elegant: '優雅', casual: '休閒', street: '街頭', office: '通勤', school: '學院', sporty: '運動', party: '派對', luxe: '奢華', french: '法式',
  cute: '可愛', cool: '酷帥', y2k: 'Y2K', retro: '復古', forest: '森林系', ballet: '芭蕾', chinese: '東方', xmas: '聖誕', beach: '度假', winter: '冬日',
};

export const ITEMS = [
  // top
  ['tee', 'top', 'T恤', ['casual', 'street', 'sporty'], '#ffffff', '#e0456a', 'solid', 'cotton'],
  ['breton', 'top', '條紋海軍衫', ['french', 'casual', 'beach'], '#fbf8f2', '#2a3a66', 'stripe', 'cotton'],
  ['offsh', 'top', '荷葉領上衣', ['sweet', 'french', 'beach'], '#fff4ec', '#e88aa0', 'solid', 'cotton'],
  ['cami', 'top', '寬肩背心', ['sweet', 'party', 'beach'], '#f6d6dc', '#ffffff', 'solid', 'satin'],
  ['turtle', 'top', '高領毛衣', ['winter', 'elegant', 'french', 'office'], '#efe2d0', '#d9c4a8', 'solid', 'knit'],
  ['shirt', 'top', '白襯衫', ['office', 'school', 'french'], '#ffffff', '#f4f1ec', 'solid', 'cotton'],
  ['ruffle', 'top', '荷葉邊襯衫', ['elegant', 'office', 'french'], '#fffaf4', '#f4e6d8', 'solid', 'satin'],
  ['puff', 'top', '泡泡袖上衣', ['french', 'sweet', 'elegant'], '#fff8ee', '#f08aa0', 'solid', 'cotton'],
  ['crop', 'top', '短版上衣', ['y2k', 'street', 'sporty'], '#f7d9e3', '#1d1d22', 'solid', 'knit'],
  ['tube', 'top', '蝴蝶結背心', ['party', 'beach', 'y2k'], '#e0456a', '#ffffff', 'solid', 'satin'],
  ['sailor', 'top', '水手服', ['school', 'cute'], '#ffffff', '#2a3a66', 'solid', 'cotton'],
  ['sportbra', 'top', '運動背心', ['sporty', 'street', 'y2k'], '#2b2b30', '#ff7aa2', 'solid', 'cotton'],
  ['hoodie', 'top', '帽T', ['street', 'sporty', 'casual', 'winter'], '#d9d2e9', '#ffffff', 'solid', 'cotton'],
  ['ccardi', 'top', '短版針織衫', ['french', 'sweet', 'casual'], '#f4d6c8', '#fffaf0', 'solid', 'knit'],
  // bottom
  ['pleat', 'bottom', '百褶裙', ['school', 'cute', 'y2k'], '#2f3a5a', '#a83a4a', 'plaid', 'cotton'],
  ['aline', 'bottom', 'A字裙', ['casual', 'french', 'office'], '#c9a27a', '#3a2a22', 'solid', 'cotton'],
  ['circle', 'bottom', '傘狀長裙', ['elegant', 'french', 'sweet'], '#e8a0b4', '#ffffff', 'solid', 'satin'],
  ['pencil', 'bottom', '窄裙', ['office', 'elegant'], '#2b2b33', '#c9a27a', 'solid', 'cotton'],
  ['tier', 'bottom', '蛋糕裙', ['forest', 'sweet', 'beach'], '#f4ead8', '#c98a6b', 'solid', 'cotton'],
  ['tulle', 'bottom', '紗裙', ['ballet', 'sweet', 'party'], '#f6c9d6', '#f6c9d6', 'solid', 'sheer'],
  ['jeans', 'bottom', '牛仔褲', ['casual', 'street'], '#4a6fa5', '#e0b050', 'denim', 'cotton'],
  ['wide', 'bottom', '寬褲', ['office', 'french', 'casual'], '#d8c8b0', '#8a6a4a', 'solid', 'cotton'],
  ['shorts', 'bottom', '牛仔短褲', ['beach', 'casual', 'y2k'], '#8fb0d8', '#f4f1ec', 'denim', 'cotton'],
  ['flare', 'bottom', '喇叭褲', ['retro', 'y2k', 'street'], '#7a4e2e', '#e8c46a', 'solid', 'velvet'],
  ['jogger', 'bottom', '縮口運動褲', ['sporty', 'street', 'casual'], '#b9b2a6', '#ffffff', 'solid', 'cotton'],
  ['suspender', 'bottom', '吊帶裙', ['cute', 'school', 'forest'], '#3a4a6a', '#e8c46a', 'solid', 'cotton'],
  ['mermaid', 'bottom', '魚尾裙', ['party', 'luxe', 'elegant'], '#2a2440', '#e8c46a', 'solid', 'sequin'],
  // dress
  ['sundress', 'dress', '小洋裝', ['sweet', 'casual', 'beach'], '#fff3ea', '#f08aa0', 'floral', 'cotton'],
  ['slip', 'dress', '緞面背心裙', ['elegant', 'party', 'luxe'], '#b9a7e6', '#ffffff', 'solid', 'satin'],
  ['gown', 'dress', '晚禮服', ['party', 'luxe', 'elegant'], '#c8304a', '#e8c46a', 'solid', 'satin'],
  ['princess', 'dress', '公主蓬蓬裙', ['cute', 'sweet', 'party'], '#f4b8cc', '#ffffff', 'solid', 'cotton'],
  ['qipao', 'dress', '旗袍', ['chinese', 'elegant', 'luxe'], '#b8243a', '#e8c46a', 'peony', 'satin'],
  ['shirtdress', 'dress', '襯衫洋裝', ['office', 'french', 'casual'], '#bcd4e6', '#ffffff', 'vstripe', 'cotton'],
  ['knitdress', 'dress', '針織洋裝', ['winter', 'casual', 'french'], '#c9a27a', '#f4ead8', 'solid', 'knit'],
  ['mgown', 'dress', '魚尾禮服', ['luxe', 'party'], '#2a2f5a', '#e8c46a', 'solid', 'sequin'],
  ['hanfu', 'dress', '漢服襦裙', ['chinese', 'elegant', 'forest'], '#f4c4d4', '#ffffff', 'solid', 'cotton'],
  ['xmasdress', 'dress', '聖誕洋裝', ['xmas', 'cute', 'party'], '#b3202e', '#ffffff', 'solid', 'velvet'],
  // outer
  ['denimjk', 'outer', '牛仔外套', ['casual', 'street', 'y2k'], '#6f90c0', '#e0b050', 'denim', 'cotton'],
  ['cardi', 'outer', '針織開襟衫', ['french', 'sweet', 'casual', 'school'], '#f2e6d0', '#fffaf0', 'solid', 'knit'],
  ['blazer', 'outer', '西裝外套', ['office', 'elegant', 'french'], '#2b2b33', '#e8c46a', 'solid', 'cotton'],
  ['trench', 'outer', '風衣', ['french', 'office', 'elegant'], '#c9ab7f', '#3a2a22', 'solid', 'cotton'],
  ['biker', 'outer', '皮衣外套', ['cool', 'street', 'y2k'], '#1d1a1c', '#c0c4cc', 'solid', 'leather'],
  ['tweed', 'outer', '小香風外套', ['french', 'elegant', 'luxe'], '#f5efe6', '#2a2a2a', 'hound', 'cotton'],
  ['furcoat', 'outer', '毛絨大衣', ['luxe', 'winter', 'elegant'], '#f2e8dc', '#c9a27a', 'solid', 'fur'],
  ['puffer', 'outer', '羽絨外套', ['winter', 'street', 'sporty'], '#f4f0ea', '#2b2b30', 'solid', 'satin'],
  // legwear
  ['ankle', 'legwear', '短襪', ['casual', 'sporty', 'school'], '#ffffff', '#e0456a', 'solid', 'cotton'],
  ['frill', 'legwear', '蕾絲短襪', ['cute', 'sweet', 'school'], '#ffffff', '#ffffff', 'solid', 'cotton'],
  ['crew', 'legwear', '中筒襪', ['school', 'street', 'casual'], '#ffffff', '#2a3a66', 'solid', 'cotton'],
  ['knee', 'legwear', '過膝襪', ['school', 'cute', 'y2k'], '#1d1d22', '#ffffff', 'solid', 'cotton'],
  ['tights', 'legwear', '褲襪', ['office', 'elegant', 'winter', 'french'], '#2a2226', '#2a2226', 'solid', 'sheer'],
  ['fishnet', 'legwear', '蝴蝶結長襪', ['cute', 'y2k', 'party'], '#ffffff', '#ff5f95', 'solid', 'cotton'],
  ['loose', 'legwear', '泡泡襪', ['y2k', 'school'], '#ffffff', '#ffffff', 'solid', 'knit'],
  ['warmer', 'legwear', '暖腿套', ['ballet', 'winter', 'y2k'], '#f2c4cf', '#ffffff', 'solid', 'knit'],
  // shoes
  ['sneaker', 'shoes', '小白鞋', ['casual', 'sporty', 'street', 'school'], '#ffffff', '#f4f1ec', 'solid', 'cotton'],
  ['mary', 'shoes', '瑪莉珍鞋', ['cute', 'school', 'sweet', 'retro'], '#1d1a1c', '#1d1a1c', 'solid', 'leather'],
  ['pump', 'shoes', '公主低跟鞋', ['office', 'elegant', 'party', 'luxe'], '#f2c2b5', '#2a2226', 'solid', 'leather'],
  ['sandal', 'shoes', '綁帶涼跟鞋', ['party', 'beach', 'luxe'], '#e8c77a', '#e8c77a', 'solid', 'satin'],
  ['loafer', 'shoes', '樂福鞋', ['school', 'office', 'french', 'retro'], '#4a2e22', '#2a1d18', 'solid', 'leather'],
  ['ankleboot', 'shoes', '短靴', ['cool', 'french', 'winter', 'street'], '#1d1a1c', '#1d1a1c', 'solid', 'leather'],
  ['kneeboot', 'shoes', '長靴', ['elegant', 'winter', 'luxe', 'cool'], '#5a3a26', '#2a1d18', 'solid', 'leather'],
  ['flat', 'shoes', '芭蕾平底鞋', ['ballet', 'french', 'sweet'], '#f4c4d4', '#e8a0b4', 'solid', 'satin'],
  ['platform', 'shoes', '厚底鞋', ['y2k', 'street', 'cool'], '#1d1a1c', '#1d1a1c', 'solid', 'leather'],
  ['combat', 'shoes', '馬丁靴', ['cool', 'street', 'y2k', 'winter'], '#1d1a1c', '#e8c46a', 'solid', 'leather'],
  ['slide', 'shoes', '涼拖鞋', ['beach', 'casual'], '#f4ead8', '#c98a6b', 'solid', 'cotton'],
  // hat
  ['beret', 'hat', '貝雷帽', ['french', 'retro', 'winter'], '#b8243a', '#1d1a1c', 'solid', 'cotton'],
  ['bucket', 'hat', '漁夫帽', ['street', 'casual', 'y2k'], '#f4ead8', '#1d1a1c', 'solid', 'cotton'],
  ['straw', 'hat', '草編大帽', ['beach', 'french', 'forest'], '#e8cf9a', '#1d1a1c', 'straw', 'cotton'],
  ['cap', 'hat', '棒球帽', ['sporty', 'street', 'casual'], '#ffffff', '#2a3a66', 'solid', 'cotton'],
  ['beanie', 'hat', '毛線帽', ['winter', 'street', 'casual'], '#e0456a', '#ffffff', 'solid', 'knit'],
  ['santa', 'hat', '聖誕帽', ['xmas', 'cute'], '#c8202e', '#ffffff', 'solid', 'velvet'],
  ['fedora', 'hat', '紳士帽', ['retro', 'cool', 'french'], '#3a2a22', '#1d1a1c', 'solid', 'cotton'],
  // hairacc
  ['bow', 'hairacc', '蝴蝶結', ['sweet', 'cute', 'school'], '#e0456a', '#ffffff', 'solid', 'satin'],
  ['headband', 'hairacc', '髮箍', ['elegant', 'school', 'french'], '#1d1a1c', '#e8c46a', 'solid', 'velvet'],
  ['pearlclip', 'hairacc', '珍珠髮夾', ['elegant', 'sweet', 'french'], '#fbf3ea', '#e8c46a', 'solid', 'cotton', { solid: 'pearl' }],
  ['catears', 'hairacc', '貓耳髮箍', ['cute', 'y2k', 'cool'], '#1d1a1c', '#f4a6c0', 'solid', 'cotton'],
  ['tiara', 'hairacc', '公主皇冠', ['party', 'luxe', 'cute'], '#e9c77b', '#ff9ec4', 'solid', 'cotton', { solid: 'metal' }],
  ['flowers', 'hairacc', '花環', ['forest', 'beach', 'sweet'], '#f7b2c4', '#f2c94c', 'solid', 'cotton'],
  ['scrunchie', 'hairacc', '大腸圈', ['casual', 'y2k', 'sporty'], '#f4c4d4', '#ffffff', 'solid', 'satin'],
  ['antlers', 'hairacc', '麋鹿角髮箍', ['xmas', 'cute'], '#8a5a3a', '#c8202e', 'solid', 'cotton'],
  // ear
  ['pearl', 'ear', '珍珠耳環', ['elegant', 'french', 'office'], '#fbf3ea', '#e8c46a', 'solid', 'cotton', { solid: 'pearl' }],
  ['hoops', 'ear', '大圈耳環', ['street', 'cool', 'y2k', 'beach'], '#e9c77b', '#e9c77b', 'solid', 'cotton', { solid: 'metal' }],
  ['drops', 'ear', '垂墜耳環', ['party', 'luxe', 'elegant'], '#e9c77b', '#7ab0d8', 'solid', 'cotton', { solid: 'metal' }],
  ['hearts', 'ear', '愛心耳環', ['cute', 'sweet', 'y2k'], '#ff7aa2', '#e9c77b', 'solid', 'cotton', { solid: 'gem' }],
  ['stars', 'ear', '星星耳環', ['y2k', 'cute', 'party'], '#e9c77b', '#e9c77b', 'solid', 'cotton', { solid: 'metal' }],
  ['bells', 'ear', '聖誕鈴鐺', ['xmas', 'cute'], '#e9c77b', '#c8202e', 'solid', 'cotton', { solid: 'metal' }],
  // neck
  ['pearls', 'neck', '珍珠項鍊', ['elegant', 'french', 'office', 'luxe'], '#fbf3ea', '#e8c46a', 'solid', 'cotton', { solid: 'pearl' }],
  ['choker', 'neck', '絲絨頸鍊', ['cool', 'y2k', 'party', 'retro'], '#1d1a1c', '#e9c77b', 'solid', 'velvet'],
  ['heartneck', 'neck', '愛心項鍊', ['sweet', 'cute', 'casual'], '#e9c77b', '#ff7aa2', 'solid', 'cotton', { solid: 'metal' }],
  ['layered', 'neck', '疊戴金鍊', ['street', 'luxe', 'cool'], '#e9c77b', '#e9c77b', 'solid', 'cotton', { solid: 'metal' }],
  ['scarf', 'neck', '針織圍巾', ['winter', 'casual', 'french'], '#c8304a', '#f4ead8', 'solid', 'knit'],
  ['bowtie', 'neck', '領結', ['school', 'cute', 'retro'], '#c8304a', '#ffffff', 'solid', 'satin'],
  // glasses
  ['round', 'glasses', '圓框眼鏡', ['school', 'retro', 'french'], '#c9a24a', '#ffffff', 'solid', 'cotton', { solid: 'metal' }],
  ['cateye', 'glasses', '貓眼墨鏡', ['cool', 'party', 'retro', 'beach'], '#1d1a1c', '#3a2a2e', 'solid', 'cotton', { solid: 'plastic' }],
  ['heartsg', 'glasses', '愛心墨鏡', ['y2k', 'cute', 'beach'], '#ff7aa2', '#ff9ec4', 'solid', 'cotton', { solid: 'plastic' }],
  ['square', 'glasses', '粗框眼鏡', ['street', 'office', 'cool'], '#2a1d18', '#ffffff', 'solid', 'cotton', { solid: 'plastic' }],
  // bag
  ['crossbody', 'bag', '斜背小包', ['casual', 'street', 'sweet'], '#c9a27a', '#3a2a22', 'solid', 'leather'],
  ['handbag', 'bag', '手提包', ['elegant', 'office', 'luxe'], '#e8d2c0', '#8a5a3a', 'solid', 'leather'],
  ['backpack', 'bag', '後背包', ['school', 'sporty', 'casual'], '#f4c4d4', '#ffffff', 'solid', 'cotton'],
  ['chainbag', 'bag', '菱格鏈條包', ['luxe', 'party', 'elegant'], '#1d1a1c', '#3a3438', 'argyle', 'leather'],
  ['heartbag', 'bag', '愛心包', ['cute', 'y2k', 'sweet'], '#e0456a', '#e9c77b', 'solid', 'leather'],
  ['basket', 'bag', '草編籃子包', ['beach', 'forest', 'french'], '#e8cf9a', '#c8304a', 'straw', 'cotton'],
].map(([id, slot, name, tags, c1, c2, pat, fin, extra = {}]) => ({ id, slot, name, tags, c1, c2, pat, fin, ...extra }));
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
// Pieces whose picture is not drawn yet stay in the list (share codes count on it) but are
// never offered or worn.
const hidden = new Set();
export const hideItems = (ids) => ids.forEach((id) => hidden.add(id));
export const isHidden = (id) => hidden.has(id);
export const bySlot = (slot) => ITEMS.filter((i) => i.slot === slot && !hidden.has(i.id));
