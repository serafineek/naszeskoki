# Nasze Skoki

Gra o skokach narciarskich w przeglądarce, z trybem online. Fanowska, niezwiązana z FIS ani z zawodnikami.

- 21 skoczni, własni skoczkowie, konkursy, turnieje, Puchar Świata i trening z własną pogodą
- Online: pokoje z kodem do 16 osób, losowa skocznia, wszyscy skaczą naraz przy tym samym wietrze

## Uruchomienie

**Windows, gra ze znajomymi:** pobierz repozytorium (Code, Download ZIP), wypakuj i kliknij `start.bat`. W oknie pojawi się link dla znajomych. Działa, dopóki okno jest otwarte.

**Dowolny system z Node.js 18 lub nowszym:**

```
node server.js
```

Gra jest pod adresem http://localhost:3000. Inny port ustawia zmienna `PORT`.

**Stały adres (Render):** na render.com wybierz New, Blueprint i wskaż to repozytorium. Ustawienia są w `render.yaml`.

**Rekordy online na stałe:** załóż darmową bazę na [neon.com](https://neon.com), skopiuj adres połączenia i wklej go na Renderze w Environment jako `DATABASE_URL`. Tabela w bazie zakłada się sama. Bez tej zmiennej rekordy są w pliku `zapis/rekordy.json`, a na darmowym Renderze taki plik znika po restarcie. Adres bazy to hasło, nie wrzucaj go do repozytorium.

**Docker:**

```
docker build -t skoki . && docker run -p 3000:3000 skoki
```

Więcej, także o Azure, jest w `CZYTAJ.txt`.

## Co gdzie jest

| Plik | Do czego służy |
| --- | --- |
| `gra/` | cała gra: fizyka (`sim.js`), skocznie (`data.js`, `venues.js`), zawody (`comp.js`), grafika 3D, dźwięk, ekrany |
| `gra/online.js` | ekrany gry online |
| `server.js` | wydaje pliki gry i obsługuje połączenia |
| `room.js` | pokój: losowanie skoczni, serie, liczenie wyników |
| `records.js`, `look.js` | rekordy online i sprawdzanie danych od gracza |
| `gra/rekordy.js` | ekrany rekordów |
| `start.js`, `start.bat` | uruchomienie na własnym komputerze razem z linkiem dla znajomych |

Serwer sam odtwarza każdy skok z ruchów gracza, więc wynik zawsze liczy on, a nie przeglądarka.

Biblioteki: [three.js](https://threejs.org), [ws](https://github.com/websockets/ws) i [pg](https://github.com/brianc/node-postgres), wszystkie na licencji MIT. `ws` i `pg` leżą w `node_modules`, żeby `start.bat` działał bez instalowania czegokolwiek.
