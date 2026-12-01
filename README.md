# Stick Clash 3D

Bijatyka na okrągłej arenie 3D. Do 4 wojowników w dowolnych drużynach: 1 na 1, 2 na 2, 2 na 1, każdy na każdego (3 lub 4 osoby).
Wolne miejsca zajmują boty (łatwy / średni / trudny). Można też tylko oglądać walkę botów jako obserwator.

## Granie

| Co | Jak |
|---|---|
| Offline z botami | dwuklik `graj-offline.bat` (albo otwórz `dist/index.html`) — internet niepotrzebny |
| Online na swoim komputerze / w sieci domowej | `serwer-online.bat`, inni wchodzą na `http://TWOJE-IP:8080` |
| Online w internecie | wrzuć projekt na hosting (niżej) i wyślij znajomym link z przycisku „Kopiuj link zaproszenia” |

Sterowanie: WASD ruch, SPACJA skok, SHIFT unik, LPM combo, PPM/C ciężki cios (w powietrzu: uderzenie w ziemię),
E/Q/R/X techniki, F domena, G simple domain, H dwa razy = leczenie (RCT), TAB następny cel, Z namierzanie, ESC pauza.
Na telefonie są przyciski dotykowe i joystick.

## Postacie (12)

| Postać | E | Q | R | X | Domena (F) |
|---|---|---|---|---|---|
| Sukuna | Dismantle | Fuga | Cleave | Sieć cięć | Malevolent Shrine |
| Gojo | Blue | Red | Hollow Purple | Teleport | Unlimited Void |
| Yuta | Kopia | Rika | Promień miłości | Przeklęta mowa | Mutual Love |
| Hakari | Drzwi | Kule | Cursed Strike | Grad ciosów | Idle Death Gamble |
| **Itadori** | Divergent Fist (drugie uderzenie z opóźnieniem) | Manji Kick | Skupienie (następny ciężki = Black Flash) | Dismantle | Domena Itadoriego (ciosy w duszę) |
| **Megumi** | Pies cienia | Nue | Max Elephant (spada z góry) | Nurkowanie w cień + podcięcie | Chimera Shadow Garden |
| **Jogo** | Żarzące owady | Wulkan pod wrogiem | Maximum: Meteor | Ognisty wybuch wokół | Coffin of the Iron Mountain |
| **Mahito** | Dotyk duszy (spowalnia + rani) | Przemienieni ludzie | Ostrze z ręki | Izomer | Self-Embodiment of Perfection |
| **Todo** | Boogie Woogie (zamiana miejsc) | Rzut kamieniem | Suplex | Klaśnięcie (odbija pociski) | Boogie Woogie: Wielki Koncert |
| **Nanami** | Proporcja 7:3 (znak → krytyk) | Zawalenie | Nadgodziny (od 20 s rundy) | Kontra (paruje ciosy wręcz) | Nadgodziny: Zawalenie |
| **Choso** | Przebijająca Krew (kosztuje HP) | Ostrza Krwi | Supernowa | Czerwona Łuska | Krwawa Rzeka |
| **Higuruma** | Młotek | Rzut młotkiem | Judgeman | Sprzeciw! / Miecz Kata | Deadly Sentencing (wyrok: konfiskata / miecz / niewinny) |

Pełny opis każdej techniki i mechaniki jest w grze: **📖 Księga technik** (menu główne, pokój, prawy klik na postać; otwiera się sama przy pierwszym uruchomieniu). Liczby w księdze są brane wprost z `src/sim.js`.

Itadori łatwiej robi Black Flash i zadaje Mahito więcej obrażeń (uderza w duszę); Mahito sam się regeneruje, gdy nikt go nie bije.

## Domeny wielu graczy

- Gdy ktoś rzuca domenę, **każdy** może dołączyć (F) — nie tylko jeden przeciwnik.
- **Ta sama drużyna rzuca razem → POŁĄCZONA DOMENA**: obie domeny działają naraz (arena dzieli się na części), trochę krócej.
- **3 lub 4 drużyny naraz → WIELKIE STARCIE DOMEN**: dłuższe starcie, przestrzeń jest niestabilna i co sekundę rani wszystkich w starciu.
  Kto pokona 2+ domeny, dostaje „DOMINACJĘ” (dłuższa domena).
