// 4 × 16 canvas atlas. Geometry is generated in workers using the same indices.
export const LABELS=[
 'TITAN','Solara Bay','PLAYA · 89','VISTA','MOTOR CLUB','CORSA','TALLER','ZEPHYR',
 'CASA LUNA','HORIZON','SURF & CO.','SUNSET','FUEGO','CABANA','PALM HOTEL','ARCO',
 'CAFÉ MAR','FOTOS','STEREO','NIGHT DRIVE','RADIO 98','MARINA','MOTEL','CINEMA',
 'SEAFOOD','PIZZA','VOLT','MAR AZUL','LA COSTA','MERCADO','PANADERÍA','NEÓN',
 'GARAGE','PIT STOP','SOLARA FM','AIRPORT','CARGO','FERRY','POLICÍA','PRIMEROS AUXILIOS',
 'BOULEVARD','CENTRO','PUERTO','SABINA','CALDERA','SOLARA','ARCADE','HOTEL MIRAGE',
 'RACING','SERVICE','¡HOLA!','DELFINO','BAHÍA','CLUB 86','NORTE','VIVA',
 'FINISH','TURBO','PACIFIC','SOL','OPEN','AIR CLUB','COFFEE','DISCO']
export function labelUV(index){
 const k=((index%64)+64)%64,x=(k%4)/4,y=Math.floor(k/4)/16
 return [[x+.004,y+.06],[x+.246,y+.06],[x+.246,y+.0025],[x+.004,y+.0025]]
}
