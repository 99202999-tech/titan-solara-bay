# TITAN · Voertuigen

De modelbouwers in `src/assets/vehicles.js` genereren twaalf originele voertuigen. De carrosserie, wielen, cockpit en uitrusting gebruiken dezelfde lokale ruimte in meters. Y wijst omhoog, X naar rechts en de neus wijst langs −Z. Het nulpunt ligt op de grond of, bij de Nerea, op de waterlijn. De breedte omvat de carrosserie. Spiegels en rotorbladen kunnen daarbuiten steken.

## Detail en beweging

`vehicle(mesh, key, niveau)` bouwt een model in een bestaande `Mesh`. Niveau 0 bevat de carrosserie en alle vaste onderdelen. De aparte wielen en rotorbladen kunnen dan bewegen. Op niveau 1 en 2 zitten wielen en rotorbladen vast in hetzelfde model. Deze vereenvoudigde modellen blijven onder respectievelijk 700 en 150 driehoeken.

| Onderdeel | Plaatsing | Rotatie |
| --- | --- | --- |
| `wheel(mesh, key, i)` | Eerste drie waarden van `VEHICLES[key].wheels[i]` | X voor rollen, Y voor sturen |
| `rotor(mesh)` | `.rotor` | Y |
| `rotor(mesh, true)` | `.tail` | X |
| `steering(mesh, key)` | `.steering` | Z bij een stuurwiel, Y bij een motorfiets |
| `speedNeedle(mesh)` | `.gauge` of, indien aanwezig, `.tach` | Z, van +2,28 tot −2,28 radialen |

Elk wiel heeft de vorm `[x, y, z, straal, breedte, stuurbaar]`. Vermenigvuldig de stuurrotatie met de rolrotatie zodat de as tijdens het sturen meedraait. Materialen 1 en 12 krijgen hun kleur van de primaire en secundaire lakkleur. Gebruik `accessory(mesh, key, 'street')` of `accessory(mesh, key, 'rally')` voor de twee cosmetische pakketten.

## Camera

Gebruik in de bestuurdersweergave `cockpit(mesh, key)` en de bewegende bedieningselementen. Laat de buitenkant en de reflecterende ramen buiten beeld. Zet de camera op `.driver`. Een verticale beeldhoek van 65° is een goed uitgangspunt. Kijk bij auto's, vrachtwagens, de motor en de helikopter circa 4° omlaag. Kijk voor de hoge boeg van de boot horizontaal of maximaal 2° omlaag. De spiegels hebben reflecterend glas zonder aparte camerafeed.

De Cierzo heeft een heupcentrum op `[0, 0.87, 0.22]`. De voeten rusten bij `[±0.25, 0.35, 0.27]` en de handen bij `[±0.325, 1.015, −0.36]`.

## Garagebeelden opnieuw maken

De speler ontvangt twaalf kant-en-klare WebP-afbeeldingen met transparante achtergrond van 520 × 274 pixels. Alleen voor nieuwe renders zijn Node.js 22 of nieuwer en Blender 4.3 met Cycles nodig. Zet Blender in het zoekpad of geef het pad op met de variabele `BLENDER`.

```sh
node scripts/garage-art.mjs
node scripts/garage-art.mjs comet moto
```

Zonder namen rendert het eerste commando alle modellen naar `public/art/vehicles/`. Het tweede commando vervangt alleen de afbeeldingen van de Comet en Cierzo. De studio gebruikt de geometrie uit de game, een vaste kleur per model en eigen belichting. De standaardwaarde voor `ART_SAMPLES` is 144 en die voor `ART_THREADS` is 2. Kies eventueel met `ART_OUTPUT` een andere uitvoermap.

## Controles

`node --test tests/vehicle-models.test.js` controleert de modelcatalogus, detailniveaus, kleursleuven, maten van wielen, cockpitonderdelen, roterende onderdelen en beide uitrustingspakketten. De controles zoeken ook naar ongeldige indices, ontbrekende normaalvectoren en driehoeken zonder oppervlakte. Negen zichtlijnen per cockpit toetsen of de voorruit vrij blijft.

Onderstaande waarden tellen de driehoeken in de indexbuffers. Het buitenmodel op niveau 0 omvat de losse wielen of rotoren. Het binnenmodel omvat de bediening en de meters. De aantallen zijn zonder uitrustingspakketten. De uiteindelijke framerate hangt ook af van de overige scène, belichting en hardware.

| Model | Niveau 0 | Niveau 1 | Niveau 2 | Binnenmodel |
| --- | ---: | ---: | ---: | ---: |
| Comet C12 | 5004 | 632 | 130 | 2096 |
| Brisa Taxi | 3400 | 594 | 130 | 2056 |
| Vigil SSP | 3824 | 558 | 146 | 2056 |
| Mica GT | 3724 | 526 | 118 | 2068 |
| Alto LX | 3814 | 530 | 118 | 2056 |
| Dune 4×4 | 5222 | 570 | 118 | 2056 |
| Volt XR | 4828 | 678 | 130 | 2096 |
| Playa 240 | 3230 | 532 | 118 | 2038 |
| Senda 8T | 2982 | 286 | 144 | 2038 |
| Cierzo 900 | 3032 | 400 | 144 | 737 |
| Nerea 24 | 2344 | 200 | 88 | 2651 |
| Ibis H5 | 2624 | 272 | 110 | 1061 |
