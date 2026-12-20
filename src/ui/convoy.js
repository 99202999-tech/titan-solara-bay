import {btn,esc,toast} from './elements.js'
import {Convoy} from '../game/convoy.js'
export function convoy(p){
 const app=p.app
 const link=app.peers??=new Convoy(label=>{
    if(p.view==='convoy')p.refresh()
    else toast({text:'Drive together · '+label,icon:'user'})
 })
 const wait=link.role==='invite',connected=link.connected
 const info=connected?'Look for the turquoise light above your friend. Pausing only stops your character.':
   !link.role?'One player creates an invite. The other pastes it below and sends back a reply code. The host confirms that code to connect.':
   wait?'Send the invite to your friend privately. Paste their reply code below.':'Send the reply code to your friend privately. They’ll confirm it to connect.'
 const ui=`<div class="p-scroll profile"><div class="options-col duo">
   <div class="lead"><h2>${esc(link.status)}</h2><p>${info}</p></div>
   <div class="p-sub">Drive together · Two players on the same network</div>
   <p>You share character and vehicle positions and movement. Traffic, collisions, missions, money and progress stay separate. Leave the game world to end the session.</p>
   <p class="fine">Your network must support direct WebRTC connections. Codes include network details, so only share them with someone you trust.</p>
   ${link.code?`<label class="p-sub">${wait?'Invite':'Reply code'}<textarea readonly id="link-out" aria-label="Share code">${esc(link.code)}</textarea></label>${btn('duo-copy','Copy code','save')}`:''}
   ${connected||link.role==='join'?'':`<label class="p-sub">${wait?'Reply code':'Invite'}<textarea id="link-in" maxlength="24000" spellcheck="false" placeholder="Paste your friend’s code here"></textarea></label>`}
   <div class="p-actions">${connected?btn('resume','Resume','play','primary')+btn('duo-pin','Route to friend','pin'):!link.role?btn('duo-invite','Create invite','user','primary')+btn('duo-join','Create reply','play'):wait?btn('duo-accept','Confirm','check','primary'):''}
   ${link.role?btn('duo-close','Disconnect','close'):''}</div></div></div>`
 return p.layout('Drive together','',ui,'convoy')
}
export async function connect(p,action){
 const {peers:link,sim}=p.app,input=p.root.querySelector('#link-in')?.value||''
 if(action==='duo-close'){link.close();p.refresh();return}
 if(action==='duo-copy'){
    const field=p.root.querySelector('#link-out')
    field.select()
    try{await navigator.clipboard.writeText(field.value);toast({text:'Code copied',icon:'check'})}
    catch{toast({text:'Press Ctrl+C to copy the selected code.'})}
    return
 }
 if(action==='duo-pin'){
    if(link.other){sim.setWaypoint(link.other.x,link.other.z);p.app.resume()}
    else toast({text:'Wait for your friend to start moving.'})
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
    toast({text:'Couldn’t connect. Check the code and your local network.',tone:'gold'})
 }finally{controls.forEach(b=>b.disabled=false)}
}
