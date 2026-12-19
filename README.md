# TITAN · Solara Bay

Een Nederlandstalige 3D-openwereldgame voor desktop-Chrome. [Speel direct](https://titan-solara-bay.pages.dev/) of lees het [testverslag](https://titan-solara-bay.pages.dev/rapport/). Het spel is statisch en vereist geen account. De wereld, voertuigen en mensen worden bij het spelen in 3D opgebouwd. De illustratie in het hoofdmenu en de kaarten van voertuigen en personages zijn afzonderlijk menu-artwork.

## Spelen

Kies **Spelen** voor het verhaal. Rijd westwaarts over de boulevard en rem in de gouden cirkel bij de pier. Ga via het opdrachtenboek verder met Radio Horizonte, of start een andere activiteit. Kies **Sandbox** voor vrij spelen met een eigen opslag en alle twaalf voertuigen.

| Toets | Functie |
| --- | --- |
| WASD of pijltjes | Rijden, sturen of lopen |
| F, E | In- en uitstappen, gebruiken |
| Shift, spatie | Rennen of nitro, springen of handrem |
| E, Q | Helikopter stijgen en dalen |
| C, V, muis | Camera wisselen, achterom kijken, slepen om rond te kijken |
| M, J, G | Kaart, opdrachten en garage |
| Tab, Esc | Snelmenu en pauze |
| B, spatie | Fotomodus en afdrukken |
| T, L, H | Radio, lichten en claxon |
| K | Sandbox instellen |
| R, X | Herstellen en opdracht stoppen |
| Backquote | Prestatiemeter wisselen |

Opdrachten, uitrusting, tijdstip, statistieken, locaties en instellingen staan in lokale browseropslag. Foto’s staan in IndexedDB. Exporteer voortgang als JSON via Instellingen → Opslag. Foto’s kun je vanuit het album bewaren. Wisselen van apparaat, domein of browserprofiel neemt de opslag niet mee. De broncodeback-up bevat geen persoonlijke spelgegevens.

### Samen rijden

Start op twee apparaten **Sandbox → Esc → Samen rijden**. Maak een uitnodiging, stuur de code privé naar de andere speler, laat die speler de antwoordcode maken en bevestig dat antwoord op het eerste apparaat. Hervat op beide apparaten het spel. Een licht markeert de andere speler. Dit is een directe WebRTC-verbinding zonder centrale dienst, STUN-server of relay. Het werkt het best op hetzelfde lokale netwerk. Isolatie van apparaten op wifi of browserbeleid kan de verbinding verhinderen. Deel codes alleen met iemand die je vertrouwt. Posities, voertuigen en bewegingen worden uitgewisseld. Elke speler heeft een eigen simulatie, zonder gedeelde botsingen, missies of voortgang.

## Lokaal ontwikkelen

De onderstaande stappen zijn voor ontwikkelaars. Spelers hebben alleen de website nodig.

1. Gebruik Node.js 24 en npm in de map met `package-lock.json`.
2. Voer `npm ci` en `npm run build` uit.
3. Start met `npm start` en open `http://localhost:3000/`. De webserver heeft geen backend of API-sleutels nodig.
4. Publiceer alleen de inhoud van `dist/` op HTTPS. De losse twee delen per 4096-pixelatlas zijn nodig voor de materiaalworker. WebGPU vereist HTTPS of localhost.

### Code en data

- `src/main.js` verbindt het laadscherm, opslag, spel, audio, invoer en prestatietest.
- `src/world/` bevat een deterministisch wegennet, terrein, gebouwen, botsingen, objectplaatsing en streaming in tegels van 120 meter. Een worker bereidt geometrie voor, buiten beeld verdwijnen GPU-buffers na een korte wachttijd.
- `src/game/` bevat de simulatie met een vaste tijdstap van 1/60 s, voertuigfysica, verkeer, politie, missies, camera, audio, foto’s en de optionele lokale verbinding.
- `src/assets/` bouwt 3D-modellen in code met meerdere detailniveaus. `public/` bevat de bijbehorende media, stijlen en ingangspagina.
- `src/render/` bevat de WebGPU- en WebGL 2-backends met gedeelde shaderbron, instancing, schaduwkaarten, reflecties, materiaalstreaming en nabewerking.
- `src/ui/` bevat de kaart, HUD, speelhal, instellingen, winkels, garage, logboek en prestatietest.
- `tools/music/` bevat het bronmateriaal en de generator voor de originele muziek. De Ogg-bestanden zijn al opgenomen. Zie de README in die map.
- `tools/materials/` bevat de generator van de twee materiaalatlassen. Voor regeneratie op Linux is een C++17-compiler en libwebp nodig. Gebruik `g++ -O3 -std=c++17 tools/materials/fields.cpp tools/materials/atlas.cpp -l:libwebp.so.7 -o pack` en `./pack public/surfaces 88`. In elke atlas zitten vier materialen. R en G coderen de normaal, B de hoogte en kleurnuance, A de ruwheid. Gecomprimeerde WebP wordt in een worker gedecodeerd. Tekstborden gebruiken waar mogelijk BC1. De materiaalkaarten blijven in het videogeheugen RGBA.
- De hoofdmenu-illustratie is met beeldgeneratie gemaakt voor TITAN. De meegeleverde originele spelinhoud gebruikt geen geripte gamebestanden. Externe bibliotheken en lettertypen staan met versies in het npm-lockbestand. De build kopieert de licenties voor gl-matrix en de Fontsource-lettertypen naar de site. De credits verwijzen ernaar.

### Testen

- `npm test` en `TITAN_DRIVE_STRESS=1 npm test`. De racebestuurder gebruikt gewone stuurinput met uitgeschakeld omgevingsverkeer. Bij de verhaalscripttest worden posities op de doelen geplaatst om voorwaarden, uitbetaling en opslag te controleren.
- Met `CHROME` als pad naar Chrome voor Testing, voer na een build de scripts in `tests/` uit met Node.js. Voorbeelden zijn `node tests/shaders.mjs`, `node tests/streets.mjs High spawn night forest`, `GPU=1 node tests/streets.mjs Extreme night`, `node tests/benchmark.mjs Potato Low`, `node tests/effects.mjs Medium`, `node tests/audio.mjs --stress`, `node tests/map.mjs`, `node tests/menu.mjs`, `node tests/arcade.mjs` en `node tests/convoy.mjs`.
- `node scripts/build.mjs --dev` maakt een instrumentatiebuild voor `node tests/interface.mjs`. Maak voor publicatie opnieuw een gewone build.
- `tests/public.mjs` controleert de openbare productieversie met toetsenbordbediening en een leeg browserprofiel. `tests/download.mjs` controleert de broncode via Chrome. De omgevingsvariabele WEBSITE overschrijft de standaard-URL. De scripts tests/report.mjs en tests/sandbox.mjs testen de vergelijking en de materiaalstream op de openbare server.
- De distributie bevat naast de game een afzonderlijk historisch testverslag en broncodepagina. De oorspronkelijke testresultaten en voorbeelden staan op de openbare verslagpagina. Het sjabloon in docs/report.html wordt vanuit de verzamelde logs en screenshots van de ontwikkelsessie ingevuld met scripts/report.py. Een gewone lokale build maakt de game. Voor een ontwikkelarchief in een Git-kopie maakt `python3 scripts/archive.py` een gesplitste ZIP van de actuele commit in `dist/downloads/`. `python3 scripts/verify.py https://titan-solara-bay.pages.dev/downloads/ --extract` controleert de ZIP en pakt deze uit onder `.cache/`. Hiervoor zijn Python 3 en curl nodig.
- Voor eigen metingen werkt de prestatietest in Instellingen → Prestaties. Vergelijk bij dezelfde viewport en resolutieschaal. De 3D-resolutie heeft een plafond van 1920 × 1080, met behoud van beeldverhouding. Het spel kan bij hoge belasting lager renderen. Het menu gebruikt de schermresolutie.

### Reikwijdte

De stijl is gestileerd. De verlichtingsbenadering combineert hemel- en bodemlicht met dynamische schaduwen. Het water gebruikt een gespiegeld camerabeeld, natte straten gebruiken vanaf Ultra aanvullende schermruimtereflecties. Effecten buiten beeld, reflecties op glas en indirect licht zijn benaderingen. Hoogtereliëf gebruikt parallax en normal mapping. Geen path tracing, temporale reconstructie, volledige materiaalsimulatie of fotorealistische stad. Dertien gebouwen hebben een speelbaar interieur. De nieuwe wereld wordt lokaal berekend bij het starten. De eerste laadtijd en prestaties hangen sterk van GPU en stuurprogramma af.
