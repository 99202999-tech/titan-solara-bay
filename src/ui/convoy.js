import {btn,esc,toast} from './elements.js'
import {Convoy} from '../game/convoy.js'
export function convoy(p){
 const app=p.app
 const link=app.peers??=new Convoy(label=>{
    if(p.view==='convoy')p.refresh()
    else toast({text:'Samen rijden · '+label,icon:'user'})
 })
 const wait=link.role==='invite',connected=link.connected
 const info=connected?'Rijd samen door de baai. De andere speler heeft een turquoise licht boven zich. Pauzeren zet alleen jouw speler stil.':
   !link.role?'Eén speler maakt een uitnodiging. De ander plakt de code hieronder en deelt de antwoordcode terug. De eerste speler bevestigt die om te verbinden.':
   wait?'Stuur de uitnodiging privé naar je medespeler. Plak daarna de ontvangen antwoordcode hieronder.':'Stuur de antwoordcode privé terug. Je medespeler moet de code nog bevestigen.'
 const ui=`<div class="p-scroll profile"><div class="options-col duo">
   <div class="lead"><h2>${esc(link.status)}</h2><p>${info}</p></div>
   <div class="p-sub">Samen rijden · twee spelers op hetzelfde netwerk</div>
   <p>Alleen de posities en bewegingen van jullie personages en voertuigen worden gedeeld. Verkeer, botsingen, opdrachten, geld en voortgang blijven per speler gescheiden. Verlaat de wereld om de sessie te beëindigen.</p>
   <p class="fine">Deze rechtstreekse WebRTC-verbinding werkt alleen op geschikte netwerken. Codes bevatten netwerkgegevens. Deel ze uitsluitend met iemand die je vertrouwt.</p>
   ${link.code?`<label class="p-sub">${wait?'Uitnodiging':'Antwoordcode'}<textarea readonly id="link-out" aria-label="Deelcode">${esc(link.code)}</textarea></label>${btn('duo-copy','Kopieer code','save')}`:''}
   ${connected||link.role==='join'?'':`<label class="p-sub">${wait?'Antwoordcode':'Uitnodiging'}<textarea id="link-in" maxlength="24000" spellcheck="false" placeholder="Plak hier de code van je medespeler"></textarea></label>`}
   <div class="p-actions">${connected?btn('resume','Verder spelen','play','primary')+btn('duo-pin','Route naar medespeler','pin'):!link.role?btn('duo-invite','Uitnodiging maken','user','primary')+btn('duo-join','Antwoord maken','play'):wait?btn('duo-accept','Bevestigen','check','primary'):''}
   ${link.role?btn('duo-close','Verbinding stoppen','close'):''}</div></div></div>`
 return p.layout('Samen rijden','',ui,'convoy')
}
export async function connect(p,action){
 const {peers:link,sim}=p.app,input=p.root.querySelector('#link-in')?.value||''
 if(action==='duo-close'){link.close();p.refresh();return}
 if(action==='duo-copy'){
    const field=p.root.querySelector('#link-out')
    field.select()
    try{await navigator.clipboard.writeText(field.value);toast({text:'Code gekopieerd',icon:'check'})}
    catch{toast({text:'Kopieer de geselecteerde tekst met Ctrl + C'})}
    return
 }
 if(action==='duo-pin'){
    if(link.other){sim.setWaypoint(link.other.x,link.other.z);p.app.resume()}
    else toast({text:'Wacht tot de andere speler op pad is.'})
    return
 }
 const controls=Array.from(p.root.querySelectorAll('.duo button'))
 controls.forEach(b=>b.disabled=true)
 try{
    if(action==='duo-invite')await link.begin('invite')
    if(action==='duo-join')await link.begin('join',input)
    if(action==='duo-accept')await link.accept(input)
 }catch(err){
    if(action!=='duo-accept'&&!link.code)link.close()
    toast({text:'Geen verbinding. Controleer de code en het lokale netwerk.',tone:'gold'})
 }finally{controls.forEach(b=>b.disabled=false)}
}
