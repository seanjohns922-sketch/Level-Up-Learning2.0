// Coins children see are real Australian coin pictures, both sides (never drawn discs).
import assert from 'node:assert/strict';
import fs from 'node:fs';

const tails = fs.readdirSync('public/coins').filter((f) => /^coin-.*\.png$/.test(f));
assert(tails.length >= 6, 'Expected the six tails coin pictures in public/coins.');
for (const file of tails) assert(fs.existsSync(`public/coins/heads/${file}`), `Missing the heads side of ${file} in public/coins/heads.`);

const coin = fs.readFileSync('components/chance-hollow/AustralianCoin.tsx', 'utf8');
assert.match(coin, /href: "\/coins\/heads\/coin-1\.png"/, 'The coin toss must show the real $1 heads picture.');
assert.match(coin, /href: "\/coins\/coin-1\.png"/, 'The coin toss must show the real $1 tails picture.');
assert.doesNotMatch(coin, /<(path|text)\b/, 'The coin toss must not draw a coin by hand.');
assert.match(coin, /clipPath=\{svg\.url\("coin"\)\}/, 'Both sides are clipped to the same coin circle (no white square behind tails).');
// Each side's coin is measured inside its own picture, so both draw COIN units across.
for (const [file, side] of [['public/coins/coin-1.png', 'tails'], ['public/coins/heads/coin-1.png', 'heads']]) {
  const row = coin.match(new RegExp(`${side}: \\{[^}]*width: (\\d+), height: (\\d+), centreX: (\\d+), centreY: (\\d+), diameter: (\\d+)`));
  assert(row, `The ${side} side must record where its coin sits in ${file}.`);
  const png = fs.readFileSync(file);
  assert.equal(png.readUInt32BE(16), Number(row[1]), `${file} width changed: re-measure the ${side} coin.`);
  assert.equal(png.readUInt32BE(20), Number(row[2]), `${file} height changed: re-measure the ${side} coin.`);
}

console.log(`PASS: ${tails.length} coins have real heads and tails pictures; the coin toss uses the real $1 coin.`);
