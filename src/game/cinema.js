// Seventeen Seconds. Every shot is staged in the streamed world.
// Dialogue ids are stable keys for save checkpoints and spoken performances.
const say=(who,en,nl,shot='portrait',options={})=>({who,en,nl,shot,...options})
const me=(en,nl,shot='reverse',options={})=>say('alex',en,nl,shot,options)
const radio=(en,nl,clip,shot='detail')=>say('dani',en,nl,shot,{clip})
const beat=(shot,seconds,fx='')=>({shot,seconds,fx})
const choice=(key,title,...answers)=>({key,title,answers,shot:'two'})
export const scenes={
 pier:{title:'The second envelope',place:'Playa Sol · South pier',score:'pier',prop:'spool',lines:[
    beat('wide',2.45,'ferry'),
    say('rafa','Your dad still owes me six bucks for that ride.','Je vader moet me nog zes dollar betalen voor die rit.','two'),
    me('You brought me out here for six bucks?','Heb je me hiervoor laten komen? Voor zes dollar?'),
    say('rafa','He left two envelopes in the cab. One for your mother. The other one said, “When the kid’s old enough.”','Hij liet twee enveloppen in de taxi liggen. Een voor je moeder. Op de andere stond “Als de kleine oud genoeg is.”','hand'),
    me('I’m twenty-seven, Rafa.','Ik ben zevenentwintig, Rafa.'),
    say('rafa','Yeah. Turns out I was waiting for me.','Ja. Ik moest er blijkbaar zelf nog aan toe zijn.','close'),
    beat('detail',1.45,'play'),
    radio('Harbor, this is Nine. Kill all the lights…','Haven, hier Negen. Doof alle lichten…','negen','listen'),
    me('Wait. Play that again. That’s my dad. I haven’t heard his voice in twenty years.','Wacht. Speel dat nog eens af. Dat is mijn vader. Ik heb zijn stem al twintig jaar niet gehoord.','face'),
    say('rafa','They played that piece at the hearing. Made him the man who put his own boat on the rocks.','Op de hoorzitting speelden ze dit stukje af. Alsof hij zelf zijn eigen boot op de rotsen had laten lopen.'),
    say('rafa','I found a second track. Want me to keep a copy?','Ik heb een tweede spoor gevonden. Zal ik een kopie bewaren?','two'),
    choice('trust','Who holds the second copy?',
       ['rafa','Leave it with Rafa','Keep a spare outside the station'],
       ['mira','Take both reels to Mira','Trust the station with the whole tape']),
    me('Keep it. Don’t wait another twenty years.','Bewaar jij hem. Maar wacht geen twintig jaar meer.','reverse',{when:'trust.rafa'}),
    say('rafa','I’ll put it behind the meter. Only place nobody ever looks.','Ik stop hem achter de meter. De enige plek waar niemand ooit kijkt.','portrait',{when:'trust.rafa'}),
    me('Both reels. Mira knows what a splice sounds like.','Allebei. Mira hoort het als er in een band is geknipt.','reverse',{when:'trust.mira'}),
    say('rafa','All right. Ask her why her mother paid for that ride.','Goed. Vraag haar maar waarom haar moeder voor die rit betaalde.','portrait',{when:'trust.mira'}),
    beat('out',1.4,'signal')
 ]},
 studio:{title:'Room tone',place:'Distrito Neón · Solara FM',score:'studio',prop:'recorder',lines:[
    beat('wide',1.6),
    say('mira','You used to hide under this desk when we went live.','Vroeger kroop je onder deze tafel zodra we de lucht in gingen.','two'),
    me('The red light scared me.','Ik was bang voor dat rode lampje.'),
    say('mira','I know. That’s why there’s a sock on it.','Weet ik. Daarom zit er een sok omheen.','close'),
    say('mira','Two reels. You trust me with both?','Twee spoelen. Vertrouw je ze me allebei toe?','hand',{when:'trust.mira'}),
    say('mira','Rafa called. He says your copy smells like the back seat of his cab.','Rafa belde. Je kopie ruikt nu al naar de achterbank van zijn taxi.','hand',{when:'trust.rafa'}),
    me('Tell me what you hear. Even if I don’t want to hear it.','Zeg wat je hoort. Ook als ik het niet wil horen.','face'),
    say('mira','Look at the tape. Right there. The oxide changes color. Somebody cut it.','Kijk naar de band. Daar. De magneetlaag verandert van kleur. Iemand heeft erin geknipt.','detail',{fx:'cut'}),
    say('mira','Roll it slowly. Mark the three peaks, left to right. I’ll listen on the other channel.','Spoel langzaam. Markeer de drie pieken van links naar rechts. Ik luister op het andere kanaal.','two')
 ]},
 print:{title:'Afterimage',place:'Café Mar · Seafront',score:'afterdark',prop:'camera',lines:[
    beat('wide',1.8),
    say('alba','Stand where I was standing. Hold your thumb over the wheel.','Ga staan waar ik stond. Houd je duim voor het rad.','hand',{fx:'photo'}),
    me('The pier disappears.','De pier verdwijnt.','reverse'),
    say('alba','So does a little girl in a yellow coat. Look at the old negative.','En daarmee ook een meisje in een gele jas. Kijk eens naar het oude negatief.','detail'),
    me('The papers said the pier was empty.','In de krant stond dat de pier verlaten was.','face'),
    say('alba','I took that photo. Then I let them crop it.','Ik nam die foto. En ik liet ze er een stuk afhalen.','close'),
    say('alba','The light under the wheel ran on a separate line. Ask Luz who borrowed it. Or follow the cable yourself.','De lamp onder het rad had een eigen stroomgroep. Vraag Luz wie die leende. Of volg zelf de kabel.','two'),
    choice('lead','Which lead do you follow?',
      ['luz','Follow Luz’s racing line','Trace the course through Centro'],
      ['teo','Trace the service cable','Follow the eastern service road']),
    say('alba','Take my camera. Luz will recognize the tape over the flash.','Neem mijn camera mee. Luz herkent het plakband op de flitser.','hand',{when:'lead.luz'}),
    say('alba','Find a blue switchboard. Teo still has the key on a shoelace.','Zoek een blauwe schakelkast. Teo heeft de sleutel nog aan een schoenveter.','hand',{when:'lead.teo'})
 ]},
 port:{title:'Temporary',place:'Puerto Cobre · Gate four',score:'afterdark',prop:'lantern',lines:[
    beat('wide',1.8,'ferry'),
    say('teo','You walked the service line? You’ll have seen my name on the box, then.','Je hebt de kabel gevolgd? Dan heb je mijn naam op de kast gezien.','portrait',{when:'lead.teo'}),
    say('teo','Luz sent you. I know that look. Her father used to give me the same one.','Je komt van Luz. Die blik ken ik. Haar vader keek me ook altijd zo aan.','portrait',{unless:'lead.teo'}),
    me('You signed for the lights the night my father died.','Jij tekende voor de verlichting op de avond dat mijn vader stierf.','reverse'),
    say('teo','I signed for a box of bulbs. A dozen red, a dozen white.','Ik tekende voor een doos gloeilampen. Twaalf rode en twaalf witte.','hand'),
    me('That’s a lot of bulbs for one little light.','Dat zijn veel lampen voor één lichtje.','face'),
    say('teo','I was nineteen. My first shift. I still count them when I can’t sleep.','Ik was negentien. Mijn eerste dienst. Ik tel ze nog als ik niet kan slapen.','close'),
    say('teo','Go to Brisa. The printer kept the carbon. Bring me back whatever it says.','Ga naar Brisa. De drukker heeft de doorslag nog. Breng me wat je vindt. Wat er ook staat.','two')
 ]},
 hull:{title:'The waterline',place:'Puerto Cobre · West quay',score:'loss',prop:'roll',lines:[
    beat('detail',1.5,'photo'),
    say('alba','See that bright streak, just above the rust?','Zie je die lichtstreep, net boven de roest?','hand'),
    me('Red paint?','Rode verf?'),
    say('alba','Paint doesn’t move between frames. That’s our lamp, reflected in the hull.','Verf verschuift niet tussen twee opnamen. Dat is onze lamp, weerspiegeld in de romp.','detail'),
    me('Then it was still on when Dad called.','Dus hij brandde nog toen pap opriep.','face'),
    say('alba','And that hand on the switch belongs to someone wearing my watch.','En die hand op de schakelaar is van iemand met mijn horloge om.','close'),
    say('alba','I lent it to Inés to time the broadcast. The clasp was broken. She tied it on with string.','Ik leende het aan Inés om de uitzending te timen. De sluiting was kapot. Ze bond het vast met een touwtje.','two')
 ]},

 faro:{title:'No ticket',place:'Cabo Faro · North beacon',score:'loss',prop:'lifering',lines:[
    beat('wide',2.2,'ferry'),
    say('skye','I used to come here on his birthday. Stupid, really. I never knew when it was.','Op zijn verjaardag kwam ik hier altijd. Best gek. Ik wist niet eens wanneer hij jarig was.','two'),
    me('March third. Why?','Drie maart. Hoezo?'),
    say('skye','I was twelve. Yellow raincoat. Too scared to jump. He ripped a button off his sleeve and threw it at me.','Ik was twaalf. Gele regenjas. Ik durfde niet te springen. Hij trok een knoop van zijn mouw en gooide hem naar me toe.','hand'),
    me('The girl with no ticket.','Het meisje zonder kaartje.','face'),
    say('skye','He said, “You bring that back to me, miss.” So I jumped.','Hij zei “Die breng je me wel terug, jongedame.” Dus ik sprong.','close'),
    say('skye','I’ve been carrying it around for twenty years.','Ik loop er al twintig jaar mee rond.','detail'),
    choice('isa','How do you answer Isa?',[
       'private','Let her keep the button','Leave her name off the air'],[
       'witness','Offer her the microphone','Let her tell it herself']),
    me('He’d have wanted you to keep it. This stays here.','Hij had gewild dat je hem hield. Dit blijft tussen ons.','reverse',{when:'isa.private'}),
    me('Would you tell them that yourself? On the radio?','Zou je het zelf aan ze willen vertellen? Op de radio?','reverse',{when:'isa.witness'}),
    say('skye','All right. But I’m bringing my own chair. Mira’s creaks.','Goed. Maar ik neem mijn eigen stoel mee. Die van Mira kraakt.','two',{when:'isa.witness'}),
    say('skye','Thank you. I thought I’d have to jump again.','Bedankt. Ik dacht dat ik weer zou moeten springen.','two',{when:'isa.private'}),
    beat('out',1.8)
 ]},
 pits:{title:'The false start',place:'Circuito Centella · Pit lane',score:'danger',prop:'spool',lines:[
    beat('wide',1.4),
    say('luz','Fastest lap in twenty years. Also the only one.','Snelste ronde in twintig jaar. Ook de enige.','two'),
    me('Is the box open?','Is de kist open?'),
    say('luz','Yeah. There’s a recording of my father testing the starting lights.','Ja. Er zit een opname in van mijn vader die de startlichten test.','hand'),
    say('luz','I know his lap times by heart. Couldn’t tell you if he had an accent.','Ik ken zijn rondetijden uit mijn hoofd. Maar of hij een accent had? Geen idee.','close'),
    me('Stay. Listen with me.','Blijf. Luister met me mee.','two')
 ]},
 pitstop:{title:'The blue wire',place:'Pit Stop Este · Service yard',score:'danger',prop:'lantern',lines:[
    beat('wide',1.6),
    say('teo','They keep the switch room log in a safe now. Bit late for that.','Het cabineboek ligt nu in een kluis. Beetje laat.','hand'),
    me('You wired the finish arch to the red lamp.','Jij sloot de finishboog op de rode lamp aan.'),
    say('teo','The mayor wanted fireworks. No spare circuit. I figured it was just one night.','De burgemeester wilde vuurwerk. Geen vrije groep meer. Ik dacht, het is maar één nacht.','close'),
    say('teo','Inés pulled the switch for the quay. I watched the wheel go black.','Inés haalde de schakelaar voor de kade over. Ik zag het rad zwart worden.','listen'),
    choice('teo','Teo slides the log toward you.',
      ['listen','Ask what he did next','Hear him out'],
      ['record','Ask for a signed statement','Secure a record for the inquiry']),
    me('What did you do when the light went out?','Wat deed je toen de lamp uitging?','reverse',{when:'teo.listen'}),
    say('teo','I ran. Barefoot. All the way down the pier with this lamp. I was too late.','Ik rende. Op blote voeten. Met deze lamp tot het einde van de pier. Ik was te laat.','detail',{when:'teo.listen'}),
    me('Put your name on it. Like you did on the work order.','Zet je naam eronder. Net als op die werkbon.','reverse',{when:'teo.record'}),
    say('teo','Give me the pen. If you hold the page, I can keep my hand steady.','Geef die pen maar. Houd jij het papier vast? Dan trilt mijn hand minder.','hand',{when:'teo.record'}),
    say('teo','I gave Inés the tape. I thought she’d play the whole thing.','Ik gaf Inés de band. Ik dacht dat ze alles zou laten horen.','two')
 ]},
 sands:{title:'Paid in full',place:'Playa Sol · Waterline',score:'loss',prop:'spool',lines:[
    beat('wide',2.2,'ferry'),
    say('ines','Your father kept a dry shirt in that locker. He lent it to me once. I gave it back with a burn from the iron.','Je vader bewaarde een droog overhemd in dat kluisje. Ik leende het een keer. Ik gaf het terug met een schroeiplek.','two'),
    me('You’ve been paying for an empty locker for twenty years.','Je betaalt al twintig jaar voor een leeg kluisje.'),
    say('ines','It wasn’t empty. I moved the tin this morning. They’re tearing the lockers out.','Het was niet leeg. Ik heb het blik vanochtend verplaatst. De kluisjes gaan weg.','hand'),
    me('Seventeen seconds. How much damage can you do in seventeen seconds?','Zeventien seconden. Hoeveel kun je in zeventien seconden kapotmaken?','face'),
    say('ines','With a razor? About a second and a half is all it takes.','Met een scheermesje? Aan anderhalve seconde heb je genoeg.','close'),
    beat('detail',1.7,'cut'),
    say('ines','It was my hand on the switch. My hand on the blade. Listen before you decide what to do with me.','Ik bediende de schakelaar. Ik hield het mesje vast. Luister voor je beslist wat je met me doet.','two')
 ]},
 splice:{title:'The long note',place:'Solara FM · Control room',score:'loss',prop:'recorder',lines:[
    beat('detail',1.4,'stop'),
    say('mira','I used to cut the quiet bits out of every interview. Mum taught me that.','Ik knipte altijd alle stiltes uit mijn interviews. Dat had ik van mam geleerd.','portrait'),
    me('There’s a breath after the second whistle. Don’t cut it.','Na het tweede fluitje hoor je hem ademhalen. Laat dat staan.','face'),
    say('mira','I won’t.','Doe ik.','close'),
    beat('listen',2.4,'two'),
    me('That’s where I used to answer. From my bedroom window.','Hier floot ik altijd terug. Vanuit mijn slaapkamerraam.','reverse'),
    say('mira','I made this copy for you. Neither reel leaves our sight.','Ik heb deze kopie voor je gemaakt. We houden allebei de spoelen bij ons.','hand',{when:'trust.mira'}),
    say('mira','Rafa brought his copy by. He sat on the stairs until I’d locked the door.','Rafa heeft zijn kopie gebracht. Hij bleef op de trap zitten tot ik de deur op slot had gedaan.','hand',{unless:'trust.mira'}),
    say('mira','I need to hear my mother say why. So do you.','Ik wil van mijn moeder zelf horen waarom ze het deed. Jij ook.','two')
 ]},
 summit:{title:'The night editor',place:'Sierra Cobalto · Observatory',score:'afterdark',prop:'mic',lines:[
    beat('wide',2.2),
    say('ines','I thought I could cut out the part where I was wrong.','Ik dacht dat ik het stuk waarin ik fout zat eruit kon knippen.','portrait'),
    me('You left the part where he was.','Het stuk waarin hij fout leek liet je staan.','face'),
    say('ines','Teo was nineteen. He’d have lost his job. I’d have gone to prison for running the station.','Teo was negentien. Hij was zijn baan kwijtgeraakt. Ik was de cel ingegaan voor de piratenzender.','close'),
    say('ines','I told myself Dani was gone. A dead man couldn’t hear what they said about him.','Ik hield mezelf voor dat Dani er niet meer was. Een dode hoort niet wat mensen over hem zeggen.','listen'),
    me('I could.','Ik wel.','face'),
    beat('two',2.6),
    say('ines','I know.','Ik weet het.','close'),
    choice('chair','The show goes live tonight.',
       ['invite','Give Inés a seat','Ask her to take responsibility on air'],
       ['empty','Leave the chair empty','Tell the story without her']),
    me('Come to the beach. Tell them what you just told me.','Kom naar het strand. Vertel ze wat je net tegen mij zei.','reverse',{when:'chair.invite'}),
    say('ines','I’ll be there. I’ll bring my own chair.','Ik kom. Ik neem mijn eigen stoel mee.','two',{when:'chair.invite'}),
    me('You chose the words last time. Tonight they’re mine.','De vorige keer koos jij de woorden. Vanavond kies ik ze.','reverse',{when:'chair.empty'}),
    say('ines','Then I’ll listen from here. All the way to the end.','Dan luister ik hier. Tot het einde.','two',{when:'chair.empty'}),
    beat('out',1.9)
 ]},

 live:{title:'Leave the mic open',place:'Playa Sol · Live from the beach',score:'dawn',prop:'mic',lines:[
    beat('wide',2,'ferry'),
    say('mira','This is Radio Horizonte. It’s been twenty years, Solara. Thanks for waiting.','Dit is Radio Horizonte. Het heeft twintig jaar geduurd, Solara. Bedankt voor het wachten.','hand',{fx:'onair'}),
    say('mira','Rafa’s outside with the meter running. Apparently somebody still owes him six bucks.','Rafa staat buiten met de meter aan. Blijkbaar krijgt hij nog zes dollar van iemand.','two',{when:'trust.rafa'}),
    say('mira','Both reels are here. The station signed for them in your father’s name.','We hebben beide spoelen hier. Het station heeft ze ingeschreven op naam van je vader.','two',{when:'trust.mira'}),
    say('ines','I put out the lights on the quay. I cut seventeen seconds from the tape. My name is Inés Vale.','Ik deed het licht op de kade uit. Ik knipte zeventien seconden uit de band. Mijn naam is Inés Vale.','guest',{when:'chair.invite'}),
    say('mira','My mother made the cut. Her chair is empty tonight.','Mijn moeder knipte in de band. Haar stoel is vanavond leeg.','portrait',{unless:'chair.invite'}),
    say('skye','My name is Isa Costa. I was twelve years old when Dani Marín pulled me out of the bay.','Mijn naam is Isa Costa. Ik was twaalf toen Dani Marín me uit de baai haalde.','guest',{when:'isa.witness'}),
    say('mira','One passenger asked to stay anonymous. We’re keeping that promise.','Eén passagier wil anoniem blijven. We houden ons aan die belofte.','portrait',{when:'isa.private'}),
    me('My dad’s last words were evidence. Some of them were also meant for me.','De laatste woorden van mijn vader waren bewijsmateriaal. Sommige waren ook voor mij bedoeld.','face'),
    choice('ending','The microphone is live.',
       ['open','Play the uncut call','Release the full recording to the city archive'],
       ['studio','Read the order yourself','Clear Dani’s name and keep his last message private']),
    beat('detail',1.25,'play'),
    radio('Harbor, this is Nine. Kill all the lights…','Haven, hier Negen. Doof alle lichten…','negen','listen'),
    radio('…on the quay. I can’t see her through the glare.','…op de kade. Door het tegenlicht zie ik haar niet.','kade','listen'),
    radio('Leave the red light under the wheel on. That’s my line home.','Laat het rode licht onder het rad aan. Dat is mijn lijn naar huis.','lijn','wheel'),
    radio('There she is. Got you. Tell my little one…','Daar is ze. Hebbes. Zeg tegen m’n kleine…','kind','face'),
    me('Dad said to kill the lights on the quay. All except the red one under the wheel. That was his line home.','Pap vroeg de lichten op de kade te doven. Behalve die rode onder het rad. Dat was zijn lijn naar huis.','reverse',{when:'ending.studio'}),
    say('mira','The harbor has agreed to reopen the inquiry. Teo Cruz signed the new statement himself.','De haven heropent het onderzoek. Teo Cruz heeft zelf de nieuwe verklaring ondertekend.','portrait',{when:'teo.record'}),
    say('mira','Teo’s running down the pier with a lantern. Somebody get that man a pair of shoes.','Teo rent met een lamp over de pier. Geef die man toch een paar schoenen.','wheel',{when:'teo.listen'}),
    beat('face',2,'two'),
    me('I’m here, Dad.','Ik ben hier, pap.','face'),
    beat('wheel',3.65,'answer'),
    beat('out',2.4)
 ]}
}
export const decisionKeys={}
for(const [id,scene] of Object.entries(scenes))for(const [i,l] of scene.lines.entries()){
 l.id=id+'-'+String(i).padStart(2,'0')
 if(l.key)decisionKeys[l.key]=l.answers.map(a=>a[0])
 if(id==='live'&&(l.clip||l.fx==='play'))l.when='ending.open'
 if(id==='pier'&&l.en?.startsWith('Wait.'))l.performance=true
}
export function applies(line,choices){
 const match=k=>{const [key,value]=k.split('.');return choices[key]===value}
 return (!line.when||match(line.when))&&(!line.unless||!match(line.unless))
}
// A saved reply belongs to this play-through of this specific scene.
// Other decisions, including an earlier completion, must never skip a line.
export function dialogueStart(scene,trip,choices){
  const key=trip?.reply
  if(!key||!decisionKeys[key]?.includes?.(choices?.[key]))return 0
  const i=scene.lines.findIndex(l=>l.key===key)
  return i>=0&&i+1<scene.lines.length?i+1:0
}
export function cleanChoices(input){
 const c={}
 for(const [key,allowed] of Object.entries(decisionKeys))if(allowed.includes(input?.[key]))c[key]=input[key]
 return c
}
export function endText(save){
 const c=save.choices||{}
 const extra=c.chair==='invite'?' Inés stays after the show to take calls.':' A chair stays empty until sunrise.'
 return (save.ending==='open'?'The city archive opens a new file under Dani Marín. Across the bay, radios whistle back.':
  'Dani’s orders go on the record. The reel marked “For my little one” goes home with you.')+extra
}
export function clipFor(line,style=0){
 if(line.clip)return 'archief/'+line.clip
 const female=style===1||style===3
 if(line.performance&&!female)return 'dialogue/pier-answer'
 if(!line.who)return null
 return 'dialogue/'+line.id+(line.who==='alex'&&female?'-f':'')
}

