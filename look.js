// Wygląd i nick od gracza: przepuszczamy tylko znane pola i bezpieczne wartości.
const G = require('./gra'), { clamp } = G.SIM, { NATIONS, BRANDS } = G.DATA;
const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, col = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const text = (v, n, d) => { const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f<>]/g, '').trim(); return Array.from(s).slice(0, n).join('') || d; };
// wygląd i styl skoczka od gracza; siła jest u wszystkich taka sama
function look(j, name) {
  j = j && typeof j === 'object' ? j : {}; const s = j.st && typeof j.st === 'object' ? j.st : {};
  return { name, nat: NATIONS[j.nat] ? j.nat : 'POL', suit: col(j.suit, '#d8202f'), suit2: col(j.suit2, '#ffffff'), helmet: col(j.helmet, '#ffffff'), goggles: col(j.goggles, '#f08a24'), gloves: col(j.gloves, '#15171b'), skis: col(j.skis, '#d8202f'), skin: col(j.skin, '#e8b896'), bibCol: '#ffd400', brand: BRANDS.some(b => b.id === j.brand) ? j.brand : BRANDS[0].id,
    st: { v: num(s.v, 0, 24, 14), pitch: num(s.pitch, -5, 7, 0), edge: num(s.edge, 0, 20, 8), arms: num(s.arms, 0, 1, .25), gap: num(s.gap, 0, 14, 7), hip: num(s.hip, -1, 1, 0) }, r: 88, fly: 0, land: 80 };
}
module.exports = { look, text };
