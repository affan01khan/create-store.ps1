// Adds product images (real files in public/images) and 20 new products. Safe to run again.
// Usage (in the project folder):  node seed-more.js
const fs = require('fs'), path = require('path');
const db = require('./db');
const dir = path.join(__dirname, 'public', 'images');
fs.mkdirSync(dir, { recursive: true });

const SHAPES = {
  tee: 'M120 90L160 70Q200 100 240 70L280 90L335 150L295 185L270 165V320H130V165L105 185L65 150Z',
  longtee: 'M120 90L160 70Q200 100 240 70L280 90L350 250L312 266L270 165V320H130V165L88 266L50 250Z',
  hoodie: 'M120 95L160 75Q200 115 240 75L280 95L350 255L310 270L270 175V325H130V175L90 270L50 255ZM160 75Q200 10 240 75Q200 120 160 75Z',
  jacket: 'M120 90L160 70L200 100L240 70L280 90L350 255L310 270L270 175V325H130V175L90 270L50 255ZM200 100V325',
  pants: 'M130 60H270L298 335H215L200 160L185 335H102Z',
  shorts: 'M125 80H275L305 250H215L200 160L185 250H95Z',
  cap: 'M85 245Q85 125 200 125Q315 125 315 245ZM285 245Q380 250 345 285Q300 280 265 262Z',
  beanie: 'M100 250Q100 110 200 110Q300 110 300 250ZM90 250H310V290H90ZM200 110V80',
  bag: 'M105 150H295V320H105ZM140 150Q200 30 260 150M105 210H295',
  backpack: 'M120 110Q200 40 280 110V330H120ZM150 220H250V290H150ZM120 110H280',
  tote: 'M105 140H295L305 330H95ZM150 140Q150 60 200 60Q250 60 250 140',
  pin: 'M200 90L225 150L290 155L240 200L255 265L200 232L145 265L160 200L110 155L175 150Z',
  vinyl: 'M200 60A140 140 0 1 0 200.1 60ZM200 150A50 50 0 1 0 200.1 150ZM200 193A7 7 0 1 0 200.1 193Z',
  mug: 'M115 130H280V295Q280 335 245 335H150Q115 335 115 295ZM280 165Q350 170 340 235Q330 275 280 268',
  poster: 'M115 55H285V345H115ZM145 95H255M145 125H225M145 290H255M145 315H200',
  sneaker: 'M55 250L125 150L170 190L260 200Q345 215 350 270V295H55ZM55 270H350M150 175L165 200M175 188L190 210',
  headphones: 'M100 235V200Q100 85 200 85Q300 85 300 200V235M82 215H125V305H82ZM275 215H318V305H275Z',
  glasses: 'M60 185H170V255H60ZM230 185H340V255H230ZM170 205Q200 190 230 205',
  bottle: 'M172 50H228V90L256 130V345H144V130L172 90ZM144 200H256',
  notebook: 'M110 55H290V345H110ZM145 55V345M175 120H260M175 150H240',
  box: 'M200 70L320 130V270L200 330L80 270V130ZM80 130L200 190L320 130M200 190V330',
};
const kindOf = (n) => { n = n.toLowerCase();
  return /backpack/.test(n) ? 'backpack' : /long sleeve/.test(n) ? 'longtee' : /hood/.test(n) ? 'hoodie' : /jacket/.test(n) ? 'jacket' : /short/.test(n) ? 'shorts'
    : /pant|cargo/.test(n) ? 'pants' : /tee|shirt/.test(n) ? 'tee' : /beanie/.test(n) ? 'beanie' : /cap|hat/.test(n) ? 'cap' : /tote/.test(n) ? 'tote' : /bag|pouch/.test(n) ? 'bag'
    : /sneaker|runner|slide/.test(n) ? 'sneaker' : /headphone/.test(n) ? 'headphones' : /glass/.test(n) ? 'glasses' : /bottle/.test(n) ? 'bottle' : /notebook/.test(n) ? 'notebook'
    : /pin/.test(n) ? 'pin' : /vinyl|vol\.|slipmat/.test(n) ? 'vinyl' : /mug|cup/.test(n) ? 'mug' : /poster/.test(n) ? 'poster' : 'box'; };
