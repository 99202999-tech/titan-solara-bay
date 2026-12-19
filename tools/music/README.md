# TITAN · Muziek van Solara Bay

Alle melodieën, partijen, drumklanken en synthesizerklanken in deze map zijn voor TITAN gemaakt. De artiesten en zenders zijn fictief. De vijf nummers bevatten samen 24.301 geprogrammeerde noten en percussieaanslagen. De synthesizer gebruikt oscillatoren, ruis en filters. Hij heeft geen samplebibliotheek, model of netwerkverbinding nodig.

## Afspelen

Spelers krijgen de muziek als stereo Ogg Vorbis op 44,1 kHz. De vijf lussen beslaan 10 minuten en 6 seconden en nemen samen 9.204.731 bytes in. Negen losse signalen voor het spel en de menu’s voegen 153.961 bytes toe. De statistieken gelden voor de meegeleverde render.

| Bestand | Zender | Artiest | Nummer | BPM | Maten | Speelduur |
| --- | --- | --- | --- | ---: | ---: | ---: |
| golden.ogg | Solara FM | Mira Vale | Golden Hour | 108 | 56 | 2m04,44 |
| redline.ogg | Overdrive | Axon Six | Redline Ritual | 144 | 72 | 2m00,00 |
| night.ogg | Nocturne | Lio Maris | Night Courier | 90 | 48 | 2m08,00 |
| tropic.ogg | Maré | Luma Norte | Tropic Tide | 116 | 56 | 1m55,86 |
| afterglow.ogg | Circuit 98 | South Coil | Afterglow | 98 | 48 | 1m57,55 |

De microtiming en alle effecten lopen door over de lusgrens. Voor nauwkeurig herhalen met Web Audio kan een ontwikkelaar één nummer per keer decoderen en de volledige buffer laten herhalen. Een stereobuffer van 128 seconden op 44,1 kHz gebruikt ongeveer 43 MiB. Bij afspelen via een HTML-audio-element bepaalt de browser hoe hij de overgang naar het begin plant. Het bronbestand zelf bevat geen toegevoegde pauze.

## Opnieuw maken

Alleen voor het opnieuw genereren zijn Python 3, NumPy, SciPy, FFmpeg en FFprobe nodig. De referentieversie gebruikt Python 3.12.14 en FFmpeg 7.1.5 met libvorbis. Voer de volgende opdrachten uit vanuit de map met dit bestand. De voorbeeldpaden houden nieuwe renders apart van de meegeleverde audiobestanden.

```sh
python3 -m pip install -r requirements.txt
python3 render.py --output ./build/music --reports ./build/report
python3 check.py --output ./build/music --reports ./build/report
python3 cues.py --output ./build/cues --reports ./build/report
```

Met `python3 render.py golden --output ./build/music` is één nummer opnieuw te maken. De volledige render schrijft ook `tracks.json`. Herhaal de controles na elke aanpassing aan het arrangement of de mix. Bij afwijkende versies van de rekenbibliotheken en encoder kunnen enkele samples of bestandsbytes verschillen.

## Partituren en geluid

De vijf gelijknamige Python-modules bevatten de partijen per nummer. Eén maat telt zestien stapjes. In een melodie geeft een tuple het startmoment, de toonhoogte, de lengte, het relatieve volume en eventueel de aanloopafstand in halve tonen. Een negatief getal in de laatste positie betekent dat de toon van onderaf komt. Een akkoord begint met de bastoon. Het optionele veld na een verticale streep vervangt de standaardkwint in de baspartij.

- `synth.py` maakt de klanken. Voorbeelden zijn de opgetelde snaarmodi van de gitaren, de FM-toetsen, de gefilterde rietklank, de gestemde steelpan en de vormantfilters van de electrofunklead.
- `arrange.py` bevat arpeggio’s, korte akkoordaanslagen en drumfills.
- `studio.py` verzorgt stereoplaatsing, een ritmische volumeverlaging bij de kickdrum, chorus, galm, pingpongdelay, compressie en piekbegrenzing. De tijdseffecten verwerken de hele lus inclusief de overgang van de laatste naar de eerste maat.
- `cues.py` gebruikt dezelfde klanken voor eenmalige signalen. Bij het voltooien van een opdracht keren de eerste vijf noten van Golden Hour terug.
- `check.py` decodeert de uiteindelijke bestanden en vergelijkt de lengte in samples met het tempo en het aantal maten. De test controleert metadata, pieken, luidheid, stille gaten, stereobalans en de sprong tussen het laatste en eerste sample. De controle van de overgang vergelijkt die sprong met de hoogste normale veranderingen in de omringende 70 ms aan weerszijden.

## Metingen van de gecodeerde tracks

FFmpeg mat geïntegreerde luidheid, luidheidsbereik en werkelijke piek met het filter `ebur128=peak=true`. Iedere lus decodeerde met exact het verwachte aantal stereoframes. Deze test meet de bestanden. De integratie in de browser kan een ander afspeelvolume kiezen.

| Nummer | Frames | LUFS | Bereik in LU | Piek in dBTP |
| --- | ---: | ---: | ---: | ---: |
| Golden Hour | 5.488.000 | −15,4 | 2,6 | −1,6 |
| Redline Ritual | 5.292.000 | −15,4 | 3,6 | −1,7 |
| Night Courier | 5.644.800 | −15,4 | 4,0 | −1,9 |
| Tropic Tide | 5.109.517 | −15,4 | 3,3 | −1,8 |
| Afterglow | 5.184.000 | −15,4 | 2,8 | −1,9 |
