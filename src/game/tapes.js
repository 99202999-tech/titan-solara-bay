// The same 17-second transport drives the WebGL and Unity decoders.
// Keep the peak locations in sync with tools/studio/Faro.cs.
export const peaks=[[.216,.587,.857],[.117,.472,.733],[.314,.668,.912]]

// Notes are readable without sound. Only an actual performance has a clip.
// The break between "negen" and "kade" matters to the story.
const note=(en,nl)=>({en,nl})
const dani=(clip,title,en,nl)=>({clip,title,speaker:'Dani Marín',en,nl})
const starter=(clip,title,en,nl)=>({clip,title,speaker:'Race starter',nlSpeaker:'Starter',en,nl})

export const cuts=[
 {
   id:'archive',channel:0,title:'Night Watch',date:'17 JUL 1969',reel:'A 01',
   lines:[
     note('A woman counts down from ten. A child in the background starts at seven.',
          'Een vrouw telt van tien terug. Op de achtergrond begint een kind al bij zeven.'),
     note('Two short whistles, one long. Dad used to whistle that under my window when he got home.',
          'Twee korte fluitjes, één lang. Zo floot pap onder mijn raam als hij thuiskwam.'),
     dani('negen','A diagonal cut','Harbor, this is Nine. Kill all the lights…',
          'Haven, hier Negen. Doof alle lichten…')
   ]
 },
 {
   id:'relay',channel:1,title:'The Test Run',date:'16 JUL 1969',reel:'C 04',
   lines:[
     starter('starter','The finish arch','The finish arch is dark. Got a spare circuit?',
             'De finishboog blijft donker. Heb je nog een vrije groep?'),
     {clip:'teo',title:'Just for tonight',speaker:'Young voice',nlSpeaker:'Jonge stem',
      en:'Only the one for the Ferris wheel. I can wire them together. Just for tonight.',
      nl:'Alleen die van het reuzenrad. Ik kan ze op dezelfde groep zetten. Alleen voor vanavond.'},
     starter('boek','The logbook','Put it in the log, Teo.','Zet het in het logboek, Teo.')
   ]
 },
 {
   id:'splice',channel:2,title:'Seventeen Seconds',date:'17 JUL 1969',reel:'A 02',join:'archive',
   lines:[
     dani('kade','The missing words','…on the quay. I can’t see her through the glare.',
          '…op de kade. Door het tegenlicht zie ik haar niet.'),
     dani('lijn','A line home','Leave the red light under the wheel on. That’s my line home.',
          'Laat het rode licht onder het rad aan. Dat is mijn lijn naar huis.'),
     dani('kind','My little one','There she is. Got you. Tell my little one…',
          'Daar is ze. Hebbes. Zeg tegen m’n kleine…')
   ]
 }
]
export const practice=[
 {id:'practice0',channel:0,title:'The Cookie Jar',date:'12 JUN 1989',reel:'P 01',
  lines:[
    note('An engineer asks for ten seconds of silence to check the noise floor.',
         'Een geluidstechnicus vraagt om tien seconden stilte voor de ruisproef.'),
    note('A wrapper crinkles by the mic. Someone whispers, “Chocolate chip or plain?”',
         'Er knispert iets naast de microfoon. Iemand fluistert “Met chocola of zonder?”'),
    note('Mira · “Rafa. I can hear the crumbs hitting the floor from here.”',
         'Mira · “Rafa. Ik kan in de studio horen dat je kruimelt.”')
  ]},
 {id:'practice1',channel:1,title:'Horn Section',date:'01 JUL 1989',reel:'P 02',
  lines:[
    note('A lone cab honks in time with the ferry bell.',
         'Een eenzame taxitoeter klinkt op het ritme van de bel van de veerboot.'),
    note('The cab behind it answers half a note too high.',
         'De taxi erachter antwoordt een halve toon te hoog.'),
    note('Rafa · “And that’s why they won’t let us on the ferry anymore.”',
         'Rafa · “En zo is het dus gekomen dat wij niet meer op de pont mogen.”')
  ]},
 {id:'practice2',channel:2,title:'A Dry Run',date:'09 JUL 1989',reel:'P 03',
  lines:[
    note('Forecast · “Today’s chance of rain is zero percent.”',
         'Weerbericht · “De kans op regen is vandaag nul procent.”'),
    note('Hail rattles on a tin roof. A window slams shut.',
         'Hagel roffelt op golfplaat. Een raam klapt dicht.'),
    note('Forecast · “We interrupt this program for a short swimming lesson.”',
         'Weerbericht · “Wij onderbreken dit programma voor een korte zwemles.”')
  ]}
]
export const nearPeak=(cursor,peak)=>Math.exp(-((cursor-peak)**2)*272)
export const inBand=(cursor,peak)=>Math.abs(cursor-peak)<.033
export const counter=n=>(Math.round(n*1700)/100).toFixed(2).padStart(5,'0')
