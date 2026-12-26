// Ta sama fizyka i te same skocznie, których używa gra w przeglądarce.
const path = require('path'), dir = process.env.GRA || path.join(__dirname, 'gra');
globalThis.window = globalThis; // pliki gry są pisane dla przeglądarki
for (const f of ['data.js', 'venues.js', 'sim.js', 'comp.js']) require(path.join(dir, f));
module.exports = { dir, DATA: globalThis.DATA, SIM: globalThis.SIM, COMP: globalThis.COMP };
