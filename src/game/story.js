// Solara, summer of 1989. Mission stages are deliberately independent of the
// renderer, so the very same routes can be replayed and regression tested.
const stage=(type,x,z,title,extra)=>({type,x,z,title,...extra})
const stop=(x,z,title,extra)=>stage('stop',x,z,title,{radius:14,...extra})
const gate=(x,z,title,radius=17)=>stage('gate',x,z,title,{radius})
const foot=(x,z,title,extra)=>stage('foot',x,z,title,{radius:4.2,...extra})
const buoy=(x,z,title,radius=28)=>stage('buoy',x,z,title,{radius})
const ring=(x,z,y,title,radius=35)=>stage('ring',x,z,title,{y,radius})
const tune=(x,z,title)=>stage('tune',x,z,title,{radius:16})
const shot=(x,z,title,subject,extra)=>stage('photo',x,z,title,{radius:33,subject,...extra})
const hide=title=>({type:'evade',title})
export const crew={
  ines:{name:'Inés Vale',role:'Radio Horizonte founder',style:14,color:'#ffb26d'},
  mira:{name:'Mira Vale',role:'Solara FM',style:9,color:'#46f3de'},
  luz:{name:'Luz Campos',role:'Centella Racing',style:10,color:'#ffc453'},
  teo:{name:'Teo Cruz',role:'Harbormaster',style:8,color:'#ff874c'},
  nico:{name:'Nico Vega',role:'Air patrol',style:7,color:'#8ecdfa'},
  alba:{name:'Alba Sol',role:'Photographer',style:11,color:'#ff85ab'},
  rafa:{name:'Rafa Mar',role:'Brisa Taxi',style:12,color:'#93e884'},
  skye:{name:'Isa Costa',role:'Lifeguard',style:6,color:'#70e2ff'}
}
// Face-to-face scenes are common world locations, including on a replay.
// stage.x/z is the actor's mark. The player can enter from any direction.
const meet=(id,x,z,who,title,rot=0,radius=3.7)=>stage('scene',x,z,title,{id,who,rot,radius})
const studio=(channel,x,z,title,radius=3)=>stage('studio',x,z,title,{radius,channel})
export const chapters=['The Voice of Nine','The Red Lamp','Seventeen Seconds','A Line Home']
const nl=[
 'Rafa staat bij de pier met een band uit 1969. Hij wil hem alleen aan jou geven. Hij zegt dat je je vader er nog op kunt horen.',
 'Ik heb vaders en dochters live ruzie horen maken in deze studio. Als je dit liever alleen hoort, zet ik de koffie wel buiten.',
 'Ik heb een foto van de kade. Achterop staat het nummer van de havenpolitie. Ik heb ze nooit durven bellen.',
 'Je eerste spoor ligt bij de feestverlichting. De avond vóór de ramp reed mijn vader de proefronde. Zijn route staat nog op deze kaart.',
 'De liftmonteur komt alleen naar beneden als er een taxi voor de deur staat. Sla de meter aan. Sommige mensen praten makkelijker tegen een achteruitkijkspiegel.',
 'Mijn handtekening staat erop. Ik heb de opdracht alleen nooit gekregen. Als je me niet gelooft, haal dan de doorslag bij de drukker.',
 'Negen had zes zitplaatsen. Die nacht kwamen er zeven mensen levend van boord. Kijk nog eens goed naar de passagierslijst.',
 'In de voet van boei negen zat een filmrolletje. Ik kon twee beelden redden. De rest ruikt naar azijn.',
 'De post boven op de berg registreerde alle oproepen. Er staat geen recorder meer, maar de klok loopt er nog.',
 'Mijn moeder liet me vroeger nooit in de buurt van die tunnel komen. Vandaag wil ik er zelf doorheen. Kom je me halen?',
 'Onder de startklok zit een kist. De sleutel is een oude transponder. Eén volledige ronde en het slot valt open.',
 'De havenpolitie heeft mijn pas ingetrokken. Ik heb het cabineboek toch meegenomen. Pak de buggy. Ik zie je bij de garage.',
 'Ik heb het haar gevraagd. Ze hing op. Nu valt ook het netwerk weg. Als de westmast bezwijkt, bereiken we de boten niet meer.',
 'Ik heb een signaal van een oude reddingsboei. Geen boot, geen antwoord. We gaan toch kijken.',
 'Inés heeft die kluis twintig jaar betaald. Vandaag stond de laatste termijn in mijn agenda. Onder mijn eigen handschrift staat dat van je vader.',
 'Mijn broer heeft de juiste afspeelkop. Rij rustig. Ik heb hem beloofd dat er deze keer geen koffie in het apparaat komt.',
 'De gemeenteraad wil de opname eerst beluisteren. Ze bellen om de vier minuten. Ik heb gezegd dat we geen bereik hebben.',
 'Inés heeft de studio verlaten. Ze is naar de plek gegaan waar ze Dani voor het laatst hoorde. Mijn motor staat voor je klaar.',
 'Het rode lampje gaat zo aan. Als je even niks weet te zeggen, laat de microfoon dan open. Ik ben er.'
]
export const story=[
 ['Harbor, This Is Nine','mira','Rafa’s at the pier. He’s got a tape from ’69. He says he can put your dad on the line one last time.',
  'Follow the boulevard. Get out at the pier, meet Rafa and bring the reel to the station.',650,
  [stop(-340,714,'Drive to the pier',{line:'See the cab on the beach side? Get out. Rafa’s waiting for you.',nl:'Zie je de taxi aan de strandkant? Stap uit. Rafa wacht daar op je.'}),
   meet('pier',-339,735.25,'rafa','Get out and talk to Rafa on the promenade',0,4.4),
   gate(-120,485,'Follow Calle Palma east'),stop(420,354,'Park at Solara FM')],
  'The reel holds the last call from your father, Dani Marín. His rescue boat, Nine, disappeared off the pier twenty years ago.'],
 ['A Clean Cut','mira','I’ve had fathers and daughters arguing live on air. If you’d rather hear this alone, I can go make coffee.',
  'Enter Solara FM on foot. Find three signals on the FARO and trace the pirate broadcast to the fountain.',860,
  [foot(420,321,'Walk into the station'),
   meet('studio',428.25,313.25,'mira','Meet Mira in the studio',-.7),
   studio(0,429.8,308.7,'Examine the reel on the FARO'),
   foot(420,532,'Find the receiver by the fountain'),tune(420,533,'Tune in to the pirate station')],
  '“Kill all the lights” runs straight into the next morning’s weather. The diagonal join is too clean for a tear. Someone shortened the night.'],
 ['Into the Light','alba','I’ve got a picture of the quay. Harbor police number on the back. Never had the nerve to call.',
  'Photograph the wheel from the beach, then compare the angle with Alba’s negative at Café Mar.',920,
  [shot(-267,794,'Photograph the Ferris wheel',[-360,29,899]),stop(-420,713,'Park at Café Mar'),
   meet('print',-419.75,699.25,'alba','Compare photos with Alba',Math.PI)],
  'The red light under the wheel had its own circuit. So why did it go dark?'],
 ['One Spare Circuit','luz','Start with the festival lights. My dad rode the course the night before the wreck. I still have his route.',
  'Trace the finish arch wiring on the Cierzo. Listen for a call as you cross the city.',1100,
  [gate(720,240,'Pass Villa Rosa'),gate(720,-475,'Follow the palms north'),gate(240,-480,'Turn toward Centro'),gate(240,118,'Ride across town'),gate(-478,120,'Finish at Avenida Alta')],
  'The course and the docks shared a switchboard. The electrician from that summer still services the elevator at Hotel Mirage.',
  {key:'moto',at:[724,565,0],limit:126,unlock:'moto'}],
 ['Keep the Meter Running','rafa','Call a cab and he’ll come downstairs. Some people find it easier to talk to a rearview mirror.',
  'Take the night shift at Hotel Mirage. Give the electrician a smooth ride to the docks. Meet the harbormaster outside the gate.',1200,
  [stop(-840,474,'Pick up the electrician at Hotel Mirage',{line:'Keep the meter running. We’re heading to Puerto Cobre.',nl:'Laat de meter lopen. We moeten naar Puerto Cobre.'}),
   gate(3,480,'Cross the shopping district'),stop(1210,482,'Drop him at customs'),
   meet('port',1210.25,497.25,'teo','Find Teo by the harbor gate')],
  'The electrician kept the work order. Under the word “temporary” sits one name. Teo Cruz was nineteen then.',
  {key:'cab',at:[-837,240,180],hour:19.2,fragile:.42}],
 ['Carbon Copy','teo','That’s my signature. But I never saw that order. Ask the printer for the carbon copy if you don’t believe me.',
  'Move the last crates from the city archive in the Senda. Brake early for the bridge to protect the cargo.',1550,
  [stop(1441,415,'Load the archive crates'),gate(1200,121,'Take Autovía del Mar'),gate(-961,120,'Cross the west bridge'),stop(-2195,132,'Unload at the Brisa print shop')],
  'An impression on the carbon paper reads “Return to Maintenance via Buoy 09.” The old markers are still out there.',
  {key:'freight',at:[1444,262,180],fragile:.53}],
 ['Empty Crossing','skye','Nine had six seats. Seven people came off that boat alive. Count the names on the manifest again.',
  'Take the Nerea along the old ferry route. Follow the red markers past the bridge.',1420,
  [buoy(-457,1020,'Pass the wheel'),buoy(-999,1040,'Clear the blue buoy'),buoy(-1365,710,'Head into the bay'),buoy(-1385,120,'Go under the bridge'),buoy(-1400,-456,'Find the old ferry')],
  'The manifest listed six names and a girl without a ticket. Somebody had scratched out her name.',
  {key:'jet',at:[-334,950,-89],limit:141}],
 ['Salt and Silver','alba','Found a roll of film inside buoy nine. I saved two frames. The rest smells like vinegar.',
  'Recreate both shots from the west quay and the container port. Meet Alba by the water to compare them.',1470,
  [shot(-981,318,'Frame the bridge tower',[-1200,58,120]),shot(1200,510,'Photograph the freighter',[1250,11,627]),
   meet('hull',1210.25,497.25,'alba','Meet Alba with the negatives')],
  'A reflection in the hull shows the red light was still burning when Dani called. A figure stands by the switch.',
  {key:'saloon',at:[-951,492,0]}],
 ['Above the Static','nico','The mountaintop station logged every call. They took the recorder out, but that clock still keeps time.',
  'Rise vertically above the hangar, then fly the Ibis through the rings to Sierra Cobalto to compare the time signals.',1750,
  [ring(2240,-442,68,'Climb 32 m before heading to the first ring',42),ring(1735,-1147,134,'Fly over Valle Rojo',53),ring(854,-1740,211,'Cross the reservoir',58),ring(72,-2075,469,'Climb above the ridge',79),ring(-341,-2150,374,'Find the dish',62)],
  'Exactly seventeen seconds are missing between Dani’s call and the next time signal.',
  {key:'heli',at:[2055,-62,0]}],
 ['The Seventh Ticket','skye','My mother wouldn’t let me anywhere near that tunnel. Today I want to go through it. Can you pick me up?',
  'Take Isa through Túnel Azul. Open the emergency channel at Cabo Faro, then meet her by the beacon.',1620,
  [stop(0,-1530,'Pick up Isa by the tunnel'),gate(0,-1900,'Go through Túnel Azul'),gate(0,-2420,'Follow the blue reflectors'),stop(-127,-3240,'Park at Cabo Faro'),tune(-127,-3240,'Connect the emergency radio'),
   meet('faro',-128.25,-3230.75,'skye','Meet Isa by the beacon',.24)],
  'Isa was the girl without a ticket. She remembers the weight of your father’s arm and the missing button on his left cuff.',
  {key:'dune',at:[4,-1006,0],weather:'mist'}],
 ['One Lap Late','luz','There’s a box under the clock. An old transponder is the key. Run a full lap for me and it’ll pop right open.',
  'Run the old test lap at Circuito Centella. Meet Luz after the finish and listen to a recording from the starting crew.',1860,
  [gate(1710,-1940,'Opening straight',25),gate(1850,-2050,'High turn',30),gate(2200,-1970,'Above the valley',29),gate(2280,-1800,'Brake for the chicane',30),gate(2430,-1790,'Exit the chicane',29),gate(2530,-1680,'Outside bend',30),gate(2450,-1450,'Sector two',30),gate(2240,-1390,'The hairpin',29),gate(2080,-1550,'Back to the infield',30),gate(1940,-1500,'Last S-bend',27),gate(1790,-1460,'Follow the curbs',29),gate(1710,-1530,'Enter the straight',25),gate(1710,-1725,'Under the finish arch',22),
   meet('pits',1698,-1719.75,'luz','Join Luz in the pit lane',.93),
   studio(1,1698,-1719.75,'Restore the starting crew’s tape',5.5)],
  'Teo borrowed the Ferris wheel circuit to power the finish arch. He meant to put it back the next morning.',
  {key:'comet',at:[1710,-1760,0],limit:164,hour:15.5,weather:'clear'}],
 ['Out of Sight','teo','They took my harbor pass. I took the switch room log anyway. Get in the buggy. Meet me at the garage.',
  'Lose the patrols, pull over out of sight and find Teo behind Pit Stop Este.',1890,
  [gate(1200,120,'Leave the port',19),hide('Lose the patrols'),stop(660,119,'Park by Pit Stop Este'),
   meet('pitstop',659.25,104.5,'teo','Ask Teo about the log',Math.PI)],
  'A broadcast from Radio Horizonte stopped the festival. Mira’s mother, Inés Vale, was at the console that night.',
  {key:'dune',at:[1556,115,-90],heat:2}],
 ['Eye of the Storm','mira','I asked her. She hung up. Now the network’s going down. If we lose the west tower, we lose the boats.',
  'Restore the emergency network. Stop at each of the three relays and tune the frequency.',2150,
  [tune(722,118,'Tune the east relay'),tune(0,-832,'Tune the north relay'),tune(-958,120,'Tune the west relay')],
  'Someone taps on a microphone. Two short knocks and a long one. Then Inés reads out a position at sea.',
  {key:'van',at:[958,-174,180],weather:'storm',hour:17.1}],
 ['Beyond the Reef','skye','I’ve got a fix on an old life ring. No boat, no reply. We’re going anyway.',
  'Navigate to the distress beacon beyond the reef. Stay between the sandbars and bring back the transmitter.',2160,
  [buoy(820,1200,'Head into open water',38),buoy(481,1490,'Between the sandbars',45),buoy(50,1530,'Follow the reef west',42),buoy(-272,1760,'Find the red buoy',39),buoy(-277,2058,'Recover the distress beacon',42)],
  'A key hangs from the transmitter. It fits Alba’s old locker at the beach and it’s still warm from the battery.',
  {key:'jet',at:[740,909,180],weather:'rain',hour:16}],
 ['Under the Boards','alba','Inés paid for that locker for twenty years. The last payment was due today. Under my handwriting in the book is your father’s.',
  'Find the marks by the pier. Swim out to the floating chest, then round the end of the pier to get back to shore.',2140,
  [foot(-339,813,'Find the marks on the beach',{radius:7}),stage('swim',-326,880,'Swim to the floating chest',{radius:9}),stage('swim',-401,949,'Swim around the end of the pier',{radius:12}),foot(-443,791,'Bring the tin ashore',{radius:9}),
   meet('sands',-405.75,778.25,'ines','Meet the woman on the beach',.57)],
  'The missing length of tape was in the tin. The original, down to the angle of the cut. Inés kept it all these years.',
  {foot:true,at:[-330,754,180],weather:'clear',hour:14}],
 ['Handle with Care','rafa','My brother has the right playback head. Easy on the brakes. I promised him no coffee in the machine this time.',
  'Pick up the two parts and get them to the studio in time. Reassemble the reel and listen with Mira.',2340,
  [stop(-420,-241,'Collect the playback head'),stop(659,118,'Get the drive wheel'),stop(424,357,'Deliver the parts to the station'),
   studio(2,429.8,308.7,'Put the missing seconds back'),
   meet('splice',428.25,313.25,'mira','Play the original for Mira',-.7)],
  'The quay lights had to go out. The red one had to stay on. The tape ends halfway through a message meant only for you.',
  {key:'van',at:[-758,474,-90],fragile:.24,limit:243}],
 ['Room on the Roof','nico','City Hall wants to hear the recording before it airs. They call every four minutes. I told them we had no signal.',
  'Lift a replacement antenna from the western cape to Centro. Lower the Ibis gently onto the rooftop landing pad.',2700,
  [ring(-2110,180,83,'Rise above Brisa',42),ring(-1456,114,152,'Clear the bridge cables',48),ring(-711,236,198,'Fly toward the towers',51),ring(-192,209,279,'Climb above Centro',63),stage('land',-90,63,'Land on the roof in Centro',{radius:14})],
  'The new antenna is up. For the first time in twenty years, Radio Horizonte can reach the whole bay at once.',
  {key:'heli',at:[-2210,542,0],hour:16.48,weather:'partly'}],
 ['An Empty Chair','luz','Inés left the studio. She’s gone back to the last place she heard Dani. Take my bike.',
  'Follow the pass up the mountain. Park near the summit and find Inés next to the antenna.',2780,
  [gate(-855,-1430,'Enter the mountain pass',23),gate(-958,-1655,'Climb through the forest',25),gate(-776,-1770,'First hairpin',22),gate(-466,-1660,'Follow the ridge',23),gate(-290,-1750,'Double back west',24),gate(-838,-1910,'The lookout',25),gate(-962,-2044,'Along the rock face',26),gate(-780,-2110,'Final climb',25),gate(-484,-2006,'Third hairpin',25),stop(-298,-2188,'Park at the observatory',{radius:20}),
   meet('summit',-303.75,-2181.75,'ines','Find Inés by the antenna',2.41)],
  'On the mountain, Inés told you why she made that one cut. There’s an empty chair for her at the broadcast.',
  {key:'moto',at:[-484,-953,0],hour:16.7}],
 ['Radio Horizonte','mira','Red light in a minute. If the words don’t come, leave the mic open. I’ll be right here.',
  'Connect the antenna, return to the beach and choose what the people of Solara hear tonight.',3800,
  [tune(-298,-2188,'Open the last channel'),gate(-1160,-2580,'Descend the northern slope',30),gate(-1140,-1600,'Take the coast road',26),gate(-960,-840,'Return to Solara'),stop(421,714,'Park on the boulevard'),
   stage('choice',391.25,760,'Go live with Mira on the beach',{id:'live',who:'mira',rot:.1,radius:5})],
  'For the first time since the storm, the red lamp burns beneath the wheel. The whole city knows whose whistle that is.',
  {key:'comet',at:[-298,-2188,-72],unlock:'volt'}]
].map(([title,voice,brief,description,reward,steps,ending,options={}],index)=>({
 id:'story-'+index,category:'story',chapter:Math.min(3,Math.floor(index/5)),index,title,voice,brief,nl:nl[index],description,reward,steps,ending,...options
}))


// Independent mission objects prevent a replay or a second profile from
// changing another player's checkpoints. Both leads rejoin at Avenida Alta.
export function routeFor(job,choices){
 if(job.id!=='story-3'||choices.lead!=='teo')return job
 const steps=job.steps.slice()
 steps.splice(1,3,
     gate(958,240,'Turn east to the blue switchboard',20),
     gate(960,120,'Follow the cable north',20),
     gate(240,118,'Follow the overhead wire west',20))
 return {...job,steps,description:'Follow the service cable east to the blue switchboard. Turn back west toward Avenida Alta.'}
}