- **Drużyna kontra drużyna**: wynik strony = suma siły domen i obrażeń jej graczy, więc dwie osoby razem mają przewagę.
- Do trwającego starcia można jeszcze wskoczyć (wydłuża je), a do aktywnej domeny sojusznika można dołożyć swoją.
- Remis w starciu = wszyscy uczestnicy mają wypalenie. Przegrani też.

## Publikacja (hosting)

Serwer nie ma żadnych zależności — wystarczy Node 18+.

**Render.com (darmowy plan):**
1. Wrzuć folder do repozytorium na GitHubie.
2. Na render.com: *New → Blueprint* → wybierz repozytorium (plik `render.yaml` ustawia wszystko sam).
   Albo *New → Web Service*: Build `npm run build`, Start `npm start`.
3. Gotowe: gra działa pod adresem `https://<nazwa>.onrender.com`, pokoje online od razu.

**Netlify (albo inny hosting tylko-stron: GitHub Pages, Vercel static):** te serwisy NIE uruchamiają serwera gry,
więc na samym Netlify działa tylko tryb offline. Żeby online działało ze strony na Netlify:
1. Postaw serwer na Render.com jak wyżej (to ten sam projekt) i sprawdź, że `https://<nazwa>.onrender.com/health` pokazuje `ok`.
2. Na Netlify: *Site configuration → Environment variables* → dodaj `SC_SERVER` = `https://<nazwa>.onrender.com`.
3. *Deploys → Trigger deploy*. Strona z Netlify będzie łączyć się z serwerem na Render.
(Najprościej jednak grać od razu pod adresem z Render — tam jest i strona, i serwer.)

**Docker / VPS:** `docker build -t stick-clash . && docker run -p 8080:8080 stick-clash`
(albo bez Dockera: `npm run build && npm start`, port w zmiennej `PORT`).

Uwaga: darmowy Render usypia serwer po ~15 min bez ruchu — pierwsze wejście trwa wtedy kilkadziesiąt sekund.

## Struktura

| Plik | Rola |
|---|---|
| `src/sim.js` | zasady gry, ruchy, przemiana, RCT, boty — cała liczbowa konfiguracja w obiekcie `T` |
| `src/room.js` | pokój: 4 sloty, drużyny, boty, obserwatorzy (ten sam kod offline i na serwerze) |
| `src/render.js` | grafika 3D (Three.js), kamera, efekty |
| `src/client.js` | menu, lobby, HUD, sterowanie, dźwięk, sieć |
| `src/index.html` | wygląd stron (HTML + CSS) |
| `server/server.js` | serwer online (HTTP + WebSocket, gra liczona na serwerze) |
| `tools/build.mjs` | skleja wszystko w jeden plik `dist/index.html` |
| `tools/balance.mjs` | balans: `node tools/balance.mjs 40 normal 1v1` (tryby: 1v1, 2v2, 2v1, ffa3, ffa4) |
| `tools/online-test.mjs` | test serwera: 2 graczy + boty + obserwator |
| `tools/new-classes-test.mjs` | testy zasad Todo, Nanami, Choso, Higurumy |
| `tools/balance-new.mjs` | szybki balans wybranych postaci na tle wszystkich |
| `tools/browser-test-book.mjs` | zrzuty księgi i walki nowych postaci (Edge headless) |
| `tools/domain-test.mjs` | testy domen: starcie 4 domen, połączona domena, 2 na 1, dołączanie do starcia |
| `tools/browser-test-domains.mjs` | zrzuty ekranu nowych postaci i domen w przeglądarce |
| `tools/browser-test.mjs` | test w przeglądarce (Edge headless) ze zrzutami ekranu |
| `tools/balance-god.mjs` | balans ukrytych bogów: `node tools/balance-god.mjs both hard hard 3 100` (bóg vs 2–3 boty) |
| `tools/god-vs-god.mjs`, `tools/god-diag.mjs` | pojedynek Boga Chaosu z Bogiem Równowagi; źródła obrażeń boga |
| `tools/secret-test.mjs`, `tools/browser-test-gods.mjs` | blokady kodów bogów i test bogów w przeglądarce (kody podaje się w zmiennych `SC_CODE_CHAOS`, `SC_CODE_BALANCE`) |

Po każdej zmianie w `src/` uruchom `node tools/build.mjs`.

Three.js: licencja MIT (`vendor/THREE-LICENSE`). Postacie są inspirowane anime — przed publikacją komercyjną warto zmienić nazwy postaci i technik na własne.
