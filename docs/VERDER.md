# TITAN · Overdracht van 20 december 2026

[Speel de gepubliceerde versie](https://titan-solara-bay.pages.dev/) · [Open de 3D-collectie](https://titan-solara-bay.pages.dev/atelier/) · [Bekijk de beelden](atelier/README.md)

## Hervatten

De hoofdbranch `main` bevat de laatste ontwikkelversie. Het spel op Cloudflare Pages hoort bij [de eerdere bronversie](https://github.com/99202999-tech/titan-solara-bay/tree/644b7dd629d98f0e95c892c1f9d5cc2e603d003b). Het oorspronkelijke herstelnummer van die release is `b9e773920e0b`. De kopie op GitHub heeft andere commitnummers doordat de persoonlijke auteursgegevens zijn weggelaten. De bronbestanden per herstelpunt bleven gelijk.

Een speler heeft alleen Chrome nodig. Voor ontwikkeling kun je de laatste bestanden als volgt ophalen en bouwen met een recente Node.js-versie en Python 3.

```sh
git clone https://github.com/99202999-tech/titan-solara-bay.git
cd titan-solara-bay
npm ci
npm run build
python3 scripts/report.py
python3 scripts/archive.py
npm start
```

Open daarna [localhost op poort 3000](http://localhost:3000/). De laatste twee Python-opdrachten bouwen de aparte pagina’s voor het meetrapport en de broncode. Met `node scripts/build.mjs --dev` maak je een lokale testversie. Gebruik vóór publicatie weer `npm run build`. Er staat geen automatische publicatie aan.

## Waar alles staat

| Onderdeel | Map |
| --- | --- |
| Wereld, voertuigen, verhaal, missies, film en ondertiteling | `src/` |
| Spelmodellen, materialen, geluiden en bestaande Unity-webbuild | `public/` |
| Blender 5.3.1, voertuigen en natuur | `tools/blender/`, `tools/comet/` |
| Personages en kleding | `tools/characters/`, `tools/wardrobe/` |
| Aanvullende modellen en prototypes | [tools/workshop](../tools/workshop/README.md) |
| Eerdere bewerkbare Blender-varianten | `tools/workshop/versions/` |
| Unity 6000.7.1f1, FARO-bandrecorder | `tools/workshop/FARO/` met Assets, Packages en ProjectSettings |
| Bouwprocedure en bronbestanden van de Unity-module | [tools/studio](../tools/studio/README.md) |
| Tests, opnamen en meetgegevens | `tests/`, `docs/lab/` en `docs/atelier/` |

Gebruik voor Unity dezelfde Editor-versie met Web Build Support. Voor een gewone Chrome-build is de opgenomen webspeler voldoende. De open wereld zelf draait met WebGPU of WebGL 2. Het interactieve FARO-deel gebruikt Unity. Opnieuw bouwen van FARO begint bij `tools/studio/`. De aparte projectmap is het bewaarde werkexemplaar.

## Wat de volgende test nodig heeft

1. Controleer de nieuwe belichting van ogen en hals en de wisseling tussen gesprekken en vrij rondlopen op High in Chrome. Bekijk Mira en Alex in de studio en Rafa bij de pier. Test ook Low en WebGL 2 met de lichtere modellen.
2. Bekijk de vernieuwde bomen, de bediening en de hulp bij de eerste opdracht. Het hoofdmenu en de speelhulp zijn lokaal gecontroleerd. De nieuwe ontwikkelversie is nog niet als geheel opnieuw gepubliceerd.
3. De zeven extra gezichten, tien kledingvarianten, drie sedans, de zandbanken en de strandinrichting staan als apart werk in `tools/workshop`. Bekijk de aanwijzingen per map en voeg ze per onderdeel samen. De reddingspost is onvoltooid. De export van Alba loopt een versie achter op haar Blender-bestand.
4. Houd de game Engelstalig en de ondertiteling schakelbaar tussen Engels, Nederlands en uit. Alleen de afgewerkte gastzin bij de pier hoort in het project. De onbewerkte opnamen ontbreken bewust.

## Testbewijs

- [Openbare WebGL 2-test](lab/data/online-gl.json) en [openbare WebGPU-test](lab/data/online-gpu.json) laten zien dat de auto reed, de garage bereikbaar was en de motorupgrade na herladen bleef bestaan.
- [Uitstappen en instappen](lab/data/boarding.json) en [gesprek met Rafa](lab/data/film-Potato.json) zijn getest in Chrome. De 37 aanvullende beelden zijn ingedeeld per meetmoment.
- De cloudmetingen gebruiken SwiftShader. Metingen van een Chromebook of RTX 4070 ontbreken. Test de twee apparaten apart op 1080p. Het doel van 30 tot 60 FPS op de Chromebook en 60 tot 144 FPS op de laptop is nog onbevestigd.
- Voor lokale controles zijn `npm test`, `node tests/guide.mjs` en `node tests/menu.mjs` beschikbaar. Zet voor de browsertests `CHROME` op het pad naar een geïnstalleerde Chrome-versie. `node tests/public.mjs` draait tegen de openbare versie. Voor de WebGPU-test gebruik je `GPU=1 node tests/public.mjs`.

De projectkopie bevat geen inloggegevens, apparaatlicenties of persoonlijke spelstanden. Spelvoortgang zit in het lokale Chrome-profiel. Via **Settings → Saves → Export** kun je deze naar het andere apparaat meenemen. Foto’s en instellingen blijven in het eerste profiel.