function image(id, name) {
  const h = (id * 47) % 360, k = kindOf(name), d = SHAPES[k];
  const grid = [1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${i * 50} 0V400M0 ${i * 50}H400"/>`).join('');
  fs.writeFileSync(path.join(dir, `p${id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="hsl(${h},35%,18%)"/><stop offset="1" stop-color="hsl(${h},30%,3%)"/></radialGradient></defs><rect width="400" height="400" fill="url(#g)"/><g stroke="hsl(${h},30%,22%)">${grid}</g><path d="${d}" transform="translate(6 8)" fill="hsl(${h},60%,60%)" opacity=".18"/><path d="${d}" fill="hsl(${h},25%,11%)" stroke="hsl(${h},70%,72%)" stroke-width="3" stroke-linejoin="round" fill-rule="evenodd"/></svg>`);
  return `/images/p${id}.svg`;
}
const cat = (name) => (db.prepare('SELECT id FROM categories WHERE name=?').get(name) || { id: db.prepare('INSERT INTO categories(name) VALUES (?)').run(name).lastInsertRowid }).id;

const NEW = [
  ['Zip Hoodie — Olive', 'Full-zip heavyweight hoodie with kangaroo pockets and a soft brushed interior.', 8900, 22, 'Apparel'],
  ['Long Sleeve Tee — White', 'Relaxed fit long sleeve in 240gsm combed cotton with a back print.', 4200, 35, 'Apparel'],
  ['Varsity Jacket', 'Wool-blend body with faux leather sleeves and embroidered chest patch.', 14500, 10, 'Apparel'],
  ['Shorts — Black', 'Mid-length nylon shorts with elastic waist and zip pocket.', 3900, 40, 'Apparel'],
  ['Beanie — Ribbed', 'Soft ribbed knit beanie with a woven label.', 1900, 60, 'Apparel'],
  ['Court Sneakers — White', 'Low-top leather sneakers with a cushioned insole and gum sole.', 12500, 16, 'Footwear'],
  ['Chunky Runners', 'Layered mesh runners with a thick sole and reflective detail.', 15800, 12, 'Footwear'],
  ['Pool Slides', 'Moulded EVA slides, lightweight and quick drying.', 2800, 50, 'Footwear'],
  ['Backpack — Utility', 'Water-resistant 22L backpack with laptop sleeve and hidden pocket.', 9800, 18, 'Accessories'],
  ['Bucket Hat', 'Cotton twill bucket hat with an embroidered tag.', 2400, 45, 'Accessories'],
  ['Sunglasses — Matte', 'UV400 lenses in a matte black frame with a hard case.', 3200, 30, 'Accessories'],
  ['Crossbody Pouch', 'Compact pouch with adjustable strap for phone and essentials.', 2700, 38, 'Accessories'],
  ['Wireless Headphones', 'Over-ear Bluetooth headphones, 30 hour battery, foldable design.', 18500, 14, 'Music'],
  ['Vol. 03 — 12" Vinyl', 'Third compilation on 180g vinyl, includes a printed insert.', 5500, 24, 'Music'],
  ['Notebook — A5', 'Dotted A5 notebook with hardcover, 160 pages of thick paper.', 1100, 90, 'Home'],
  ['Steel Bottle — 750ml', 'Insulated stainless steel bottle, keeps drinks cold for 24 hours.', 2600, 55, 'Home'],
  ['Poster Set — A3 (3 pack)', 'Three A3 prints on uncoated paper, shipped in a tube.', 2400, 60, 'Home'],
];
let added = 0;
for (const [n, d, p, s, c] of NEW) {
  if (db.prepare('SELECT 1 FROM products WHERE name=?').get(n)) continue;
  db.prepare('INSERT INTO products(name,description,price,stock,category_id) VALUES (?,?,?,?,?)').run(n, d, p, s, cat(c)); added++;
}
let pics = 0;
for (const p of db.prepare("SELECT id,name FROM products WHERE image IS NULL OR image=''").all()) {
  db.prepare('UPDATE products SET image=? WHERE id=?').run(image(p.id, p.name), p.id); pics++;
}
console.log(`Done: ${added} products added, ${pics} product images created in public/images.`);