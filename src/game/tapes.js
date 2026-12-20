// Tape time is normalised to 17 seconds. Keep the three timings in sync with
// Faro.cs. The signal has an audible cue AND a visual readout for muted play.
export const peaks=[[.216,.587,.857],[.117,.472,.733],[.314,.668,.912]]
export const cuts=[
 {
   id:'archive',channel:0,title:'Nachtwacht',date:'17 JUL 1969',reel:'A 01',
   lines:['Een vrouw telt van tien terug. Op de achtergrond begint een kind al bij zeven.',
      'Twee korte fluittonen. Dan één lange. Je vader floot zo onder je raam als hij thuiskwam.',
      'Dani · “Negen aan de haven. Doof alle lichten…” De band is schuin afgesneden.']
 },
 {
   id:'relay',channel:1,title:'De proefstart',date:'16 JUL 1969',reel:'C 04',
   lines:['Starter · “De boog bij de finish blijft donker. Heb je nog een vrije groep?”',
     'Een jonge stem · “Alleen die van het rad. Ik zet ze wel samen. Tot morgen.”',
     'Starter · “Schrijf het even in het boek, Teo.” Papier scheurt. Een motor slaat aan.']
 },
 {
   id:'splice',channel:2,title:'Zeventien seconden',date:'17 JUL 1969',reel:'A 02',
   lines:['Dani · “…op de kade. Door het tegenlicht zie ik haar niet.”',
     'Dani · “Laat het rode licht onder het rad aan. Dat is mijn lijn naar huis.”',
     'Dani · “Daar is ze. Hebbes. Zeg tegen m’n kleine…” Twee korte fluittonen. Het derde ontbreekt.']
 }
]
export const practice=[
 {id:'practice0',channel:0,title:'De koekjespot',date:'12 JUN 1989',reel:'P 01',
  lines:['Een geluidstechnicus vraagt om tien seconden stilte voor de ruisproef.',
    'Er knispert iets naast de microfoon. Iemand fluistert “Met chocola of zonder?”',
    'Mira · “Rafa. Ik kan in de studio horen dat je kruimelt.”']},
 {id:'practice1',channel:1,title:'Toeterconcert',date:'01 JUL 1989',reel:'P 02',
  lines:['Een eenzame taxitoeter klinkt op het ritme van de bel van de veerboot.',
    'De taxi erachter antwoordt een halve toon te hoog.',
    'Rafa · “En zo is het dus gekomen dat wij niet meer op de pont mogen.”']},
 {id:'practice2',channel:2,title:'Oefenbericht',date:'09 JUL 1989',reel:'P 03',
  lines:['Weerbericht · “De kans op regen is vandaag nul procent.”',
    'Hagel roffelt op golfplaat. Een ruit klapt dicht.',
    'Weerbericht · “Wij onderbreken dit programma voor een korte zwemles.”']}
]
export const nearPeak=(cursor,peak)=>Math.exp(-((cursor-peak)**2)*272)
export const inBand=(cursor,peak)=>Math.abs(cursor-peak)<.033
export const counter=n=>(Math.round(n*1700)/100).toFixed(2).padStart(5,'0').replace('.',',')

