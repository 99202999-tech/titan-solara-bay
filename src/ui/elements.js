import {icon} from './icons.js'
import {keyLabel} from '../core/config.js'
import {fmtDistance,fmtTime} from '../game/catalog.js'
export const by=id=>document.getElementById(id)
export function esc(s=''){
 return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
}
export const pad=(n,l=2)=>String(Math.floor(n)).padStart(l,'0')
export const prettyClock=h=>pad(h%24)+':'+pad((h%1)*60)
export const playTime=s=>s>=3600?Math.floor(s/3600)+' u '+pad(s/60%60)+' min':Math.floor(s/60)+' min '+pad(s%60)+' s'
export const fmtDist=(d,cfg)=>cfg.km?fmtDistance(d):d>305?(d/1609.344).toFixed(2).replace('.',',')+' mi':Math.round(d*3.28084)+' ft'
export const speedUnit=cfg=>cfg.km?'km/u':'mph'
export const speed=(v,cfg)=>Math.round(v*(cfg.km?1:.621371))
export const key=(a,cfg)=>'<kbd>'+esc(keyLabel(cfg.bindings[a]||a))+'</kbd>'
export const hex=c=>'#'+c.toString(16).padStart(6,'0')
export const col=(s,color='aqua')=>`<span class="fg-${color}">${s}</span>`
export const btn=(action,name,i='',style='')=>`<button type="button" class="btn ${style}" data-act="${action}">${i?icon(i):''}<span>${name}</span></button>`
export const tab=(action,name,active,i='')=>`<button type="button" class="p-tab ${active?'active':''}" aria-pressed="${!!active}" data-act="${action}">${i?icon(i):''}${name}</button>`
export const metric=(label,value)=>`<div class="metric"><small>${label}</small><b>${value}</b></div>`
export function row(action,i,title,note='',trailing='',active=false,disabled=false){
 return `<button type="button" class="p-row${active?' selected':''}" data-act="${action}" ${disabled?'disabled':''}>
 ${i?icon(i):''}<span><b>${title}</b>${note?'<small>'+note+'</small>':''}</span>${trailing?'<strong>'+trailing+'</strong>':''}</button>`
}
export function html(el,s){
 if(el._html===s)return
 el.innerHTML=s;el._html=s
}
export function txt(el,s){
 if(el.textContent!==s)el.textContent=s
}
export function hide(el,hidden){
 if(el.hidden!==!!hidden)el.hidden=!!hidden
}
export function download(name,data,type='application/json'){
 const a=document.createElement('a')
 const blob=data instanceof Blob?data:new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type})
 a.href=URL.createObjectURL(blob);a.download=name
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),20000)
}
export function toast({text,tone='paper',icon:i='credits'}){
 const host=by('toasts')
 const existing=Array.from(host.children).find(e=>e.textContent===text)
 if(existing)existing.remove()
 const el=document.createElement('div')
 el.innerHTML=icon(i)+'<span>'+esc(text)+'</span>'
 el.className='toast fg-'+tone
 host.append(el)
 while(host.children.length>3)host.firstChild.remove()
 setTimeout(()=>{el.classList.add('out');setTimeout(()=>el.remove(),300)},3280)
}
export function range(label,name,value,min,max,step=1,unit='',note=''){
 return `<label class="p-setting"><span>${label}${note?'<small>'+note+'</small>':''}</span><div class="p-range"><input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-opt="${name}" aria-label="${esc(label)}"><output data-unit="${esc(unit)}">${value}${unit}</output></div></label>`
}
export function toggle(label,name,value,note=''){
 return `<label class="p-setting"><span>${label}${note?'<small>'+note+'</small>':''}</span><input type="checkbox" class="switch" data-opt="${name}" ${value?'checked':''} aria-label="${esc(label)}"></label>`
}
export function choose(label,name,value,list,note=''){
 return `<label class="p-setting"><span>${label}${note?'<small>'+note+'</small>':''}</span><select data-opt="${name}" aria-label="${esc(label)}">${list.map(item=>{
  const [id,text]=Array.isArray(item)?item:[item,item]
  return '<option value="'+esc(id)+'" '+(id===value?'selected':'')+'>'+esc(text)+'</option>'
 }).join('')}</select></label>`
}
export function optionValue(el,old){
 if(el.type==='checkbox')return el.checked
 if(el.type==='range'){
    const out=el.nextElementSibling
    out.textContent=el.value+out.dataset.unit
 }
 return typeof old==='number'?Number(el.value):el.value
}

