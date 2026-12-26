// Dane gry: skocznie, zawodnicy, reprezentacje, kalendarz.
// Wymiary skoczni: archiwum skisprungschanzen.com i Wikipedia; brakujące wartości są przybliżone.
(function (root) {
  // e: długość rozbiegu, ga: kąt rozbiegu, al: kąt progu, s: wysokość progu, be: kąt zeskoku w punkcie K, v: prędkość na progu (km/h)
  // r1: łuk rozbiegu, l1: od punktu P do K, rL: łuk strefy lądowania, r2: przejście w wybieg, up: wznios wybiegu (stopnie)
  // Certyfikaty FIS: Lahti, Oberstdorf (obie), Bischofshofen, Lake Placid, Kulm, Innsbruck; w pozostałych promienie są przybliżone.
  // back: 'tower' (wieża) | 'slope' (rozbieg na zboczu); scenery steruje światem 3D
  const HILLS = [
    { id: 'lahti', city: 'Lahti', name: 'Salpausselkä', nat: 'FIN', K: 116, HS: 130, e: 90, ga: 38.6, al: 10.5, s: 3.41, be: 34.7, v: 92.5, hn: .562, r1: 95, l1: 16, rL: 305.8, r2: 93, up: 10, col: '#1c5fae', rec: [138, 'Johann Andre F.', 2017], tower: 'lahti', back: 'tower', sc: { mtn: .12, trees: .9, side: [[-34, .78], [-60, .56]], lake: 1, crowd: .7, stadium: 1 }, wind: .9, light: 'dzien' },
    { id: 'zakopane', city: 'Zakopane', name: 'Wielka Krokiew', nat: 'POL', K: 125, HS: 140, e: 97, ga: 35, al: 11, s: 3.12, be: 34.8, v: 93.5, hn: .573, r1: 100, l1: 14, rL: 330, r2: 104, col: '#d8202f', rec: [147, 'Yukiya S.', 2020], tower: 'zakopane', back: 'slope', tw: .3, sc: { mtn: .8, trees: 1.3, side: [], crowd: 1.4, rock: 1 }, wind: .9, light: 'noc' },
    { id: 'planica', city: 'Planica', name: 'Letalnica', nat: 'SLO', K: 200, HS: 240, e: 133.8, ga: 35.1, al: 11.25, s: 2.93, be: 33.2, v: 105, hn: .59, t: 8, r1: 135, l1: 32, rL: 470, r2: 125, col: '#1d4f9c', rec: [254.5, 'Domen P.', 2025], tower: 'planica', back: 'slope', tw: .3, sc: { mtn: 1.25, trees: 1.2, side: [[-95, .62], [-128, .5]], crowd: 1.3, rock: 1, valley: 1 }, wind: .6, light: 'dzien' },
    { id: 'vikersund', city: 'Vikersund', name: 'Vikersundbakken', nat: 'NOR', K: 200, HS: 240, e: 129.8, ga: 36, al: 10.5, s: 2.64, be: 34.3, v: 104.5, hn: .597, t: 8, r1: 125, l1: 30, rL: 440, r2: 120, up: 5, col: '#b3202c', rec: [253.5, 'Stefan K.', 2017], tower: 'vikersund', back: 'slope', tw: .35, sc: { mtn: .28, trees: 1.4, side: [[-70, .5]], lake: 1, crowd: .8 }, wind: .8, light: 'zmierzch' },
    { id: 'oberstdorf', city: 'Oberstdorf', name: 'Schattenberg', nat: 'GER', K: 120, HS: 137, e: 99, ga: 35, al: 11, s: 3.38, be: 35.5, v: 93.2, hn: .575, t: 6.5, r1: 115, l1: 11.15, rL: 321, r2: 100, col: '#0f7a5a', rec: [143.5, 'Sigurd P.', 2003], tower: 'oberstdorf', back: 'tower', sc: { mtn: 1, trees: 1, side: [[34, .76], [58, .5]], crowd: 1.3, stadium: 1, rock: 1 }, wind: .8, light: 'noc' },
    { id: 'garmisch', city: 'Garmisch-Partenkirchen', name: 'Olympiaschanze', nat: 'GER', K: 125, HS: 142, e: 96, ga: 35, al: 11, s: 3.2, be: 34.7, v: 94.3, hn: .57, r1: 103, l1: 14, rL: 350, r2: 108, col: '#2b6cc4', rec: [144, 'Dawid K.', 2021], tower: 'oberstdorf', back: 'tower', sc: { mtn: 1.1, trees: 1, side: [[36, .6]], crowd: 1.2, stadium: 1, rock: 1 }, wind: .7, light: 'dzien' },
    { id: 'innsbruck', city: 'Innsbruck', name: 'Bergisel', nat: 'AUT', K: 120, HS: 128, e: 90.7, ga: 35, al: 10.75, s: 3.08, be: 34.5, v: 92.9, hn: .579, t: 6.5, r1: 95, l1: 11, rL: 280, r2: 88, up: 7, col: '#c4122f', rec: [138, 'Michael H.', 2015], tower: 'innsbruck', back: 'tower', sc: { mtn: 1.2, trees: .8, side: [], crowd: 1.2, stadium: 1, city: 1, rock: 1 }, wind: 1.2, light: 'dzien' },
    { id: 'bischofshofen', city: 'Bischofshofen', name: 'Paul-Ausserleitner', nat: 'AUT', K: 125, HS: 142, e: 118.5, ga: 27, al: 11, s: 4.5, be: 34.9, v: 92.5, hn: .577, t: 6.5, r1: 118, l1: 15, rL: 335, r2: 115, col: '#d99a00', rec: [145, 'Dawid K.', 2019], tower: 'generic', back: 'slope', sc: { mtn: 1, trees: 1.2, side: [], crowd: 1.2, rock: 1 }, wind: .5, light: 'noc' },
    { id: 'wisla', city: 'Wisła', name: 'Malinka', nat: 'POL', K: 120, HS: 134, e: 94.35, ga: 35, al: 11, s: 3.03, be: 33.5, v: 92.5, hn: .56, r1: 92, l1: 12, rL: 300, r2: 92, col: '#c81e3a', rec: [144.5, 'Andreas W.', 2024], tower: 'generic', back: 'slope', sc: { mtn: .45, trees: 1.4, side: [], crowd: 1.2 }, wind: .7, light: 'noc' },
    { id: 'lillehammer', city: 'Lillehammer', name: 'Lysgårdsbakken', nat: 'NOR', K: 123, HS: 140, e: 101.2, ga: 34, al: 11.1, s: 3.35, be: 34.5, v: 91.8, hn: .565, r1: 105, l1: 14, rL: 345, r2: 110, up: 2, col: '#1b6e8c', rec: [146, 'Simon A.', 2009], tower: 'generic', back: 'slope', sc: { mtn: .35, trees: 1.1, side: [[-42, .72]], crowd: .8, lake: 1, stadium: 1 }, wind: .8, light: 'zmierzch' },
    { id: 'ruka', city: 'Ruka', name: 'Rukatunturi', nat: 'FIN', K: 120, HS: 142, e: 97, ga: 35, al: 11.3, s: 3.2, be: 36.9, v: 92, hn: .58, r1: 93, l1: 11, rL: 310, r2: 96, col: '#5b2a86', rec: [150.5, 'Halvor Egner G.', 2022], tower: 'lahti', back: 'slope', tw: .5, sc: { mtn: .22, trees: .7, side: [], crowd: .5, lake: 1 }, wind: 1.7, light: 'noc' },
    { id: 'neustadt', city: 'Titisee-Neustadt', name: 'Hochfirstschanze', nat: 'GER', K: 125, HS: 142, e: 98.1, ga: 35, al: 11, s: 3.13, be: 35, v: 93.2, hn: .575, r1: 100, l1: 15, rL: 340, r2: 112, col: '#2f7d32', rec: [148, 'Domen P.', 2016], tower: 'generic', back: 'slope', sc: { mtn: .4, trees: 1.5, side: [], crowd: .9 }, wind: .8, light: 'zmierzch' },
    { id: 'engelberg', city: 'Engelberg', name: 'Gross-Titlis', nat: 'SUI', K: 125, HS: 140, e: 99, ga: 36, al: 11, s: 3.15, be: 34.8, v: 94, hn: .575, r1: 98, l1: 14, rL: 325, r2: 98, up: 3, col: '#d1202a', rec: [144, 'Domen P.', 2016], tower: 'generic', back: 'slope', sc: { mtn: 1.35, trees: 1.1, side: [], crowd: .9, rock: 1, valley: 1 }, wind: 1, light: 'dzien' },
    { id: 'sapporo', city: 'Sapporo', name: 'Okurayama', nat: 'JPN', K: 123, HS: 137, e: 94, ga: 35, al: 11, s: 3.3, be: 34, v: 93.5, hn: .565, r1: 96, l1: 13, rL: 330, r2: 102, col: '#e0591c', rec: [148.5, 'Kamil S.', 2019], tower: 'generic', back: 'slope', sc: { mtn: .4, trees: 1.1, side: [], crowd: .7, city: 1 }, wind: 1.4, light: 'dzien' },
    { id: 'willingen', city: 'Willingen', name: 'Mühlenkopfschanze', nat: 'GER', K: 130, HS: 147, e: 100, ga: 35, al: 11, s: 3.25, be: 35, v: 94, hn: .575, r1: 106, l1: 16, rL: 365, r2: 118, col: '#0d6b8f', rec: [155.5, 'Johann Andre F.', 2024], tower: 'zakopane', back: 'slope', tw: .5, sc: { mtn: .35, trees: 1.4, side: [], crowd: 1.3 }, wind: 1.3, light: 'zmierzch' },
    { id: 'lakeplacid', city: 'Lake Placid', name: 'MacKenzie', nat: 'USA', K: 115, HS: 128, e: 98, ga: 35.1, al: 11, s: 3.08, be: 34.1, v: 90.5, hn: .588, t: 6.9, r1: 90, l1: 15, rL: 300, r2: 98, up: 3, col: '#23408e', rec: [136, 'Ryoyu K.', 2023], tower: 'lahti', back: 'tower', sc: { mtn: .4, trees: 1.2, side: [[-36, .78]], crowd: .6 }, wind: 1, light: 'dzien' },
    { id: 'oslo', city: 'Oslo', name: 'Holmenkollen', nat: 'NOR', K: 120, HS: 134, e: 92, ga: 36, al: 11, s: 3, be: 33.2, v: 92, hn: .555, r1: 92, l1: 12, rL: 300, r2: 94, up: 4, col: '#5c6670', rec: [144, 'Robert J.', 2019], tower: 'oslo', back: 'tower', sc: { mtn: .2, trees: 1, side: [], crowd: 1, lake: 1, stadium: 1, city: 1 }, wind: 1.3, light: 'dzien' },
    { id: 'falun', city: 'Falun', name: 'Lugnet', nat: 'SWE', K: 115, HS: 132, e: 95, ga: 35, al: 10.5, s: 3.1, be: 34, v: 91.5, hn: .56, r1: 94, l1: 13, rL: 310, r2: 96, col: '#1660a8', rec: null, tower: 'lahti', back: 'tower', sc: { mtn: .15, trees: 1.1, side: [[-33, .78]], crowd: .9, lake: 1, stadium: 1 }, wind: 1.1, light: 'zmierzch' },
    { id: 'klingenthal', city: 'Klingenthal', name: 'Vogtland Arena', nat: 'GER', K: 125, HS: 140, e: 95, ga: 35, al: 11, s: 3.1, be: 35, v: 93, hn: .57, r1: 104, l1: 14, rL: 335, r2: 105, col: '#e07b00', rec: [146.5, 'Michael U.', 2011], tower: 'oslo', back: 'tower', sc: { mtn: .35, trees: 1.4, side: [], crowd: .8 }, wind: 1.1, light: 'dzien' },
    { id: 'kulm', city: 'Bad Mitterndorf', name: 'Kulm', nat: 'AUT', K: 200, HS: 235, e: 117.4, ga: 35.3, al: 11.3, s: 3.5, be: 33.5, v: 104, hn: .602, t: 8, r1: 122, l1: 33.8, rL: 490, r2: 135, col: '#c8102e', rec: [245.5, 'Domen P.', 2026], tower: 'generic', back: 'slope', sc: { mtn: 1.1, trees: 1.2, side: [], crowd: 1.1, rock: 1 }, wind: .9, light: 'dzien' },
    { id: 'oberstdorff', city: 'Oberstdorf', name: 'Heini Klopfer (loty)', nat: 'GER', K: 200, HS: 235, e: 118, ga: 38.7, al: 11.2, s: 3.4, be: 33.9, v: 104.5, hn: .605, t: 8, r1: 130, l1: 28.8, rL: 500, r2: 128, up: 8, col: '#0f7a5a', rec: [242.5, 'Domen P.', 2022], tower: 'oberstdorf', back: 'tower', sc: { mtn: 1.15, trees: 1.3, side: [], crowd: 1, rock: 1, valley: 1 }, wind: .8, light: 'zmierzch' }
  ];

  // Barwy flag: ['h'|'v', kolory...] albo nazwa wzoru
  const NATIONS = {
    AUT: ['Austria', 'h', '#d8202f', '#fff', '#d8202f'], NOR: ['Norwegia', 'x', '#ba0c2f', '#fff', '#00205b'], JPN: ['Japonia', 'o', '#fff', '#bc002d'],
    SLO: ['Słowenia', 'h', '#fff', '#005da4', '#ed1c24'], SUI: ['Szwajcaria', '+', '#da291c', '#fff'], POL: ['Polska', 'h', '#fff', '#dc143c'],
    GER: ['Niemcy', 'h', '#1a1a1a', '#dd0000', '#ffce00'], EST: ['Estonia', 'h', '#0072ce', '#111', '#fff'], FIN: ['Finlandia', 'x', '#fff', '#003580', '#003580'],
    FRA: ['Francja', 'v', '#0055a4', '#fff', '#ef4135'], CZE: ['Czechy', 'h', '#fff', '#d7141a'], USA: ['USA', 'h', '#b22234', '#fff', '#b22234', '#fff', '#b22234'],
    BUL: ['Bułgaria', 'h', '#fff', '#00966e', '#d62612'], KAZ: ['Kazachstan', 'o', '#00afca', '#fec50c'], ITA: ['Włochy', 'v', '#009246', '#fff', '#ce2b37'],
    ROU: ['Rumunia', 'v', '#002b7f', '#fcd116', '#ce1126'], UKR: ['Ukraina', 'h', '#0057b7', '#ffd700'], CAN: ['Kanada', 'v', '#d80621', '#fff', '#d80621'],
    SVK: ['Słowacja', 'h', '#fff', '#0b4ea2', '#ee1c25'], SWE: ['Szwecja', 'x', '#006aa7', '#fecc00', '#fecc00']
  };

  // [imię, pierwsza litera nazwiska, kraj, forma 0-100, punkty PŚ 2026/27 po Engelbergu, bonus do lotów]
  const J = [
    ['Stephan', 'E', 'AUT', 96, 666, 1], ['Marius', 'L', 'NOR', 94, 523, 1], ['Maximilian', 'O', 'AUT', 92, 430, 0], ['Ren', 'N', 'JPN', 92, 428, 0],
    ['Raffael', 'Z', 'AUT', 90, 391, 0], ['Ryoyu', 'K', 'JPN', 92, 375, 3], ['Jan', 'H', 'AUT', 91, 374, 0], ['Anze', 'L', 'SLO', 89, 325, 2],
    ['Isak Andreas', 'L', 'NOR', 88, 320, 0], ['Kristoffer Eriksen', 'S', 'NOR', 88, 288, 1], ['Daniel', 'T', 'AUT', 88, 277, 1], ['Clemens', 'A', 'AUT', 87, 268, 0],
    ['Sandro', 'H', 'SUI', 85, 222, 0], ['Kacper', 'T', 'POL', 87, 202, 0], ['Gregor', 'D', 'SUI', 85, 202, 0], ['Halvor Egner', 'G', 'NOR', 84, 195, 0],
    ['Naoki', 'N', 'JPN', 84, 183, 1], ['Domen', 'P', 'SLO', 88, 139, 6], ['Artti', 'A', 'EST', 82, 138, 0], ['Remo', 'I', 'SUI', 82, 132, 0],
    ['Philipp', 'R', 'GER', 82, 130, 0], ['Pius', 'P', 'GER', 79, 97, 0], ['Antti', 'A', 'FIN', 78, 73, 0], ['Valentin', 'F', 'FRA', 77, 64, 0],
    ['Roman', 'K', 'CZE', 77, 60, 0], ['Jason', 'C', 'USA', 77, 57, 0], ['Kevin', 'B', 'USA', 77, 54, 2], ['Andreas', 'W', 'GER', 78, 54, 3],
    ['Johann Andre', 'F', 'NOR', 78, 53, 4], ['Yukiya', 'S', 'JPN', 76, 48, 0], ['Paweł', 'W', 'POL', 76, 48, 0], ['Stefan', 'K', 'AUT', 78, 46, 4],
    ['Tate', 'F', 'USA', 76, 44, 0], ['Timi', 'Z', 'SLO', 77, 42, 5], ['Henry', 'L', 'USA', 75, 41, 0], ['Vladimir', 'Z', 'BUL', 75, 41, 0],
    ['Danil', 'V', 'KAZ', 75, 37, 0], ['Luca', 'R', 'GER', 76, 35, 0], ['Kaimar', 'V', 'EST', 72, 13, 0], ['Ilya', 'M', 'KAZ', 72, 11, 0],
    ['Yuto', 'N', 'JPN', 71, 11, 0], ['Rok', 'O', 'SLO', 71, 10, 1], ['Kasperi', 'V', 'FIN', 71, 10, 0], ['Killian', 'P', 'SUI', 71, 8, 0],
    ['Adrian Thon', 'G', 'NOR', 71, 7, 0], ['Juri', 'K', 'SUI', 70, 4, 0], ['Klemens', 'J', 'POL', 71, 4, 0], ['Niko', 'K', 'FIN', 70, 3, 1],
    ['Karl', 'G', 'GER', 71, 3, 3], ['Aleksander', 'Z', 'POL', 71, 3, 2], ['Maciej', 'K', 'POL', 70, 2, 0], ['Eetu', 'N', 'FIN', 69, 2, 0],
    ['Felix', 'H', 'GER', 71, 0, 0], ['Piotr', 'Ż', 'POL', 69, 0, 4], ['Dawid', 'K', 'POL', 68, 0, 1], ['Jakub', 'W', 'POL', 70, 0, 1],
    ['Kamil', 'W', 'POL', 66, 0, 0], ['Szymon', 'S', 'POL', 66, 0, 0], ['Łukasz', 'Ł', 'POL', 67, 0, 0], ['Tymoteusz', 'A', 'POL', 64, 0, 0],
    ['Adam', 'N', 'POL', 64, 0, 0], ['Konrad', 'T', 'POL', 62, 0, 0], ['Lukas', 'H', 'AUT', 75, 0, 0], ['Markus', 'M', 'AUT', 74, 0, 0],
    ['Jakob', 'S', 'AUT', 74, 0, 0], ['Julijan', 'S', 'AUT', 73, 0, 0], ['Simon', 'S', 'AUT', 72, 0, 0], ['Philipp', 'A', 'AUT', 70, 0, 2],
    ['Marco', 'W', 'AUT', 71, 0, 0], ['Ben', 'B', 'GER', 73, 0, 0], ['Constantin', 'S', 'GER', 68, 0, 1], ['Max', 'U', 'GER', 68, 0, 0],
    ['Lasse', 'D', 'GER', 67, 0, 0], ['Jannik', 'F', 'GER', 64, 0, 0], ['Bendik Jakobsen', 'H', 'NOR', 71, 0, 1], ['Robin', 'P', 'NOR', 70, 0, 1],
    ['Sølve Jokerud', 'S', 'NOR', 70, 0, 0], ['Jørgen Oliver', 'S', 'NOR', 69, 0, 0], ['Sindre Ulven', 'J', 'NOR', 67, 0, 0], ['Ryota', 'Y', 'JPN', 66, 0, 0],
    ['Junshiro', 'K', 'JPN', 68, 0, 2], ['Sakutaro', 'K', 'JPN', 68, 0, 0], ['Tomofumi', 'N', 'JPN', 66, 0, 1], ['Zak', 'M', 'SLO', 66, 0, 0],
    ['Enej', 'F', 'SLO', 65, 0, 0], ['Urban', 'S', 'SLO', 64, 0, 0], ['Rok', 'M', 'SLO', 64, 0, 0], ['Simon', 'A', 'SUI', 68, 0, 2],
    ['Marius', 'S', 'SUI', 67, 0, 0], ['Felix', 'T', 'SUI', 65, 0, 0], ['Yanick', 'W', 'SUI', 65, 0, 0], ['Ari', 'R', 'FRA', 66, 0, 0],
    ['Jules', 'C', 'FRA', 66, 0, 0], ['Lorenzo', 'M', 'FRA', 61, 0, 0], ['Giovanni', 'B', 'ITA', 66, 0, 0], ['Alex', 'I', 'ITA', 65, 0, 0],
    ['Francesco', 'C', 'ITA', 64, 0, 0], ['David', 'R', 'CZE', 64, 0, 0], ['Paavo', 'R', 'FIN', 65, 0, 0], ['Jarkko', 'M', 'FIN', 63, 0, 0],
    ['Henri', 'K', 'FIN', 61, 0, 0], ['Vitaliy', 'K', 'UKR', 65, 0, 0], ['Hektor', 'K', 'SVK', 63, 0, 0], ['Mikhail', 'N', 'KAZ', 64, 0, 0],
    ['Nurshat', 'T', 'KAZ', 61, 0, 0], ['Svyatoslav', 'N', 'KAZ', 59, 0, 0], ['Sergey', 'T', 'KAZ', 61, 0, 0], ['Tarik', 'V', 'CAN', 63, 0, 0],
    ['Daniel Andrei', 'C', 'ROU', 60, 0, 0]
  ];
  const SUITS = { AUT: ['#d8202f', '#f4f4f4'], NOR: ['#14305f', '#d8202f'], JPN: ['#f1f1f1', '#c8102e'], SLO: ['#1c8f4e', '#0c4da2'], SUI: ['#c8102e', '#f5f5f5'], POL: ['#f2f2f2', '#dc143c'], GER: ['#222831', '#ffce00'], EST: ['#0072ce', '#111111'], FIN: ['#2f7fd0', '#ffffff'], FRA: ['#1746a2', '#ef4135'], USA: ['#223a70', '#b22234'], KAZ: ['#00a3bd', '#fec50c'] };
  const HEL = ['#e8412c', '#f6c500', '#111318', '#2a6fdb', '#ffffff', '#8bd21f', '#ff7a1a', '#15a3a3'];
  const SKI = ['#f6c500', '#e8412c', '#2ab3e8', '#8bd21f', '#ff7a1a', '#f2f2f2'];
  // Marki nart są zmyślone. flex: jak bardzo narta pracuje w powietrzu
  const BRANDS = [
    { id: 'falkner', name: 'FALKNER', base: '#ffd21f', ink: '#15171c', flex: 1 }, { id: 'stolnar', name: 'STOLNAR', base: '#17191e', ink: '#ff5a1f', flex: .85 },
    { id: 'aurent', name: 'AURENT', base: '#0f2f6b', ink: '#7fe3ff', flex: 1.1 }, { id: 'jelonek', name: 'JELONEK', base: '#1f8a4c', ink: '#ffffff', flex: 1.2 },
    { id: 'slowik', name: 'SŁOWIK', base: '#e9edf2', ink: '#c8102e', flex: .95 }, { id: 'kwant', name: 'KWANT', base: '#d4213a', ink: '#ffffff', flex: 1.05 } ];
  // Styl: v = rozwarcie nart, gap = rozstaw nóg, edge = krawędziowanie, pitch = zadarcie dziobów (stopnie), arms = ręce od ciała 0..1, hip = biodra -1..1
  const STYLE = { v: 14, gap: 7, edge: 8, pitch: 0, arms: .25, hip: 0 };
  const styleOf = i => { const r = k => ((i * k + 3) % 11) / 10 - .5; return { v: Math.round(14 + r(7) * 6), gap: Math.round(7 + r(5) * 5), edge: Math.round(8 + r(3) * 7), pitch: Math.round(r(9) * 3), arms: +(.25 + r(4) * .3).toFixed(2), hip: +(r(6) * .7).toFixed(2) }; };
  const JUMPERS = J.map((a, i) => {
    const su = SUITS[a[2]] || [NATIONS[a[2]].slice(2).find(c => c !== '#fff') || '#345', '#ffffff'];
    return { id: 'j' + i, first: a[0], ini: a[1], name: a[0] + ' ' + a[1] + '.', nat: a[2], r: a[3], wc: a[4], fly: a[5], land: 60 + (i * 37 % 36), suit: su[0], suit2: su[1], helmet: HEL[i * 5 % 8], skis: SKI[i * 7 % 6], brand: BRANDS[i * 5 % 6].id, st: styleOf(i) };
  });

  // Kalendarz mężczyzn 2026/27 (stan z 21.12.2026). t: ind | team | ko
  const CAL = [
    ['21.11', 'lillehammer'], ['22.11', 'lillehammer'], ['28.11', 'ruka'], ['29.11', 'ruka'], ['05.12', 'wisla'], ['06.12', 'wisla'],
    ['11.12', 'neustadt', 'team'], ['12.12', 'neustadt'], ['13.12', 'neustadt'], ['19.12', 'engelberg'], ['20.12', 'engelberg'],
    ['29.12', 'oberstdorf', 'ko', 't4'], ['01.01', 'garmisch', 'ko', 't4'], ['03.01', 'innsbruck', 'ko', 't4'], ['06.01', 'bischofshofen', 'ko', 't4'],
    ['16.01', 'zakopane', 'team'], ['17.01', 'zakopane'], ['23.01', 'sapporo'], ['24.01', 'sapporo'], ['30.01', 'willingen'], ['31.01', 'willingen'],
    ['06.02', 'lakeplacid'], ['14.02', 'lahti'], ['20.02', 'vikersund'], ['21.02', 'vikersund'], ['13.03', 'oslo'], ['14.03', 'oslo'],
    ['19.03', 'planica'], ['20.03', 'planica', 'team'], ['21.03', 'planica']
  ].map(a => ({ date: a[0], hill: a[1], type: a[2] || 'ind', cup: a[3] || '' }));

  root.DATA = { BRANDS, STYLE, brand: id => BRANDS.find(b => b.id === id) || BRANDS[0], HILLS, NATIONS, JUMPERS, CAL, CAL_REAL_FROM: 11, hill: id => HILLS.find(h => h.id === id) };
})(typeof window !== 'undefined' ? window : globalThis);
