/**
 * Solara Bay • public works, waterfront and fairground models.
 *
 * Coordinates in metres, +Y up, -Z front. Vessel origins lie on the waterline.
 * LANDMARKS.blocks is an optional low-level collision footprint [x,z,width,depth].
 * For moving parts, build the …Base mesh at the site, then pose the moving
 * meshes relative to the local pivot. All rotations are in radians about Z.
 */
const { sin, cos, PI, hypot } = Math
const TAU = 2 * PI, both = [-1, 1]
const chalk = 0xfff0d7, snow = 0xf6faff, pearl = 0xd9e3ea, alloy = 0xa2b9c9
const blueSteel = 0x59748c, iron = 0x344564, deep = 0x1e2c4c, black = 0x111f36
const sky = 0x51bfda, aqua = 0x19bdbb, teal = 0x117d8c, cobalt = 0x2659a3
const pink = 0xff497a, red = 0xe83939, flame = 0xf4542b, gold = 0xffab2e
const butter = 0xffdc7d, peach = 0xff9556, sun = 0xffedb9, ice = 0x78feef
const cedar = 0xb5673c, pine = 0xdc9553, espresso = 0x633f3b
const satin = 13, lamp = 5, metal = 2, glass = 3, lit = 4, paint = 1

const shape = (width, height, depth, blocks = [[0, 0, width, depth]], detail = {}) =>
  ({ width, height, depth, blocks, ...detail })
const four = (x, z, w, d) => both.flatMap(i => both.map(j => [i*x, j*z, w, d]))
const ride = { pivot: [0,27,0], radius: 23, count: 20,
  colors: [0xff4a54,0xffae25,0x2cdacc,0x4c81e4,0xfa578c] }
const nacelle = { pivot: [0,49,-2.8], radius: 24 }
const wheelFeet = [[0,0,23,9.3]]
const fuelFeet = both.map(i => [i*3.65,0,1.35,9.4])
const netFeet = both.map(i => [i*4.5,0,.19,.19])
export const LANDMARKS = {
  lighthouse: shape(11,35.8,11,[[0,0,8.8,8.8]],{ beacon:[0,28.7,0] }),
  wheel: shape(50,52,10,wheelFeet,ride),
  wheelBase: shape(24,31,10,wheelFeet,ride),
  wheelRing: shape(47,47,3.5,[]),
  wheelPod: shape(2.6,2.8,2.6,[]),
  dish: shape(33,30,31,[[0,0,10,10]]),
  turbine: shape(49,73,9,[[0,0,4.2,4.2]],nacelle),
  turbineBase: shape(6,52,9,[[0,0,4.2,4.2]],nacelle),
  turbineRotor: shape(48,48,3.8,[]),
  crane: shape(21,43,56,four(7.7,7.1,2.6,4.4),{ zMin:-39.2, zMax:17 }),
  sailboat: shape(3.9,14.5,12.7,[[0,0,3.2,11.4]]),
  cargo: shape(21,24,106,[[0,0,17.8,97]]),
  lifeguard: shape(5.8,7.5,7.6,[[0,0,4.8,4.1],[1.55,-3.3,1.4,2.7]]),
  parasol: shape(3.7,2.8,3.3,[[0,0,.24,.24]]),
  fountain: shape(10.4,6.3,10.4,[[0,0,8.6,8.6]]),
  kiosk: shape(4.5,5.1,3.7,[[0,0,3.8,2.7]]),
  fuel: shape(17.5,5.9,12.5,fuelFeet),
  busstop: shape(5.6,3,2.2,[[0,.69,4.75,.25],[0,.32,3.4,.52]]),
  bench: shape(2.15,1.02,.82,[[0,0,2.02,.67]]),
  lamp: shape(.52,8.8,3.6,[[0,0,.34,.34]],{ light:[0,8.2,-2.7] }),
  neon: shape(.94,4.6,.94,[[0,0,.34,.34]],{ light:[0,3.85,0] }),
  mailbox: shape(.84,1.35,.72),
  hydrant: shape(.62,.95,.6,[[0,0,.37,.37]]),
  bin: shape(.7,1.08,.7),
  news: shape(3.9,3.5,2.9,[[0,0,3.4,2.1]]),
  container: shape(6.06,2.59,2.44),
  playground: shape(10,4.9,7,[[-2.8,0,2.6,2.6],[-2.8,-2.35,1,2.4],[2.5,0,4.6,2.9]]),
  ramp: shape(6,1.82,8,[],{ slope:.225 }), // height = .225 * (z + 4)
  tower: shape(12,29,12,[[0,0,6.6,6.6]]),
  terminal: shape(42,11,20,[[0,.61,40.5,16.3]]),
  platform: shape(18,5,6,[[-7.61,0,.44,1],[7.61,0,.44,1],[-4.92,1.44,3.8,.74],[4.92,1.44,3.8,.74],[0,1.41,2.4,.84]]),
  hangar: shape(24,11,22,[[0,10.58,23.8,.8],[-11.53,0,.88,21.8],[11.53,0,.88,21.8],[7.15,9.25,6.7,1.93]]),
  runwaylight: shape(.42,.34,.42,[]),
  floodlight: shape(3.2,12,1.6,[[0,0,.52,.52]],{ light:[0,11.38,-.43] }),
  windsock: shape(4.5,6.2,1.12,[[0,0,.26,.26]]),
  plane: shape(11,3,8.4,[[0,0,1.48,7.96],[0,-.52,10.81,1.29]]),
  airliner: shape(28,9,31,[[0,0,3.41,30.54],[0,.37,23.86,3.74]]),
  pontoon: shape(3.2,.92,12,[],{ deck:.65 }),
  arcade: shape(.84,1.95,1),
  stage: shape(16,8,8,[[0,0,15.77,7.78]],{ deck:.76 }),
  volley: shape(9.3,2.69,.34,netFeet),
  court: shape(9.3,2.69,16.2,netFeet)
}

// Bands are open-ended where two members meet. Small diagonal beams use
// square sections to keep distant silhouettes inexpensive.
function post(m,x,z,y0,y1,r,color,mat=0,n=8,r1=r,caps=true) {
  m.tube([x,y0,z],[x,y1,z],r,n,color,mat,r1,caps)
}
function bar(m,a,b,r,color,mat=0,n=4) {
  m.tube(a,b,r,n,color,mat,r,false)
}
function cylinderZ(m,x,y,z0,z1,r,n,color,mat=0,r1=r) {
  m.tube([x,y,z0],[x,y,z1],r,n,color,mat,r1,true)
}
function hoop(m,x,y,z,r,w,d,n,color,mat=0,full=true) {
  const p = (a,v,b) => [x+v*cos(a), y+v*sin(a), z+b*d*.5]
  for(let i=0;i<n;i++) {
    const a=TAU*i/n,b=TAU*(i+1)/n
    const l=r-w*.5,h=r+w*.5
    m.quad(p(a,l,-1),p(b,l,-1),p(b,h,-1),p(a,h,-1),color,mat)
    if(!full) continue
    m.quad(p(a,h,1),p(b,h,1),p(b,l,1),p(a,l,1),color,mat)
    m.quad(p(a,h,-1),p(b,h,-1),p(b,h,1),p(a,h,1),color,mat)
    m.quad(p(a,l,1),p(b,l,1),p(b,l,-1),p(a,l,-1),color,mat)
  }
}
function ring(m,y,r,h,w,n,color,mat=0) {
  const p=(a,v,b)=>[v*cos(a),y+b*h*.5,v*sin(a)]
  for(let i=0;i<n;i++) {
    const a=TAU*i/n,b=TAU*(i+1)/n,l=r-w*.5,u=r+w*.5
    m.quad(p(a,u,-1),p(a,u,1),p(b,u,1),p(b,u,-1),color,mat)
    m.quad(p(a,l,-1),p(b,l,-1),p(b,l,1),p(a,l,1),color,mat)
    m.quad(p(a,l,1),p(b,l,1),p(b,u,1),p(a,u,1),color,mat)
  }
}
function roundBox(m,x,y,z,w,h,d,f,color,mat=0) {
  const a=w/2,b=d/2,u=a-f,v=b-f
  const p=[[-u,-b],[u,-b],[a,-v],[a,v],[u,b],[-u,b],[-a,v],[-a,-v]]
  const pt=(i,t)=>[x+p[i][0],y+t*h*.5,z+p[i][1]]
  for(let i=0;i<8;i++) {
    const j=(i+1)%8
    m.quad(pt(i,-1),pt(i,1),pt(j,1),pt(j,-1),color,mat)
    if(i>0&&i<7) {
      m.tri(pt(0,1),pt(j,1),pt(i,1),color,mat)
      m.tri(pt(0,-1),pt(i,-1),pt(j,-1),color,mat)
    }
  }
}
function print(m,x,y,z,w,h,col,mat=0,dir=-1) {
  const a=x-w*dir/2,b=x+w*dir/2,c=y-h/2,d=y+h/2
  m.quad([a,c,z],[b,c,z],[b,d,z],[a,d,z],col,mat)
}
// A few bespoke single-line letterforms let these signs work without a texture
// atlas. Paths use a 4×6 grid. Positive text direction is screen right.
const glyphs = {
  A:'002640 1232', B:'00063645443303 3342413000', C:'461605011040', D:'00063645413000',
  E:'46060040 0333', F:'460600 0333', G:'4616050110404323',
  H:'0006 0343 4046', I:'1610', L:'060040', N:'00064046', O:'103041453616050110',
  P:'00063645433303', R:'00063645443303 2340', S:'46160504133342413000',
  T:'0646 2620', U:'060110304146', V:'062046', W:'0601234146', Y:'062346 2320',
  0:'103041453616050110 0145', 1:'052620', 2:'0616364544130040', 3:'063645443323 3342413000',
  4:'3630 420226', 5:'4606033342413000', 6:'46160501103041423303', 7:'064610',
  8:'10304142331304051636454433130110', 9:'0010354544331304051636', ' ':''
}
function label(m,text,x,y,z,height,col,mat=0,dir=-1) {
  const s=height/6,r=.50
  let cursor=-[...text].reduce((a,c)=>a+(c==='I'?4:6.5),0)/2+1.25
  const p=(u,v)=>[x+dir*s*(cursor+u),y+s*(v-3),z]
  for(const c of text) {
    for(const run of glyphs[c].split(' ')) {
      for(let i=0;i<run.length-2;i+=2) {
        const a=+run[i],b=+run[i+1],u=+run[i+2],v=+run[i+3]
        const t=r/hypot(u-a,v-b),dx=t*(u-a),dy=t*(v-b),e=.6
        m.quad(p(a-e*dx+dy,b-e*dy-dx),p(u+e*dx+dy,v+e*dy-dx),
          p(u+e*dx-dy,v+e*dy+dx),p(a-e*dx-dy,b-e*dy+dx),col,mat)
      }
    }
    cursor+=c==='I'?4:6.5
  }
}

// A stepped sunset disc, repeated on municipal signs and the wheel hub.
function sunBadge(m,x,y,z,r,dir=-1) {
  const palette=[0xff4279,0xff4664,0xff6a45,0xff9a34,0xffc442,0xffe496,0xffe496]
  const h=t=>Math.sqrt(Math.max(0,1-t*t))
  const p=(t,i)=>[x+i*dir*r*h(t),y+t*r,z]
  for(let i=0;i<7;i++) {
    const a=-.975+i*.28,b=a+.225
    m.quad(p(a,-1),p(a,1),p(b,1),p(b,-1),palette[i],lit)
  }
}

// Cape lighthouse. Radius changes linearly along the three painted sections;
// four recessed windows follow the taper and stand proud of the wall.
function lighthouse(m,far) {
  const n=far?10:24
  const shaft=(a,b,r,s,c,mat=0,caps=false)=>post(m,0,0,a,b,r,c,mat,n,s,caps)
  shaft(-.18,.48,5.45,5.22,blueSteel,26,true)
  if(!far) {
    shaft(.46,.79,5.05,4.92,pearl,26,true)
    shaft(.745,.91,4.74,4.74,chalk,26,true)
  }
  shaft(far?.42:.89,3.8,4.19,3.8,deep,27,true)
  shaft(3.76,4.18,4,3.95,pearl,26,true)
  const r=y=>3.77-.074*(y-4.1)
  const bands=[4.1,8.35,12.55,16.75,20.95,24.5]
  for(let i=0;i<5;i++){
    const a=bands[i],b=bands[i+1]
    shaft(a,b,r(a),r(b),i%2?red:chalk,27)
  }
  if(!far) {
    shaft(1,1.34,4.31,4.27,iron,26,true)
    shaft(3.55,3.72,4.02,4,red,satin,true)
    shaft(23.86,24.18,2.38,2.44,red,satin,true)
    for(let i=0;i<5;i++){
      const y=6.2+i*4.2
      for(const sign of both){
        const pane=m.child()
        pane.box(0,0,0,.94,1.72,.24,i%2?chalk:iron)
        pane.box(0,0,-.125,.7,1.43,.04,0x45759a,glass)
        pane.box(0,.14,-.16,.71,.075,.035,alloy,metal)
        pane.box(0,.045,-.156,.052,1.42,.035,alloy,metal)
        pane.box(0,-.846,-.095,1.08,.17,.48,pearl)
        const a=i%2?PI*.5*sign:PI*(sign+1)*.5
        m.add(pane,[-r(y)*sin(a),y,-r(y)*cos(a)],[-.074,a,0])
      }
    }
    // Front stoop and recessed fanlight.
    m.box(0,1.98,-4.075,1.95,2.2,.26,pearl)
    cylinderZ(m,0,3,-4.23,-3.9,.97,16,pearl)
    cylinderZ(m,0,3,-4.26,-4.21,.73,16,deep)
    m.box(0,1.95,-4.218,1.48,2.14,.095,teal,satin)
    for(const i of both) m.box(i*.334,1.95,-4.28,.56,1.69,.035,0x116375,satin)
    m.box(.5,1.84,-4.33,.16,.12,.1,gold,metal)
    for(let i=0;i<5;i++) {
      const a=i*PI/4
      bar(m,[0,3,-4.29],[.7*cos(a),3+.7*sin(a),-4.29],.035,alloy)
    }
    for(let i=0;i<4;i++) m.box(0,.83-i*.127,-4.39-.287*i,2.37,.158,.32,chalk,26)
    for(const i of both) {
      m.box(i*1.52,3.06,-3.84,.32,.6,.35,iron)
      m.box(i*1.52,3.08,-3.98,.22,.35,.19,sun,lamp)
    }
    for(let i=0;i<12;i++) {
      const a=i*PI/6
      bar(m,[2.26*cos(a),23.62,2.26*sin(a)],[3.32*cos(a),25.25,3.32*sin(a)],.108,deep)
    }
  }
  shaft(24.4,25.08,2.34,3.16,pearl)
  shaft(25.05,25.45,3.61,3.61,deep,metal,true)
  shaft(25.415,26.8,2.23,2.18,red,satin,true)
  shaft(26.69,27.04,2.35,2.35,iron,metal,true)
  shaft(27.02,30.23,2.1,2.1,0xffd688,lit)
  shaft(30.2,30.6,2.66,2.66,deep,metal,true)
  shaft(30.59,32.24,2.55,.46,red,satin,true)
  shaft(32.19,32.78,.41,.35,deep,metal,true)
  shaft(32.74,35.65,.116,.061,iron,metal,true)
  if(!far) {
    ring(m,26.57,3.46,.096,.105,24,deep,metal)
    ring(m,26.0,3.46,.065,.076,24,deep,metal)
    ring(m,28.24,2.13,.14,.08,24,deep,metal)
    for(let i=0;i<12;i++) {
      const a=TAU*i/12
      bar(m,[3.46*cos(a),25.43,3.46*sin(a)],[3.46*cos(a),26.57,3.46*sin(a)],.066,iron)
      bar(m,[2.11*cos(a),26.99,2.11*sin(a)],[2.11*cos(a),30.25,2.11*sin(a)],.122,deep)
      bar(m,[2.54*cos(a),30.59,2.54*sin(a)],[.48*cos(a),32.25,.48*sin(a)],.05,0xbb3642)
    }
    m.ellipsoid([0,32.73,0],[.36,.41,.36],10,5,gold,metal)
    post(m,0,0,35.59,35.79,.125,red,lit)
  } else {
    for(let i=0;i<6;i++) {
      const a=TAU*i/6
      bar(m,[2.09*cos(a),27,2.09*sin(a)],[2.09*cos(a),30.25,2.09*sin(a)],.17,deep)
    }
  }
}

// The wheel's rear and front legs support the static badge. The rim rotates
// behind it. Pivots remain level by applying the orbit only to each pod's
// translation, so the cars hang upright at every wheel angle.
function wheelBase(m,far) {
  m.box(0,.41,0,22.94,.86,9.3,deep,26)
  m.box(0,.91,0,23,.19,9.32,pearl,26)
  m.box(0,27,0,1,1,8,iron)
  for(const s of both) {
    for(const side of both) {
      const x=side*9.1,z=s*3.47
      m.box(x,1.36,z,2.46,.73,2.06,blueSteel,26)
      m.tube([x,1.61,z],[0,27,s*2.88],.86,far?4:8,pearl,metal,.53,false)
      if(!far) {
        bar(m,[x,1.61,z+s*.793],[0,27,s*3.415],.136,side>0?pink:aqua,lamp)
        bar(m,[x-.15*side,2.05,z],[x*.45,14.4,z-.23*s],.2,deep)
        m.box(x,1.8,z,1.94,.23,1.87,deep)
        for(const y of [2.4,2.9])m.box(x-side*.366*(y-1.6),y,z+s*.8,1.15,.22,.15,flame,satin,0,0,side*.35)
      }
    }
    bar(m,[-6.65,8.62,s*3.31],[6.65,8.62,s*3.31],.32,blueSteel)
    m.box(0,8.53,s*3.65,10.36,2.16,.41,deep)
    if(!far) {
      // Ticket gates below the axle; the centre remains open to the pods.
      for(const q of both) {
        bar(m,[q*8.75,2.8,s*3.41],[q*4.34,8.62,s*3.31],.128,teal)
        bar(m,[q*4.34,2.8,s*3.41],[q*6.66,8.62,s*3.31],.128,teal)
        m.box(q*4.36,4.32,s*3.47,.31,6.65,.325,iron)
        m.box(q*6.43,2.26,s*3.4,2.86,2.64,1.83,aqua)
        m.box(q*6.43,2.55,s*4.333,2.42,1.277,.057,deep,glass)
        m.box(q*6.43,1.865,s*4.407,2.72,.123,.386,chalk)
        m.box(q*6.43,3.611,s*3.4,3.04,.23,2.072,peach,lamp)
        m.box(0,8.53+q*1.026,s*3.884,10.55,.14,.123,pink,lamp)
        sunBadge(m,4.39*q,8.53,s*3.881,.517,s)
      }
      label(m,'SOLARA',0,8.53,s*3.886,1.211,sun,lamp,s)
      m.box(0,1.95,s*4.417,9.85,.124,.131,teal,satin)
      for(let j=-4;j<=4;j++)m.box(1.047*j,1.475,s*4.417,.081,.955,.078,alloy,metal)
      m.box(0,.52,s*4.66,22.56,.19,.04,pink,lamp)
    }else print(m,0,8.53,s*3.87,8.04,.84,sun,lamp,s)
    cylinderZ(m,0,27,s*3.39,s*4.04,3.58,far?10:32,deep)
    if(!far) {
      hoop(m,0,27,s*4.06,3.45,.16,.076,40,aqua,lit)
      hoop(m,0,27,s*4.077,3.07,.062,.025,40,pink,lit)
      sunBadge(m,0,27,s*4.11,2.79,s)
    } else {
      cylinderZ(m,0,27,s*4.022,s*4.11,2.76,10,gold,lit)
    }
  }
}
function wheelRing(m,far) {
  const count=ride.count
  const p=(a,r,z)=>[cos(a)*r,sin(a)*r,z]
  const n=far?20:60
  const point=(a,r,delta,z)=>[r*cos(a)-delta*sin(a),r*sin(a)+delta*cos(a),z]
  for(const s of far?[0]:both) {
    const z=s*1.36
    hoop(m,0,0,z,23,far?.53:.3,far?.35:.18,n,peach,lamp,!far)
    if(!far){
      hoop(m,0,0,z,20.65,.24,.14,n,pearl)
      hoop(m,0,0,z,17.74,.117,.128,n,ice,lamp)
      hoop(m,0,0,z,5.5,.19,.162,n,pink,lamp)
    }
    for(let i=0;i<count;i++) {
      const a=TAU*i/count,da=TAU/count,c=ride.colors[i%ride.colors.length]
      if(far) {
        // Flat spokes are sufficient past the nearby pier.
        m.quad(point(a,1,-.068,0),point(a,1,.068,0),
          point(a,23,.115,0),point(a,23,-.115,0),i%2?pearl:c,lamp)
        continue
      }
      bar(m,p(a,.8,z),p(a,23,z),.125,pearl)
      bar(m,p(a+da*2,5.47,z),p(a,20.65,z),.071,alloy)
      bar(m,p(a-da*2,5.47,z),p(a,20.65,z),.071,alloy)
      bar(m,p(a,23,z),p(a+.5*da,20.62,z),.097,c,lamp)
      bar(m,p(a+da,23,z),p(a+.5*da,20.62,z),.097,c,lamp)
      // Tapered bands form a radial, multicoloured sunburst.
      const k=z+s*.126
      m.quad(point(a,5.65,-.27,k),point(a,5.65,.27,k),
        point(a,17.68,.04,k),point(a,17.68,-.04,k),c,lamp)
      for(let j=0;j<4;j++) {
        const a1=a+j*da*.25
        const u=.135-(j%2)*.035
        m.quad(point(a1,23-u,-u,k),point(a1,23-u,u,k),
          point(a1,23+u,u,k),point(a1,23+u,-u,k),j%2?sun:ice,lit)
      }
    }
  }
  if(!far) {
    cylinderZ(m,0,0,-1.7,1.7,1.9,12,teal,satin)
    for(let i=0;i<count;i++){
      const a=TAU*i/count
      bar(m,p(a,23,-1.46),p(a,23,1.46),.16,iron)
      bar(m,p(a,17.74,-1.39),p(a,17.74,1.39),.087,iron)
    }
  }
}
function pod(m,far,col=snow,mat=paint) {
  if(far) {
    m.box(0,-1.29,0,2.03,2.17,2.06,col,mat)
    for(const s of both) print(m,0,-1.3,s*1.038,1.92,.86,deep,glass,s)
    return
  }
  bar(m,[0,-.54,0],[0,.09,0],.18,iron)
  post(m,0,0,-.73,-.395,1.25,col,mat,8,.63,true)
  post(m,0,0,-.827,-.719,1.25,chalk,lamp,8,1.25,true)
  post(m,0,0,-1.722,-.815,1.07,0x29547a,glass,8)
  for(let i=0;i<8;i+=2) {
    const a=TAU*i/8
    bar(m,[1.077*cos(a),-1.72,1.077*sin(a)],[1.077*cos(a),-.81,1.077*sin(a)],.054,chalk)
  }
  post(m,0,0,-2.36,-1.72,.84,col,mat,8,1.16)
  post(m,0,0,-2.45,-2.34,.765,deep,0,8,.84)
}
function wheel(m,far) {
  wheelBase(m,far)
  const ring=m.child()
  wheelRing(ring,far)
  m.add(ring,ride.pivot)
  for(let i=0;i<ride.count;i++) {
    const a=TAU*i/ride.count
    const car=m.child()
    pod(car,far,ride.colors[i%ride.colors.length],satin)
    m.add(car,[ride.radius*cos(a),27+ride.radius*sin(a),0])
  }
}

// Mount Ventura observatory. A true paraboloid, with radial structure on the
// back and a feed at its focus. Outer diameter 32 m, sagitta 4.5 m.
function dish(m,far) {
  const n=far?12:32, f=16*16/18, rim=16
  const p=(a,r,h=0)=>[cos(a)*r,r*r/(4*f)+h,sin(a)*r]
  post(m,0,0,-.2,1.1,5.9,pearl,26,n,5.7)
  post(m,0,0,1.08,9.7,4.35,chalk,27,n,2.88)
  post(m,0,0,9.58,10.6,4.74,blueSteel,metal,n,4.74)
  post(m,0,0,10.58,11.3,3.8,red,satin,n)
  m.tube([-4.5,14.1,-.67],[4.5,14.1,-.67],1.32,far?6:14,iron,metal)
  for(const s of both) {
    m.box(s*3.1,12.77,-.32,1.23,3.81,2.55,pearl,metal)
    if(!far) {
      m.tube([s*4.4,14.1,-.67],[s*4.74,14.1,-.67],.78,10,gold,satin)
      for(let j=0;j<4;j++)m.box(s*3.737,11.62+j*.33,-.32,.066,.173,1.93,blueSteel)
    }
  }
  if(!far) {
    // Perimeter service catwalk, louvres and weatherproof blue hatch.
    ring(m,11.6,4.61,.083,.086,n,red,satin)
    for(let i=0;i<16;i++){
      const a=i*TAU/16
      post(m,cos(a)*4.6,sin(a)*4.6,10.52,11.6,.062,iron,metal,4,.065,false)
    }
    for(let i=0;i<6;i++) {
      const wall=m.child()
      if(!i) {
        wall.box(0,0,0,2.33,2.89,.36,alloy)
        wall.box(0,.01,-.21,2.03,2.69,.06,teal)
        wall.box(0,.01,-.255,.064,2.65,.04,iron)
        wall.box(0,1.5,-.35,2.61,.12,1.04,blueSteel)
      } else {
        wall.box(0,0,0,2.15,1.55,.44,iron)
        for(let j=0;j<6;j++)wall.box(0,.55-j*.216,-.26,2.01,.108,.13,alloy)
      }
      const a=i*TAU/6
      m.add(wall,[-sin(a)*4.1,2.48,-cos(a)*4.1],[-.17,a,0])
    }
  }
  const bowl=m.child(), steps=far?2:6
  for(let i=0;i<n;i++) {
    const a=TAU*i/n,b=TAU*(i+1)/n
    for(let j=0;j<steps;j++) {
      const u=rim*j/steps,v=rim*(j+1)/steps
      const color=[snow,0xe5edf6,0xe1e6e8,0xfffcf4][(Math.floor(i/2)+j)%4]
      if(j===0)bowl.tri(p(0,0),p(b,v),p(a,v),color)
      else bowl.quad(p(a,u),p(b,u),p(b,v),p(a,v),color)
      if(!far && j) bar(bowl,p(a,u,-.03),p(a,v,-.03),.044,blueSteel)
    }
    bowl.quad(p(a,rim,-.39),p(a,rim),p(b,rim),p(b,rim,-.39),far?blueSteel:alloy,metal)
    if(!far && !(i%2)){
      bar(bowl,p(a,2,-1.7),p(a,9,-1.65),.155,iron)
      bar(bowl,p(a,9,-1.65),p(a,16,-.32),.132,blueSteel)
      bar(bowl,p(a,9,-1.65),p(a,9,-.08),.105,blueSteel)
      bar(bowl,p(a,9,-1.65),p(a+TAU/16,9,-1.65),.089,blueSteel)
      bar(bowl,p(a,9,-1.65),p(a+TAU/16,16,-.32),.084,alloy)
    }
  }
  for(let i=0;i<4;i++) {
    const a=TAU*i/4+PI/4
    bar(bowl,p(a,12.5),[.57*cos(a),f,.57*sin(a)],.133,blueSteel)
    if(!far)bar(bowl,p(a+.23,12.5),[.57*cos(a),f,.57*sin(a)],.098,alloy)
  }
  post(bowl,0,0,-1.7,.3,2.69,iron,metal,far?6:16,1.55)
  post(bowl,0,0,f-1.6,f+.3,1.31,gold,satin,far?6:12,.69)
  if(!far)post(bowl,0,0,f+.3,f+1.04,.68,red,satin,10,.65)
  m.add(bowl,[0,15.6,-1.98],[-.74,0,0])
}

function turbineBase(m,far) {
  const n=far?6:16
  post(m,0,0,-.2,.6,2.74,pearl,26,n)
  post(m,0,0,.54,48.95,2.02,snow,0,n,1.024,false)
  m.box(0,49,.33,2.65,2.56,6.35,pearl)
  if(far)return
  post(m,0,0,.49,1.34,2.15,blueSteel,metal,n)
  post(m,0,0,3.86,4.65,2.024,aqua,satin,n,2)
  post(m,0,0,45.55,46.6,1.127,red,satin,n,1.107)
  m.box(0,1.98,-1.98,1.24,2.84,.22,deep)
  m.box(0,1.98,-2.1,1.04,2.68,.04,teal,satin)
  for(let i=0;i<4;i++)m.box(0,2.5+.132*i,-2.134,.76,.072,.036,blueSteel)
  m.box(0,49,3.4,2.1,1.97,.94,blueSteel)
  m.box(0,50.34,1.45,1.42,.39,2.28,snow)
  for(const s of both){
    m.box(s*1.35,49.12,-.25,.13,.35,5.21,aqua,satin)
    for(let i=0;i<5;i++)m.box(s*1.35,49.01,2.25+i*.224,.09,1.49,.136,iron)
  }
  post(m,0,2.46,50.34,51.25,.173,iron,metal)
  post(m,0,2.46,51.18,51.59,.204,red,lit)
}
function turbineRotor(m,far) {
  cylinderZ(m,0,0,-1.84,.15,.55,far?7:16,snow,0,1.61)
  cylinderZ(m,0,0,-.019,1.18,1.6,far?7:16,alloy,metal,1.13)
  if(!far)cylinderZ(m,0,0,-1.93,-1.8,.47,12,red,satin,.63)
  for(let i=0;i<3;i++) {
    const b=m.child()
    // Radius, tangential sweep, chord, relative pitch.
    const sections=far?[[1,0,1.2,0],[5.3,-.48,2.32,0],[20.7,.15,.74,0],[24,.52,.24,0]]:
      [[1,0,1.2,.46],[2.3,-.044,1.22,.44],[5.3,-.48,2.32,.4],[9.1,-.38,1.97,.32],
       [15,-.11,1.26,.24],[20.7,.15,.74,.1],[23,.3,.49,.08],[24,.52,.14,.05]]
    const p=([r,x,w,v],j,t=0)=>[x+j*w,r,-v*j*w+t*w]
    for(let j=1;j<sections.length;j++) {
      const a=sections[j-1],u=sections[j],c=a[0]>=20.7?red:chalk
      b.quad(p(a,-.5),p(a,.5),p(u,.5),p(u,-.5),c)
      if(!far) {
        b.quad(p(a,-.5),p(a,.16,-.127),p(u,.16,-.127),p(u,-.5),c)
        b.quad(p(a,.16,-.127),p(a,.5),p(u,.5),p(u,.16,-.127),c)
      }
    }
    m.add(b,[0,0,0],[0,0,TAU*i/3])
  }
}
function turbine(m,far) {
  turbineBase(m,far)
  const rotor=m.child()
  turbineRotor(rotor,far)
  m.add(rotor,nacelle.pivot)
}

function crane(m,far) {
  const steel=0xba432b, signal=0xff6330
  // Rails set back 10 m from the quay leave the boom projecting over the ship.
  for(const s of both) {
    for(const t of both) {
      const x=s*7.7,z=t*7.1
      m.box(x,.92,z,2.58,1.84,4.4,iron,metal)
      m.box(x,2.13,z,2.31,.65,4.36,gold,satin)
      bar(m,[x,2.32,z],[s*4.15,20.72,z],1.38,signal,satin)
      if(!far){
        for(let i=0;i<4;i++)m.box(x+s*1.18,2.13,z-1.48+i*.996,.06,.65,.38,deep,0,.46)
        for(let i=0;i<3;i++)m.tube([x+s*1.2,.74,z-1.4+i*1.4],[x+s*1.42,.74,z-1.4+i*1.4],.65,10,black,10)
        bar(m,[x-s*.64,2.38,z],[s*3.61,20.76,z],.41,steel)
        bar(m,[x,3.1,z],[s*5.2,11.6,-z],.39,steel)
      }
    }
    bar(m,[s*7.39,3.78,7.58],[s*7.39,3.78,-7.58],.77,flame,satin)
    bar(m,[s*5.79,11.55,7.4],[s*5.79,11.55,-7.4],.66,flame,satin)
    m.box(s*3.6,21.08,-11.06,1.29,1.41,55.78,signal,satin)
    m.box(s*3.6,23.73,-11.06,.81,.76,55.78,chalk)
    for(const t of both)bar(m,[s*3.6,22.26,t*7.1],[s*3.6,41.8,-2.2],.87,signal,satin)
    for(const z of [-38.4,-20.4,15.2])bar(m,[s*3.6,41.56,-2.2],[s*3.6,24,z],.13,deep)
    if(!far) {
      // Triple height truss ties and safety rail.
      const bins=18,len=54.97/bins
      for(let i=0;i<bins;i++) {
        const a=-38.62+len*i
        bar(m,[s*3.6,21.5,a],[s*3.6,23.5,a+len*.5],.26,flame)
        bar(m,[s*3.6,23.5,a+len*.5],[s*3.6,21.5,a+len],.26,flame)
        bar(m,[s*4.05,23.65,a],[s*4.05,25.13,a],.052,iron)
      }
      bar(m,[s*4.05,25.13,-38.62],[s*4.05,25.13,16.35],.075,gold)
      bar(m,[s*3.6,32.61,-4.47],[s*3.6,32.61,1.94],.42,flame)
      bar(m,[s*3.6,25.79,-6.04],[s*3.6,32.61,1.94],.28,flame)
      m.box(s*3.6,42.18,-2.2,.33,.84,.33,red,lit)
    }
  }
  for(const z of [-38.4,-22,-7.1,7.1,15.5])m.box(0,21.21,z,8.48,1.46,1.42,flame,satin)
  for(const z of [-7.1,7.1])m.box(0,17.92,z,9.73,1.39,1.68,signal,satin)
  m.box(0,41.49,-2.2,8.39,1.03,1.1,flame,satin)
  // Tail machinery, trolley and control cab.
  m.box(0,24.01,11.78,6.66,5.8,8.96,chalk)
  m.box(0,26.8,11.75,7.21,.65,9.39,steel)
  m.box(0,20.21,-22,7.51,1.95,3.07,gold,satin)
  m.box(4.64,19.36,-22,2.76,3.46,3.39,chalk)
  m.box(4.64,19.35,-22,2.81,2.01,3.44,0x236786,glass)
  m.box(0,11.04,-22,12.32,1.24,2.42,gold,satin)
  for(const s of both) {
    for(const t of both)
      bar(m,[s*2.88,19.74,-22+t*1.25],[s*5.68,11.41,-22+t*.94],.073,deep)
    if(!far) {
      bar(m,[s*1.42,19.74,-22],[s*3.02,11.61,-22],.073,deep)
      m.box(s*5.82,10.24,-22,.48,.56,2.51,iron,metal)
      for(let j=0;j<6;j++)m.box(s*3.38,24.89,8.76+j*1.13,.14,1.17,.82,blueSteel)
      m.box(s*3.41,23.64,11.56,.156,.52,8.4,flame,satin)
    }
  }
  if(!far){
    for(let i=0;i<11;i++)m.box(-5.28+i*1.056,11.04,-23.24,.52,1.24,.091,black,0,0,0,-.52)
    m.box(4.64,21.11,-22,3.41,.4,3.73,signal)
    m.box(4.64,17.57,-22,2.92,.17,3.49,deep)
    for(const s of both) {
      bar(m,[3.19,18.3,-22+s*1.72],[6.06,18.3,-22+s*1.72],.081,chalk)
      bar(m,[4.59,18.28,-22+s*1.75],[4.59,20.47,-22+s*1.75],.071,chalk)
    }
    label(m,'07',0,24.34,16.318,2.59,deep,0,1)
  }
}

// Stations are [longitudinal position, half beam, sheer]. Each strake gives
// [height, beam multiplier, colour, optional finish]. A shared profile keeps
// the gunwale and waterline continuous, including at the flared bow.
function hull(m,stations,strakes,deck) {
  function pt([z,x,h],[y,w],s) { return [s*x*w,y+h,z] }
  for(let i=1;i<stations.length;i++) {
    const a=stations[i-1],b=stations[i],top=strakes[0]
    m.quad(pt(a,top,-1),pt(b,top,-1),pt(b,top,1),pt(a,top,1),deck)
    for(let j=1;j<strakes.length;j++){
      const u=strakes[j-1],v=strakes[j]
      for(const s of both) {
        const seam=[pt(a,u,s),pt(b,u,s),pt(b,v,s),pt(a,v,s)]
        if(s<0)seam.reverse()
        m.quad(...seam,u[2],u[3]||0)
      }
      if(i===1)m.quad(pt(a,u,-1),pt(a,u,1),pt(a,v,1),pt(a,v,-1),u[2],u[3]||0)
      if(i===stations.length-1)m.quad(pt(b,u,1),pt(b,u,-1),pt(b,v,-1),pt(b,v,1),u[2],u[3]||0)
    }
  }
}

function sailboat(m,far) {
  const shape=[[-6.12,.071,.32],[-4,.92,.16],[-1.4,1.56,0],[1.68,1.84,0],[4.4,1.73,0],[5.87,1.42,.09]]
  hull(m,shape,far?[[.97,1,chalk],[-.8,.72]]:
    [[.97,1,cedar],[.9,1,deep,satin],[.68,.993,snow,satin],[.19,.95,cobalt],[-.05,.86,red],[-.83,.56]],pine)
  m.box(0,1.17,.23,2.4,.51,4.52,chalk)
  m.box(0,1.58,.23,2.19,.32,4.16,0x184062,glass)
  m.box(0,1.78,.23,2.37,.14,4.28,snow)
  bar(m,[0,1.03,-.94],[0,14.24,-.94],.083,pearl,metal,far?4:8)
  bar(m,[0,2.42,-.94],[.38,2.42,4.54],.089,blueSteel)
  bar(m,[0,14.12,-.94],[0,1.23,-6.03],.024,deep)
  bar(m,[0,14.12,-.94],[0,1.08,5.73],.024,deep)
  // Two cambered sails, with a bias-cut stripe bank on the mainsail.
  for(const s of both) {
    const foot=s>0?2.54:1.75,head=s>0?13.85:12.45
    const bands=far?[0,.22,1]:[0,.045,.112,.167,.235,.32,.49,.695,.835,1]
    const n=far?1:4
    function p(u,v) {
      const camber=(s>0?1.12:1.51)*Math.sin(PI*u)
      const reach=s>0?5.27:4.71
      return [(camber+.37*u)*(1-v),foot+(head-foot)*v,-.94+s*(.1+u*reach*(1-v))]
    }
    for(let j=1;j<bands.length;j++){
      const a=bands[j-1],b=bands[j]
      const c=far?(j===1?(s>0?flame:aqua):chalk):
        (s>0?[deep,pink,flame,gold,butter]:[deep,cobalt,teal,aqua,ice])[j-1]||(s>0?chalk:snow)
      for(let i=0;i<n;i++) {
        const u=i/n,v=(i+1)/n
        if(b===1)m.tri(p(u,a),p(v,a),p(v,b),c,11)
        else m.quad(p(u,a),p(v,a),p(v,b),p(u,b),c,11)
      }
    }
  }
  if(far)return
  m.tri([0,14.29,-.94],[.23,14.09,.47],[0,13.87,-.94],red,31,[[0,0],[1,.5],[0,1]])
  for(const s of both) {
    for(let j=1;j<shape.length;j++) {
      const [z0,x0,h0]=shape[j-1],[z1,x1,h1]=shape[j]
      bar(m,[s*x0*.978,1.45+h0,z0],[s*x1*.978,1.45+h1,z1],.026,alloy,metal)
      bar(m,[s*x1*.978,.93+h1,z1],[s*x1*.978,1.45+h1,z1],.033,alloy,metal)
    }
    bar(m,[s*1.6,1.02,1],[0,12.08,-.94],.016,alloy)
    m.box(s*1.12,1.18,3.98,.49,.48,2.5,chalk)
    m.box(s*1.12,1.44,3.98,.52,.094,2.46,0x239395,11)
    for(let k=0;k<4;k++)m.box(s*1.112,1.6,-1.47+k*1.06,.062,.36,.065,pearl)
    for(let j=0;j<3;j++)m.box(s*1.19,1.23,-1.27+j*1.33,.105,.174,.67,deep,glass)
    post(m,s*1.42,2.97,.94,1.23,.113,alloy,metal)
  }
  m.box(0,1.12,4,.27,.68,.3,iron)
  hoop(m,0,1.62,4.1,.37,.056,.075,12,cedar)
  hoop(m,.63,1.42,5.74,.35,.15,.115,12,flame)
  m.box(0,1.48,2.48,.78,1.04,.086,deep)
  m.box(0,1.93,-1.14,1.12,.176,.92,sky,glass)
  m.box(0,1.5,-5.95,.22,.21,.23,red,lamp)
}

function cargo(m,far) {
  const stations=[[-52.8,.34,1.11],[-48,4.67,.43],[-38,8.64,.15],[-32,9.81,0],[38,9.81,0],[47,9.17,0],[52.4,7.1,0]]
  hull(m,stations,far?[[6.68,1,deep],[.69,.955,red],[-2,.87]]:
    [[6.68,1,pearl],[6.22,1,deep],[1.21,.981,0xb83c35],[-.08,.955,red],[-3.4,.75]],blueSteel)
  const palette=[0xff712d,0xc33d47,0x18a2a3,0x275993,0xecc067,0x61b8c5,0xa0b2bd]
  for(let i=0;i<5;i++){
    const z=-28.18+i*12.69
    for(let j=0;j<(far?3:7);j++) {
      const count=2+((i*73+j*37)%5>1?1:0)
      const x=far?(j-1)*5.76:(j-3)*2.475
      const color=palette[(i*9+j*17)%7]
      if(far) m.box(x,6.65+count*1.26,z,5.7,count*2.52,12.14,color)
      else for(let h=0;h<count;h++) {
        m.box(x,7.95+h*2.58,z,2.43,2.55,12.15,palette[(i*9+j*17+h*4)%7])
        if(j===0||j===6) {
          const s=j===0?-1:1
          // Shallow pressed side ribs read even when the vessel is offshore.
          for(let k=0;k<12;k++) {
            const l=z-5.67+k*.993
            m.quad([x+1.23*s,6.81+2.58*h,l],[x+1.23*s,9.07+2.58*h,l],
              [x+1.29*s,9.07+2.58*h,l+.24],[x+1.29*s,6.81+2.58*h,l+.24],
              palette[(i*9+j*17+h*4)%7])
          }
        }
      }
    }
  }
  // Bridge, funnel, radar and forward windlass.
  m.box(0,10.94,36,13.18,8.72,10.75,chalk)
  m.box(0,15.46,34.43,19.77,1.07,8.4,pearl)
  m.box(0,16.91,34.46,18.48,2.2,7.94,chalk)
  m.box(0,17.13,34.43,18.58,1.26,8.08,deep,glass)
  m.box(0,18.13,34.43,19.65,.55,8.79,snow)
  m.box(0,12.85,44.76,4.62,12.87,5.38,flame,0,-.093)
  m.box(0,18.84,44.19,4.7,1.89,5.42,deep,0,-.093)
  post(m,0,33.8,18.1,23.32,.37,pearl,metal,far?4:8,.154)
  m.box(0,23.1,33.8,4.19,.37,.51,snow)
  post(m,0,-43.1,6.64,13.19,.29,chalk,metal,far?4:8,.147)
  if(far)return
  for(let i=0;i<3;i++) {
    for(let j=0;j<9;j++)print(m,-5.39+j*1.35,8.24+2.53*i,30.612,.76,1.03,deep,glass)
    for(const s of both){
      for(let j=0;j<4;j++)m.box(6.6*s,8.24+2.53*i,32.33+j*2.28,.074,1.03,1.14,deep,glass)
      m.box(6.67*s,9.2+2.53*i,35.88,.97,.22,10.6,alloy)
    }
  }
  for(const s of both){
    m.box(s*9.63,7.44,2.067,.09,.13,67.43,chalk)
    for(let i=0;i<=12;i++) {
      const z=-31.61+5.61*i
      bar(m,[s*9.64,6.61,z],[s*9.64,7.46,z],.07,chalk)
    }
    m.ellipsoid([s*7.84,11.02,36],[1.1,1.1,3.53],8,5,flame,satin)
    for(const t of both) {
      bar(m,[s*6.34,12.3,36+t*2.15],[s*8.46,12.3,36+t*2.15],.165,alloy,metal)
      bar(m,[s*8.46,12.3,36+t*2.15],[s*8.46,10.8,36+t*2.15],.086,iron)
    }
    m.box(s*3.86,7.46,-40.7,3.3,1.65,4.67,iron)
    post(m,s*4.44,34.77,18.27,20.07,.158,alloy,metal)
    m.ellipsoid([s*4.44,20.37,34.77],[.7,.7,.7],8,4,snow)
    post(m,s*9.28,30.74,18.25,18.76,.203,s<0?red:ice,lit)
    for(let i=0;i<8;i++)m.box(s*9.29,17.14,30.69+i, .126,1.31,.1,chalk)
  }
  for(let j=0;j<14;j++)m.box(-8.98+j*1.38,17.12,30.36,.137,1.34,.102,chalk)
  label(m,'SOLARA',0,4.41,52.437,1.58,chalk,0,1)
  m.tri([0,22.94,33.8],[.59,22.52,38.17],[0,21.21,33.8],gold,31,[[0,0],[1,.5],[0,1]])
}

function lifeguard(m,far) {
  // Timber supports and a look-out over the water. Front stair stays clear of
  // the rescue board and opens in a gap in the handrail.
  for(const s of both) {
    for(const t of both) m.box(s*1.94,1.08,t*1.48,.24,2.38,.24,cedar)
    if(!far) {
      bar(m,[-1.96,.14,1.48*s],[1.96,2.12,1.48*s],.105,pine)
      bar(m,[1.96,.14,1.48*s],[-1.96,2.12,1.48*s],.105,pine)
      bar(m,[1.94*s,.19,-1.59],[1.94*s,2.15,1.59],.092,pine)
    }
  }
  m.box(0,2.19,0,5.51,.23,4.14,pine)
  m.box(0,2.36,0,5.56,.16,4.17,chalk)
  m.box(-.14,3.04,.45,4.02,1.31,2.52,aqua,satin)
  m.box(-.14,4.24,.45,3.93,1.27,2.46,0x296084,glass)
  m.box(-.14,4.97,.45,4.55,.25,3.08,chalk)
  m.box(-.14,5.17,.45,4.91,.2,3.53,red,satin)
  m.box(.04,3.08,-.866,1.55,1.06,.14,chalk)
  print(m,.04,3.08,-.944,.82,.238,red)
  print(m,.04,3.08,-.945,.238,.82,red)
  if(far) {
    m.box(1.55,1.16,-3.32,1.28,.19,3.56,pine,0,-.726)
    return
  }
  for(const s of both) {
    m.box(2.69*s,3.32,0,.097,.115,4.08,red,satin)
    for(const z of [-1.97,-.59,.53,1.97])m.box(s*2.69,2.84,z,.073,.99,.073,chalk)
    for(const x of [-2.115,-1.13,-.09,.94,1.84])m.box(x,4.23,.45+s*1.207,.091,1.32,.091,chalk)
    for(const z of [-.51,.45,1.41])m.box(-.14+1.94*s,4.23,z,.09,1.29,.108,chalk)
    m.box(-.14+1.94*s,4.85,.45,.32,.117,2.79,pearl)
    bar(m,[1.55+s*.6,.08,-4.59],[1.55+s*.6,2.33,-2.05],.083,cedar)
    bar(m,[1.55+s*.614,.89,-4.59],[1.55+s*.614,3.32,-1.987],.059,red)
    for(const t of [0,.5,1])bar(m,[1.55+s*.614,.07+t*2.32,-4.59+2.598*t],[1.55+s*.614,.89+t*2.44,-4.59+2.598*t],.04,chalk)
  }
  m.box(-.88,3.32,-2,3.66,.115,.097,red,satin)
  m.box(2.43,3.32,-2,.54,.115,.097,red,satin)
  for(const x of [-1.7,-.85,.02,.94,2.16])m.box(x,2.84,-2,.073,.99,.073,chalk)
  for(let i=0;i<11;i++)m.box(1.55,.154+i*.219,-4.574+i*.242,1.315,.096,.261,pine)
  m.box(-.14,3.69,.45,4.21,.089,2.71,chalk)
  m.box(-.96,4.09,1.72,.92,2.08,.14,teal)
  // Bright rescue board, ring and station number.
  m.ellipsoid([-2.14,3.77,-2.16],[.317,1.51,.089],10,7,gold,satin,0,0,-.18)
  m.box(-2.14,3.77,-2.245,.071,2.38,.04,red,satin,0,0,-.18)
  hoop(m,-1.21,2.99,-2.126,.367,.161,.14,16,flame,satin)
  for(const q of both) {
    print(m,-1.21+.368*q,2.99,-2.205,.161,.119,chalk)
    print(m,-1.21,2.99+.368*q,-2.205,.117,.161,chalk)
  }
  print(m,1.267,3.08,-.815,.816,.641,teal)
  label(m,'05',1.267,3.08,-.824,.366,chalk)
  post(m,-1.83,.77,5.15,7.44,.05,pearl,metal,6)
  m.quad([-1.83,6.51,.77],[-.65,6.47,1.07],[-.65,7.26,1.07],[-1.83,7.31,.77],gold,31)
}

function deckchair(m,x,far) {
  m.box(x,.309,-.37,.7,.077,1.27,chalk,11)
  m.box(x,.658,.577,.7,.077,.95,chalk,11,-.83)
  if(far) {
    for(const z of [-.584,.114])m.quad([x-.31,0,z],[x+.31,0,z],[x+.31,.31,z],[x-.31,.31,z],blueSteel)
    return
  }
  for(const s of both) {
    m.box(x+s*.36,.307,-.366,.05,.069,1.31,cedar)
    m.box(x+s*.36,.654,.576,.052,.069,.967,cedar,0,-.83)
    for(const side of both)bar(m,[x+s*.345,.03,.24*side-.25],[x+s*.345,.305,-.24*side-.25],.044,blueSteel)
    m.box(x+s*.176,.351,-.37,.068,.018,1.27,snow,paint)
    m.box(x+s*.176,.684,.546,.068,.018,.95,snow,paint,-.83)
  }
  m.box(x,.892,.709,.55,.127,.21,pearl,11,-.83)
}
function parasol(m,far) {
  const count=far?8:16
  const p=(a,r,y)=>[cos(a)*r,y,sin(a)*r]
  post(m,0,0,-.028,2.669,.043,cedar,0,far?4:8)
  for(let i=0;i<count;i++) {
    const a=TAU*i/count,b=TAU*(i+1)/count
    const mat=(far?i:Math.floor(i/2))%2?paint:11
    const c=mat===paint?snow:chalk
    if(far) {
      m.tri(p(0,0,2.63),p(b,1.57,2.02),p(a,1.57,2.02),c,mat)
    }else{
      const k=i%2?.035:0,q=i%2?0:.035
      m.tri(p(0,0,2.625),p(b,.88,2.413),p(a,.88,2.413),c,mat)
      m.quad(p(a,.88,2.413),p(b,.88,2.413),p(b,1.58,2.025-q),p(a,1.58,2.025-k),c,mat)
      m.quad(p(a,1.58,2.025-k),p(b,1.58,2.025-q),p(b,1.574,1.895-2*q),p(a,1.574,1.895-2*k),c,mat)
      if(i%2===0)bar(m,p(0,0,2.027),p(a,.977,2.344),.023,pine)
    }
  }
  for(const s of both)deckchair(m,s*.937,far)
  if(!far) {
    post(m,0,0,2.587,2.732,.114,pearl,satin,8,.058)
    m.box(0,.188,-.89,.508,.376,.39,flame,satin)
    m.box(0,.39,-.89,.53,.085,.418,snow)
    m.box(0,.27,-1.097,.105,.174,.046,alloy,metal)
    m.box(.439,.197,.915,.36,.33,.41,gold,11)
  }
}

function fountain(m,far) {
  const n=far?12:32
  post(m,0,0,-.145,.205,5.16,pearl,26,n)
  post(m,0,0,.18,.362,4.84,chalk,26,n)
  ring(m,.545,4.45,.495,.443,n,0x328893,29)
  if(!far)ring(m,.805,4.45,.121,.55,n,chalk,26)
  // Water surface, octagonal pedestal and the gold "daybreak" sculpture.
  post(m,0,0,.379,.657,4.31,sky,30,n)
  post(m,0,0,.583,1.15,1.73,deep,0,far?6:12,1.32)
  post(m,0,0,1.13,1.38,1.4,gold,metal,far?6:12,1.4)
  post(m,0,0,1.35,1.78,1.28,teal,satin,far?6:12,1.09)
  post(m,0,0,1.74,2.02,1.13,pearl,0,far?6:12,1.15)
  post(m,0,0,1.92,4.52,.263,gold,metal,far?5:10,.134,false)
  for(const s of both) {
    const a=s*.52
    m.box(a,3.1,0,.39,2.77,.56,gold,metal,0,0,-s*.411)
    m.box(s*.36,2.66,0,.25,1.75,1.07,0xf5bd5f,metal,0,0,-s*.268)
    if(!far) {
      m.box(s*1.04,3.51,0,.27,3.33,.344,gold,metal,0,0,-s*.441)
      m.box(s*1.366,3.63,0,.132,3.69,.206,butter,metal,0,0,-s*.509)
    }
  }
  m.ellipsoid([0,5.12,0],[.93,.93,.93],far?7:16,far?4:9,peach,metal)
  if(far)return
  post(m,0,0,4.05,4.445,.171,butter,metal,10,.569)
  hoop(m,0,5.12,0,1.07,.112,.156,24,butter,lamp)
  for(let j=0;j<12;j++) {
    const a=j*TAU/12
    const p=t=>[(1.91+t*2.22)*cos(a),.606+6.84*t*(1-t), (1.91+t*2.22)*sin(a)]
    post(m,1.91*cos(a),1.91*sin(a),.49,.829,.119,alloy,metal,6,.086)
    for(let i=0;i<8;i++){
      const u=i/8,v=(i+1)/8
      m.tube(p(u),p(v),.063-.031*u,4,i%2?0x66d4e4:0x84ebf8,lamp,.063-.031*v,false)
    }
    const tip=p(1)
    post(m,tip[0],tip[2],.631,.689,.175,ice,lamp,6,.233)
  }
}

function awning(m,x,y,z,w,d,n,col,mat=0) {
  for(let i=0;i<n;i++) {
    const x0=x-w*.5+w*i/n,x1=x-w*.5+w*(i+1)/n
    const c=i%2?chalk:col,t=i%2?11:mat
    m.quad([x0,y,z],[x1,y,z],[x1,y+.44,z+d],[x0,y+.44,z+d],c,t)
    m.quad([x0,y,z],[x1,y,z],[x1,y-.146,z],[x0,y-.146,z],c,t)
    m.tri([x0,y-.146,z],[x1,y-.146,z],[(x0+x1)/2,y-.207,z],c,t)
  }
}
function serviceDoor(m,z) {
  m.box(.736,1.351,z,1.254,2.526,.113,pearl)
  m.box(.736,1.326,z+.064,1.054,2.46,.068,teal,satin)
  m.box(.736,1.909,z+.104,.864,.819,.043,deep,glass)
  m.box(1.065,1.224,z+.164,.262,.074,.091,alloy,metal)
  m.box(-.812,.72,z,.927,.728,.119,iron)
  for(let i=0;i<5;i++)m.box(-.812,.468+.126*i,z+.079,.836,.066,.074,alloy)
  print(m,-.811,1.817,z+.067,1.09,1.186,deep,0,1)
  sunBadge(m,-.811,1.966,z+.076,.33,1)
  label(m,'BAY',-.811,1.484,z+.081,.203,chalk,0,1)
}
function kiosk(m,far) {
  m.box(0,.1,0,4,.21,2.93,blueSteel)
  m.box(0,.69,0,3.721,1.11,2.592,teal,satin)
  m.box(0,1.225,-.16,3.953,.129,3.07,chalk)
  m.box(0,1.91,.62,3.61,1.34,1.41,0x254058,glass)
  m.box(0,2.837,0,3.91,.697,2.817,aqua,satin)
  m.box(0,3.242,0,4.29,.18,3.08,chalk)
  for(const s of both)for(const t of both)m.box(1.79*s,1.9,1.23*t,.109,1.33,.128,chalk)
  // Rooftop double scoop.
  post(m,0,.21,3.29,4.273,.106,pine,0,far?6:12,.411)
  m.ellipsoid([0,4.36,.21],[.47,.404,.46],far?6:10,far?3:6,pink,satin)
  if(far) {
    m.box(0,2.45,-1.215,4.18,.1,1.41,red,0,-.33)
    return
  }
  m.ellipsoid([-.036,4.745,.173],[.355,.314,.354],10,6,chalk,satin)
  post(m,0,.21,4.103,4.171,.419,0xf8c782,satin,12,.426)
  for(let i=0;i<9;i++){
    const a=TAU*i/9
    bar(m,[.146*cos(a),3.42,.21+.146*sin(a)],[.391*cos(a+.266),4.15,.21+.391*sin(a+.266)],.026,pine)
  }
  awning(m,0,2.267,-1.837,4.124,1.322,13,red)
  for(const s of both){
    bar(m,[1.8*s,1.942,-1.21],[1.8*s,2.29,-1.819],.028,iron)
    m.box(s*1.46,1.897,-.231,.51,1.079,.096,cedar)
    for(let i=0;i<5;i++)print(m,s*1.455,2.273-i*.182,-.287,.367,.067,i===0?butter:chalk)
    m.box(1.59*s,1.481,-1.32,.173,.398,.171,s>0?red:aqua)
    m.box(1.59*s,1.717,-1.32,.114,.072,.113,chalk)
    m.box(1.866*s,.677,0,.048,.563,2.397,aqua)
  }
  serviceDoor(m,1.334)
  m.box(0,2.898,-1.439,2.756,.709,.131,deep)
  label(m,'ICE',0,2.895,-1.513,.404,ice,lit)
  for(const s of both)print(m,s*1.013,2.897,-1.513,.373,.077,pink,lit)
  m.box(0,2.455,-.74,2.43,.11,.342,sun,lamp)
  m.box(0,.633,-1.315,3.55,.637,.048,aqua)
  for(let i=0;i<9;i++)print(m,(i-4)*.36,.632,-1.342,.105,.541,chalk)
  m.box(0,1.593,-.846,1.93,.591,.84,0x2d8192,glass)
  m.box(0,1.904,-.846,1.993,.063,.87,pearl)
  for(let i=0;i<6;i++) m.box((i-2.5)*.298,1.494,-1.27,.262,.245,.042,[pink,gold,chalk,ice,red,peach][i])
  m.box(-1.3,1.402,-1.33,.362,.258,.356,iron)
  print(m,-1.3,1.412,-1.525,.275,.125,ice,lit)
}

function pump(m,x,z,far,num) {
  m.box(x,.656,z,.782,1.04,1.16,red,satin)
  m.box(x,1.56,z,.753,.84,1.201,chalk)
  m.box(x,2.025,z,.886,.201,1.325,flame,satin)
  if(far)return
  m.box(x,.272,z,.838,.214,1.29,deep)
  m.box(x,1.152,z,.826,.14,1.285,deep)
  for(const s of both) {
    m.box(x+s*.392,1.677,z,.041,.44,1.062,iron)
    m.box(x+s*.417,1.724,z-.081,.024,.218,.588,ice,lamp)
    for(let i=0;i<3;i++)m.box(x+s*.415,1.34,z+(i-1)*.233,.041,.137,.157,[teal,flame,gold][i])
    m.box(x+s*.395,.606,z,.042,.127,.796,chalk)
    m.box(x+s*.234,1.017,z+s*.618,.187,.442,.117,deep)
    m.box(x+s*.241,1.071,z+s*.682,.099,.31,.096,teal,satin,.163*s)
    // Fuel line loops over the end of the machine from the canopy.
    const hose=[[.165,1.96,.565],[.182,1.678,.761],[.205,.97,.884],
      [.224,.537,.853],[.25,.48,.795],[.262,.543,.72],[.265,.954,.69]]
    for(let i=1;i<hose.length;i++) {
      const p=([u,y,v])=>[x+s*u,y,z+s*v]
      bar(m,p(hose[i-1]),p(hose[i]),.035,black,10)
    }
    label(m,String(num),x,1.648,z+s*.608,.349,iron,0,s)
  }
}
function fuel(m,far) {
  if(far) {
    m.box(0,5.25,0,17.4,.99,12.41,red,satin)
    m.box(0,4.817,0,17.51,.192,12.46,chalk)
  } else {
    roundBox(m,0,5.253,0,17.32,.93,12.25,.69,red,satin)
    roundBox(m,0,4.804,0,17.46,.145,12.39,.718,chalk)
    roundBox(m,0,5.073,0,17.408,.109,12.317,.697,gold,lamp)
    roundBox(m,0,5.734,0,17.49,.18,12.43,.731,pearl,metal)
    m.box(0,4.717,0,15.89,.12,11.38,0xc0caca)
    for(const s of both){
      m.box(0,5.336,s*6.156,4.33,.827,.095,deep)
      label(m,'SOLAR',-.25*s,5.336,s*6.211,.499,chalk,lamp,s)
      sunBadge(m,1.627*s,5.337,s*6.22,.338,s)
      for(const x of [-5.91,-1.47,1.47,5.91]){
        m.box(x,4.666,s*2.39,.703,.113,2.31,iron)
        m.box(x,4.589,s*2.39,.579,.071,2.127,sun,lamp)
      }
    }
  }
  for(const s of both) {
    const x=3.65*s
    if(far)m.box(x,.099,0,1.35,.2,9.37,pearl)
    else roundBox(m,x,.085,0,1.35,.223,9.37,.327,pearl,26)
    m.box(x,2.465,0,.838,4.61,.952,chalk)
    for(const t of both)pump(m,x,t*2.663,far,(s<0?1:3)+(t>0?1:0))
    if(!far) {
      m.box(x,.756,0,.981,1.209,1.097,deep)
      m.box(x,1.557,0,.945,.395,1.057,red,satin)
      m.box(x,4.408,0,1.119,.586,1.305,blueSteel)
      for(const t of both){
        post(m,x,4.13*t,.162,1.149,.141,gold,satin,7)
        post(m,x,4.13*t,.81,.938,.148,deep,0,7)
        m.box(x,3.54,1.985*t,.448,.722,.635,deep)
        m.box(x,4.157,1.985*t,.106,.639,.106,iron)
        label(m,String((s<0?1:3)+(t>0?1:0)),x,3.54,2.311*t,.428,butter,lamp,t)
      }
    }
  }
}

function busstop(m,far) {
  if(far) {
    print(m,0,1.385,.708,4.54,2.56,0x304d6c,glass)
    m.box(0,2.698,-.145,5.086,.266,1.967,teal,satin)
    for(const s of both) {
      bar(m,[s*2.277,0,.683],[s*2.277,2.64,.683],.107,teal,satin,3)
      m.quad([2.28*s,.254,.68],[2.28*s,2.652,.68],[2.28*s,2.652,-.38],[2.28*s,.254,-.38],blueSteel,glass)
    }
    m.box(0,.499,.312,3.442,.12,.537,peach)
    return
  }
  m.box(0,1.385,.708,4.54,2.56,.078,0x304d6c,glass)
  for(const s of both) {
    m.box(s*2.277,1.313,.683,.133,2.641,.134,teal,satin)
    m.box(s*1.381,.23,.365,.116,.53,.493,iron)
    m.box(s*2.273,1.409,.158,.09,2.269,1.095,0x457289,glass)
  }
  m.box(0,.499,.312,3.442,.12,.537,peach)
  m.box(0,2.698,-.145,5.086,.266,1.967,teal,satin)
  m.box(0,2.834,-.145,5.23,.114,2.038,chalk)
  m.box(0,2.56,-.207,3.939,.077,.281,sun,lamp)
  m.box(0,2.654,-1.159,4.591,.27,.078,deep)
  for(const s of both){
    m.box(s*2.277,1.34,-.423,.099,2.575,.107,teal)
    m.box(s*2.3,1.176,.068,.157,.097,1.146,gold)
  }
  label(m,'BUS',1.9,2.66,-1.207,.152,butter,lamp)
  label(m,'SOLARA',.31,2.66,-1.207,.146,ice,lamp)
  label(m,'24',-1.958,2.66,-1.207,.16,chalk,lamp)
  m.box(0,.804,.573,3.33,.125,.082,pine)
  m.box(0,.98,.597,3.33,.124,.082,pine)
  m.box(0,1.897,.64,1.239,1.226,.114,iron)
  print(m,0,1.896,.574,1.131,1.102,chalk)
  print(m,0,2.33,.56,1.073,.164,red)
  for(let i=0;i<6;i++) {
    for(const s of both)print(m,s*.265,2.159-.132*i,.561,.443,.042,blueSteel)
    print(m,.241-i*.027,2.19-.132*i,.555,.102,.018,teal)
  }
  for(const s of both){
    print(m,s*1.464,1.689,.659,1.177,1.717,deep)
    sunBadge(m,s*1.464,1.941,.641,.426)
    label(m,s>0?'TIDE':'BAY',s*1.464,1.308,.631,.19,chalk)
    print(m,s*1.464,1.09,.631,.823,.055,s>0?aqua:pink)
  }
}

function bench(m,far) {
  if(far) {
    m.box(0,.451,-.055,2.03,.099,.596,pine)
    print(m,0,.739,.251,2.03,.501,cedar)
    for(const s of both)bar(m,[s*.743,0,0],[s*.743,.416,0],.177,deep,0,3)
    return
  }
  for(let i=0;i<4;i++)m.box(0,.445,-.287+i*.147,2.086,.078,.127,i%2?pine:0xd8884c)
  for(let i=0;i<3;i++)m.box(0,.618+i*.15,.254+i*.026,2.086,.127,.068,i%2?pine:0xd8884c,0,.17)
  for(const s of both) {
    const x=.781*s
    m.box(x,.368,-.043,.1,.111,.631,iron,metal)
    m.box(x,.635,.289,.099,.692,.077,iron,metal,.17)
    m.box(x,.66,-.039,.119,.078,.584,teal,satin)
    for(const t of both) {
      m.box(x,.208,t*.189,.105,.411,.109,deep,0,-t*.274)
      m.box(x,.036,t*.237,.214,.074,.181,iron,metal)
      m.box(x,.549,t*.2,.062,.243,.069,iron)
    }
  }
}

function streetLight(m,far) {
  if(far) {
    post(m,0,0,-.071,7.236,.139,blueSteel,metal,3,.105,false)
    bar(m,[0,7.21,0],[0,8.269,-.973],.114,blueSteel,metal,3)
    bar(m,[0,8.261,-.951],[0,8.412,-2.681],.107,alloy,metal,3)
    m.box(0,8.319,-2.716,.433,.196,1.02,sun,lamp,.042)
    return
  }
  const n=8
  post(m,0,0,-.071,.81,.172,deep,metal,n,.147)
  post(m,0,0,.73,7.236,.111,blueSteel,metal,n,.073,false)
  bar(m,[0,7.21,0],[0,8.269,-.973],.093,blueSteel,metal,n)
  bar(m,[0,8.261,-.951],[0,8.412,-2.681],.084,alloy,metal,n)
  m.box(0,8.37,-2.687,.459,.164,1.076,iron,metal,.042)
  m.box(0,8.256,-2.736,.379,.113,.84,sun,lamp,.042)
  post(m,0,0,.81,.93,.153,gold,satin,n)
  post(m,0,0,.01,.169,.236,iron,metal,n)
  post(m,0,0,6.91,7.264,.098,deep,metal,n)
  bar(m,[0,7.26,0],[0,8.33,-1.87],.041,blueSteel)
  m.box(0,.412,-.142,.133,.323,.064,blueSteel)
  m.box(0,8.511,-2.666,.354,.112,.847,blueSteel,metal,.042)
}

function neon(m,far) {
  if(far) {
    post(m,0,0,-.06,3.545,.177,teal,satin,3,.112,false)
    post(m,0,0,3.419,3.621,.195,pink,lit,4,.392,false)
    post(m,0,0,3.604,4.245,.32,ice,lamp,4,.381,false)
    post(m,0,0,4.18,4.49,.467,deep,metal,5,0,false)
    return
  }
  const n=10
  post(m,0,0,-.06,.87,.193,teal,satin,n,.14)
  post(m,0,0,.79,3.39,.137,deep,metal,n,.12,false)
  post(m,0,0,3.34,3.636,.159,teal,satin,n,.392)
  post(m,0,0,3.604,4.245,.32,ice,lamp,n,.381)
  post(m,0,0,4.18,4.49,.467,deep,metal,n,.072)
  post(m,0,0,.008,.179,.256,deep)
  post(m,0,0,.712,.789,.186,gold,satin,n)
  post(m,0,0,3.217,3.278,.16,gold,satin,n)
  post(m,0,0,3.426,3.53,.418,pink,lit,n)
  post(m,0,0,4.131,4.182,.458,pink,lit,n)
  for(const s of both) {
    m.box(.121*s,2.122,0,.022,2.124,.059,aqua,lamp)
    m.box(0,2.122,.121*s,.059,2.124,.022,aqua,lamp)
    m.box(.368*s,3.854,0,.045,.696,.05,deep)
    m.box(0,3.854,.368*s,.05,.696,.045,deep)
  }
}

function mailbox(m,far) {
  if(far) {
    m.box(0,.65,0,.777,1.146,.637,cobalt,satin)
    print(m,0,.962,-.324,.607,.109,black)
    return
  }
  m.box(0,.56,0,.777,.798,.637,cobalt,satin)
  m.tube([-.386,.939,0],[.386,.939,0],.321,14,cobalt,satin)
  m.box(0,.109,0,.698,.222,.579,deep)
  m.box(0,.962,-.312,.607,.109,.063,black)
  m.box(0,1.044,-.334,.696,.058,.134,alloy,metal)
  m.box(0,.829,-.342,.723,.049,.097,gold,satin)
  m.box(0,.474,-.317,.577,.54,.041,0x154683,satin)
  print(m,0,.526,-.341,.42,.232,pearl)
  for(const s of both)m.box(.109*s,.594,-.35,.222,.023,.02,cobalt,0,0,0,.492*s)
  m.box(-.203,.304,-.354,.119,.068,.029,alloy,metal)
}

function hydrant(m,far) {
  const n=far?4:10
  post(m,0,0,-.025,.752,.126,red,satin,n,.126,!far)
  post(m,0,0,.732,.871,.175,flame,satin,n,far?0:.043,!far)
  m.tube([-.273,.572,0],[.273,.572,0],.082,n,red,satin)
  if(far)return
  post(m,0,0,.014,.134,.185,red,satin,n)
  post(m,0,0,.672,.742,.18,flame,satin,n)
  post(m,0,0,.861,.922,.051,blueSteel,metal,6)
  cylinderZ(m,0,.459,-.244,-.06,.113,10,flame,satin)
  cylinderZ(m,0,.459,-.275,-.237,.061,6,gold,satin)
  for(const s of both) {
    m.tube([s*.214,.572,0],[s*.26,.572,0],.101,n,gold,satin)
    m.tube([s*.264,.572,0],[s*.311,.572,0],.048,6,blueSteel,metal)
    bar(m,[s*.25,.51,0],[s*.22,.362,-.031],.015,deep)
    bar(m,[s*.22,.362,-.031],[s*.091,.423,-.052],.015,deep)
  }
}

function bin(m,far) {
  const n=far?4:10
  post(m,0,0,-.02,.722,.249,teal,satin,n,.299,!far)
  post(m,0,0,.693,.925,.282,black,0,n,.282,!far)
  post(m,0,0,.908,1.048,.337,deep,metal,n,.203)
  if(far)return
  post(m,0,0,.02,.094,.28,iron,metal,n)
  post(m,0,0,.696,.745,.317,iron,metal,n)
  post(m,0,0,.899,.945,.334,teal,satin,n)
  for(let i=0;i<10;i++){
    const a=TAU*i/10
    bar(m,[.254*cos(a),.089,.254*sin(a)],[.306*cos(a),.69,.306*sin(a)],.019,deep)
  }
  for(const s of both) m.box(.284*s,.829,0,.07,.224,.19,teal,satin)
}

function news(m,far) {
  m.box(0,.554,0,3.389,1.119,2.104,deep)
  m.box(0,1.898,.41,3.348,1.597,1.251,0x263552)
  m.box(0,2.965,0,3.564,.761,2.362,teal,satin)
  m.box(0,3.352,0,3.764,.139,2.516,chalk)
  if(far) {
    m.box(0,2.448,-.946,3.729,.109,1.385,flame,satin,-.265)
    return
  }
  for(const s of both) {
    m.box(1.622*s,1.888,-.94,.104,1.553,.133,teal,satin)
    m.box(1.699*s,1.368,-.246,.092,2.358,1.193,teal)
    m.box(1.759*s,1.403,-.246,.05,2.038,.982,pearl)
    for(let i=0;i<5;i++)m.box(1.797*s,1.981-.314*i,-.246,.034,.166,.804,i===0?red:blueSteel)
  }
  m.box(0,1.102,-.357,3.526,.097,1.745,cedar)
  serviceDoor(m,1.06)
  awning(m,0,2.268,-1.59,3.75,1.024,15,flame)
  m.box(0,2.961,-1.182,3.207,.638,.086,deep)
  label(m,'PRESS',0,2.961,-1.235,.386,sun,lamp)
  const covers=[sky,butter,snow,flame,teal,pink]
  for(let i=0;i<3;i++) {
    m.box(0,.197+.311*i,-1.134,3.191,.043,.272,pine)
    for(let j=0;j<10;j++) {
      const x=(j-4.5)*.298,y=.338+.311*i,c=covers[(i*5+j*7)%6]
      print(m,x,y,-1.183,.272,.256,c)
      print(m,x,y+.071,-1.194,.218,.048,c===teal?chalk:deep)
      print(m,x-.033,y-.042,-1.197,.137,.107,covers[(i*3+j*5+2)%6])
    }
    m.box(0,1.236+i*.393,-.223,3.159,.062,.357,pine)
    for(let j=0;j<12;j++)m.box((j-5.5)*.238,1.42+i*.393,-.258,.205,.28,.126,covers[(j+i*3)%6])
  }
  m.box(-.883,1.224,-.862,.613,.214,.536,snow)
  m.box(.874,1.199,-.907,.527,.154,.456,pearl)
  m.box(0,1.306,-.661,.37,.352,.53,iron)
}

function container(m,far) {
  m.box(0,1.294,0,6.011,2.535,2.363,snow,paint)
  if(far)return
  for(const s of both) {
    for(const t of both) {
      m.box(3.0*s,1.295,1.165*t,.06,2.588,.106,0xc0c6ce,paint)
      m.box(0,1.293+1.236*s,1.154*t,6.04,.119,.124,0xd1d8dd,paint)
      m.box(s*2.942,2.562,t*1.155,.162,.055,.123,iron,metal)
    }
    // Corrugation sides are a small trapezoid instead of a box per rib.
    for(let i=0;i<18;i++) {
      const x=-2.77+i*.324
      const p=(u,y,v)=>[x+u,y,(1.18+v)*s]
      for(const [u,a,v,b] of [[-.101,0,-.061,.039],[-.061,.039,.061,.039],[.061,.039,.103,0]]) {
        m.quad(p(u,.112,a),p(v,.112,b),p(v,2.475,b),p(u,2.475,a),a===b?snow:0xd9dfe8,paint)
      }
    }
    m.box(3.01*s,1.292,0,.03,2.412,.048,deep)
    for(const pos of [-.86,-.235,.235,.86]) {
      m.box(3.017*s,1.292,pos,.024,2.399,.046,alloy,metal)
      m.box(3.021*s,.797,pos+(pos>0?-.086:.086),.019,.051,.23,blueSteel)
    }
  }
}

function playground(m,far) {
  const x=-2.8
  if(far) {
    for(const s of both)for(const t of both) {
      bar(m,[x+s*.88,0,.884*t],[x+s*.88,3.63,.884*t],.121,teal,satin,3)
      bar(m,[2.52+s*2.221,0,t*1.351],[2.52+s*2.221,3.055,0],.153,teal,satin,3)
    }
    post(m,x,0,3.359,4.542,1.702,red,satin,6,0)
    m.box(x,1.953,0,2,.75,1.983,gold)
    m.quad([x-.481,.156,-3.484],[x-.481,1.88,-.749],[x+.481,1.88,-.749],[x+.481,.156,-3.484],flame)
    bar(m,[.146,3.06,0],[4.92,3.06,0],.159,gold,satin)
    return
  }
  for(const s of both) {
    for(const t of both)m.box(x+s*.88,1.783,.884*t,.135,3.625,.135,teal,satin)
    m.box(x+s*.873,2.209,0,.143,.844,1.775,gold,satin)
    for(let j=0;j<6;j++)m.box(x+.885*s,2.386,-.656+j*.26,.147,.079,.119,flame)
    m.box(x+s*.515,1.665,-.869,.829,.824,.127,flame,satin)
    bar(m,[x+.438*s,.051,1.882],[x+.438*s,1.83,.863],.056,teal,satin)
  }
  post(m,x,0,3.359,4.542,1.702,red,satin,8,.159)
  m.box(x,1.627,0,2,.146,1.983,pearl)
  for(let i=0;i<6;i++){
    const u=i/6
    m.box(x,.251+1.526*u,1.835-.942*u,.964,.079,.148,butter)
  }
  // Twin-chute slide with raised rails.
  const path=[[.156,-3.484],[.216,-3.018],[1.56,-1.291],[1.712,-.749]]
  for(let i=1;i<path.length;i++){
    const [a,z]=path[i-1],[b,q]=path[i]
    m.quad([x-.481,a,z],[x-.481,b,q],[x+.481,b,q],[x+.481,a,z],gold,satin)
    for(const s of both)bar(m,[x+.464*s,a+.082,z],[x+.464*s,b+.082,q],.092,flame,satin)
  }
  for(const s of both){
    for(const t of both)bar(m,[2.52+s*2.221,0,t*1.351],[2.52+s*2.221,3.055,0],.115,teal,satin)
    bar(m,[2.52+s*2.221,1.388,-.736],[2.52+s*2.221,1.388,.736],.083,flame,satin)
    const center=2.52+s*1.014
    for(const t of both)bar(m,[center+t*.277,.586,.174*s],[center+t*.346,3.046,0],.027,blueSteel,metal)
    m.box(center,.534,.174*s,.722,.105,.383,s>0?flame:gold,satin)
  }
  bar(m,[.146,3.06,0],[4.92,3.06,0],.127,gold,satin,8)
}
function ramp(m,far) {
  // Flat take-off plane, no raised lip. Local +Z points uphill.
  const p=(x,z,h=0)=>[x,(z+4)*.225+h,z]
  m.quad(p(-3,-4),p(-3,4),p(3,4),p(3,-4),0x6a7283)
  m.quad([-3,0,4],p(-3,4),p(3,4),[3,0,4],iron)
  for(const s of both) {
    m.tri(p(3*s,-4),[3*s,0,4],p(3*s,4),deep)
    if(!far) {
      m.quad(p(s*2.74,-4,.012),p(s*2.74,4,.012),p(s*2.983,4,.012),p(s*2.983,-4,.012),flame,lamp)
      for(let j=0;j<12;j++) {
        const z=-3.68+.635*j
        m.quad(p(s*2.74,z,.02),p(s*2.74,z+.321,.02),p(s*2.983,z+.449,.02),p(s*2.983,z+.128,.02),chalk)
      }
    }
    for(const z of [-2.54,-.22,2.1])m.quad(p(0,z,.016),p(0,z+.618,.016),
      p(s*2.115,z-.402,.016),p(s*2.115,z-1.022,.016),butter,lamp)
  }
}

// Airport and transit. The open hangar, high canopy and platform leave clear
// routes through their structures. The terminal and tower are exterior models.
function tower(m,far) {
  const n=far?8:16
  const tier=(a,b,r,t,c,k=0)=>post(m,0,0,a,b,r,c,k,n,t)
  tier(-.11,.58,4.38,4.21,blueSteel,26)
  tier(.57,4.96,3.8,3.74,pearl,27)
  tier(4.88,17.42,3.04,2.77,chalk,27)
  tier(16.32,18.3,2.86,5.28,alloy,metal)
  tier(18.22,18.72,5.83,5.83,deep)
  tier(18.63,20.36,4.382,4.182,pearl)
  tier(20.31,23.12,4.19,5.29,0x36647f,glass)
  tier(23.05,23.67,5.58,5.51,deep)
  tier(23.62,24.13,5.29,4.24,snow)
  post(m,0,0,24,28.76,.126,iron,metal,far?4:7,.073)
  m.ellipsoid([-2.12,24.89,.8],[1.04,1.04,1.04],far?6:12,far?3:6,snow)
  if(far)return
  tier(4.45,4.91,3.86,3.86,red,satin)
  tier(4.78,5.19,3.93,3.93,deep)
  tier(18.57,18.768,5.879,5.879,gold,lamp)
  tier(20.22,20.46,4.43,4.43,teal,satin)
  tier(23.279,23.49,5.617,5.617,ice,lamp)
  ring(m,19.86,5.61,.086,.102,n,iron,metal)
  ring(m,19.33,5.61,.047,.063,n,alloy)
  for(let i=0;i<n;i++) {
    const a=TAU*i/n
    const p=(r,y)=>[cos(a)*r,y,sin(a)*r]
    bar(m,p(4.207,20.36),p(5.28,23.09),.095,deep)
    bar(m,p(5.61,18.59),p(5.61,19.89),.061,iron,metal)
    if(i%2) {
      bar(m,p(3.022,5.17),p(2.813,16.56),.177,alloy)
      bar(m,p(3.69,1.86),p(3.69,4.65),.11,blueSteel)
    }
  }
  for(const s of both) {
    m.box(s*2.983,10.82,0,.183,11.44,.676,teal,satin,0,0,s*.021)
    m.box(0,10.82,s*2.983,.676,11.44,.183,teal,satin,-s*.021)
    post(m,s*2.88,-1.64,24,26.668,.079,alloy,metal,5,.051)
    post(m,s*2.88,-1.64,26.667,26.95,.104,red,lit,6)
    m.box(s*1.73,2.656,-3.369,.854,1.28,.151,deep,glass,0,-s*.458)
    m.box(s*1.73,2.071,-3.449,.973,.13,.224,alloy,0,0,-s*.458)
  }
  m.box(0,1.858,-3.787,1.69,2.733,.181,deep)
  m.box(0,1.838,-3.898,1.421,2.572,.099,teal)
  m.box(.499,1.736,-3.987,.11,.44,.066,alloy,metal)
  m.box(0,3.317,-3.976,2.7,.169,1.081,blueSteel)
  m.box(0,3.209,-4.24,1.991,.075,.216,sun,lamp)
  post(m,0,0,28.693,28.991,.14,red,lit,6)
  m.box(0,27.28,0,2.99,.236,.361,chalk)
  m.box(0,25.457,.472,1.524,.998,1.478,pearl)
}

function terminal(m,far) {
  m.box(0,.492,.613,40.5,1.021,16.302,pearl,26)
  m.box(0,4.903,.613,40.326,8.225,16.186,0x2a5c78,glass)
  m.box(0,8.665,.613,40.681,.657,16.475,chalk)
  m.box(0,4.532,.613,40.61,.728,16.413,alloy,metal)
  // Seven repeated folded concrete shells.
  const steps=far?3:7
  for(let i=0;i<7;i++) {
    const x=-17.926+i*5.976
    const p=(a,z)=>[x+2.988*a,8.92+1.828*cos(a*PI/2),z]
    for(let j=0;j<steps;j++) {
      const a=2*j/steps-1,b=2*(j+1)/steps-1
      m.quad(p(a,-8.818),p(a,9.646),p(b,9.646),p(b,-8.818),snow)
      for(const z of [-8.818,9.646]) {
        const a0=p(a,z),a1=p(b,z)
        const q=[x,8.916,z]
        m.tri(a0,a1,q,j%2?pearl:chalk)
        if(!far)bar(m,a0,a1,.102,alloy,metal)
      }
    }
    if(!far) {
      m.box(x,10.601,-.535,1.39,.269,10.531,alloy,metal)
      m.box(x,10.76,-.535,1.18,.134,10.328,sky,glass)
    }
  }
  m.box(0,4.381,-8.684,21.561,.439,2.61,teal,satin)
  m.box(0,7.526,-7.664,24.683,2.36,.398,deep)
  if(far) {
    print(m,0,7.532,-7.876,18.236,.783,pearl,lamp)
    return
  }
  label(m,'SOLARA AIRPORT',-.863,7.546,-7.876,1.137,sun,lamp)
  sunBadge(m,9.767,7.543,-7.876,1.043)
  for(const s of both) {
    m.box(0,4.529,.62+s*8.256,40.23,.155,.16,ice,lamp)
    m.box(0,8.72,.62+s*8.716,41.98,.308,1.162,teal,satin)
    for(let j=0;j<15;j++) {
      const x=-19.876+2.84*j
      m.box(x,4.631,.616+s*8.104,.169,7.82,.228,alloy,metal)
    }
    for(let j=0;j<6;j++){
      const z=-6.66+j*2.872
      m.box(s*20.17,4.623,z,.231,7.862,.172,alloy,metal)
      m.box(s*20.09,4.396,z,.608,8.006,.133,chalk,0,0,s*.473)
    }
    // Front doors, clerestory and a double band of signs.
    m.box(s*4.09,2.104,-7.58,4.65,4.22,.236,iron)
    for(const t of both) {
      m.box(s*4.09+1.119*t,1.84,-7.71,2.138,3.617,.146,teal,glass)
      m.box(s*4.09+1.119*t,1.401,-7.804,2.138,.118,.089,gold,satin)
      m.box(s*4.09+1.119*t,.309,-7.821,2.138,.42,.071,alloy,metal)
      m.box(s*4.09+.276*t,1.151,-7.882,.08,.52,.064,pearl,metal)
    }
    m.box(s*4.09,3.921,-7.77,4.561,.53,.166,deep)
    label(m,s<0?'ARRIVALS':'GATE 1',s*4.09,3.924,-7.867,.333,ice,lamp)
    for(let j=0;j<5;j++)m.box(s*(.966+j*2.038),4.108,-8.709,.986,.142,.338,sun,lamp)
    m.box(s*12.623,1.984,-7.574,2.125,2.923,.173,blueSteel)
    print(m,s*12.623,2.037,-7.68,1.972,2.69,deep)
    sunBadge(m,s*12.623,2.37,-7.693,.882)
    label(m,'BAY',s*12.623,1.118,-7.694,.395,chalk)
    for(let j=0;j<2;j++){
      const x=s*(16.45+j*2.679)
      m.box(x,2.518,-7.66,.319,4.34,.392,chalk)
      bar(m,[x,2.729,-7.66],[x-s*1.638,4.266,-7.66],.167,chalk)
    }
    m.box(0,7.526+1.106*s,-7.887,24.683,.127,.121,flame,satin)
  }
  m.box(0,7.143,8.849,11.916,2.011,.276,teal,satin)
  label(m,'SOLARA',0,7.14,8.998,1.086,sun,lamp,1)
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*9.921
    m.box(x,1.594,8.805,4.15,3.12,.28,iron)
    m.box(x,3.302,9.152,4.711,.197,1.636,chalk)
    for(let j=0;j<6;j++)m.box(x,.409+.445*j,8.994,3.948,.35,.102,alloy)
  }
}

function platform(m,far) {
  m.box(0,.063,0,17.959,.156,5.88,pearl,26)
  for(const s of both) {
    m.box(0,.149,s*2.648,17.82,.038,.294,gold)
    m.box(0,4.658,s*1.445,17.963,.19,2.93,pearl,metal,-s*.133)
    m.box(7.61*s,2.26,0,.409,4.419,.994,teal,satin)
    m.box(0,4.701,s*2.89,17.981,.418,.173,teal,satin)
    m.box(4.92*s,.605,1.44,3.762,.184,.692,flame)
    m.box(4.92*s,.361,1.44,3.167,.42,.395,blueSteel)
    if(!far) {
      for(const t of both)bar(m,[7.61*s,2.976,.12*t],[7.61*s,4.718,2.651*t],.197,teal,satin)
      for(let j=0;j<4;j++)m.box(s*4.92+(j-1.5)*.903,.923,1.692,.841,.615,.145,peach,0,.103)
      for(let j=0;j<8;j++)m.box(-7.627+j*2.18,4.434,2.104*s,1.439,.15,.244,sun,lamp)
      m.box(0,3.432,s*1.627,8.513,.933,.16,deep)
      m.box(s*3.407,3.94,1.627,.093,.968,.091,iron)
      m.box(s*3.407,3.94,-1.627,.093,.968,.091,iron)
      label(m,'SOLARA',-.762*s,3.44,s*1.72,.523,ice,lamp,s)
      label(m,'01',3.24*s,3.44,s*1.72,.512,butter,lamp,s)
      const x=s*.631
      m.box(x,1.117,1.415,1.163,1.885,.824,blueSteel)
      m.box(x,1.265,.993,.893,.566,.096,deep)
      print(m,x,1.265,.93,.776,.443,ice,lamp)
      print(m,x,.839,.989,.57,.103,black)
      m.box(x,1.944,.98,1.231,.224,.252,flame)
    }
  }
}

function hangar(m,far) {
  const n=far?6:16
  const p=(j,z)=>[-11.793+j*23.586/n,6.42+4.258*sin(j*PI/n),z]
  m.box(0,.012,0,23.78,.089,21.96,blueSteel,26)
  m.box(0,3.274,10.636,23.49,6.568,.518,pearl)
  for(const s of both) {
    m.box(11.53*s,3.241,0,.599,6.517,21.91,pearl)
    m.box(11.53*s,1.089,0,.658,2.189,21.94,teal,satin)
    m.box(11.532*s,5.751,0,.646,.914,21.814,blueSteel,glass)
  }
  for(let i=0;i<n;i++) {
    m.quad(p(i,-10.817),p(i,10.926),p(i+1,10.926),p(i+1,-10.817),i%2?pearl:0xbac7cd)
    for(const z of [-10.795,10.93])m.tri(p(i,z),p(i+1,z),[0,6.361,z],snow)
    if(!far)for(const z of [-10.751,10.03,-4.21,3.06])bar(m,p(i,z),p(i+1,z),.217,iron,metal)
  }
  m.box(0,6.631,-10.726,23.749,.899,.411,teal,satin)
  if(far)return
  m.box(0,8.473,-10.899,12.803,1.969,.137,deep)
  label(m,'HANGAR 04',0,8.465,-10.98,1.186,sun,lamp)
  for(const s of both) {
    m.box(11.47*s,3.23,-10.821,.897,6.487,.307,teal)
    m.box(11.49*s,1.053,-10.974,.868,2.066,.047,gold)
    for(let j=0;j<5;j++)m.box(11.493*s,.209+.396*j,-10.989,.854,.158,.021,deep,0,0,0,s*.214)
    for(let j=0;j<7;j++)m.box(11.495*s,3.312,-9.75+j*3.217,.803,6.347,.227,alloy,metal)
    for(let j=0;j<4;j++) {
      const z=-7.781+4.83*j
      m.box(6.78*s,8.486,z,.706,.243,2.87,deep)
      m.box(6.78*s,8.347,z,.519,.111,2.68,sun,lamp)
      for(const q of both)bar(m,[6.78*s,8.562,z+1.218*q],[6.78*s,9.065,z+1.218*q],.037,iron)
    }
    m.box(8.974*s,.067,-.296,.169,.028,20.983,gold)
    m.box(5.348*s,3.92,10.33,5.868,1.579,.213,blueSteel,glass)
    for(let i=0;i<4;i++)m.box(5.348*s+(i-1.5)*1.22,3.927,10.218,.108,1.63,.127,alloy)
  }
  for(let i=0;i<7;i++)m.box(0,.079,-10.219+2.27*i,.136,.035,1.206,butter)
  m.box(0,.079,4.37,5.11,.035,.126,butter)
  m.box(8.68,.701,9.253,3.015,1.343,1.647,red,satin)
  m.box(8.68,1.408,9.253,3.142,.161,1.734,alloy,metal)
  for(let i=0;i<4;i++)m.box(8.68,.345+.255*i,8.412,2.73,.083,.086,deep)
  for(let i=0;i<4;i++)post(m,4.931,9.214,.062+.349*i,.389+.349*i,.714,black,10,12)
  m.box(0,1.493,10.324,2.119,2.941,.219,teal)
  print(m,0,2.106,10.196,1.716,.89,deep,glass)
  m.box(0,3.23,9.972,2.085,.087,.729,alloy)
  m.box(0,3.169,9.897,1.672,.086,.315,sun,lamp)
}

function runwaylight(m,far) {
  if(far) {
    m.box(0,.154,0,.298,.301,.298,ice,lit)
    return
  }
  post(m,0,0,-.013,.111,.202,snow,paint,8,.162)
  post(m,0,0,.089,.194,.127,alloy,metal,8)
  post(m,0,0,.167,.279,.107,ice,lit,8,.084)
  post(m,0,0,.278,.327,.122,snow,paint,8,.054)
}
function floodlight(m,far) {
  post(m,0,0,-.063,11.538,.203,alloy,metal,far?4:10,.138,false)
  m.box(0,11.249,-.236,3.151,1.219,.284,iron,metal,-.282)
  if(far) {
    m.box(0,11.166,-.439,2.911,1.026,.156,sun,lamp,-.282)
    return
  }
  post(m,0,0,.03,.419,.303,deep,metal)
  m.box(0,.883,0,.52,1.054,.49,blueSteel)
  m.box(0,.867,-.254,.431,.783,.1,iron)
  print(m,0,.998,-.315,.138,.143,gold)
  const bank=m.child()
  for(let i=0;i<5;i++)for(const s of both) {
    const x=(i-2)*.608,y=s*.283
    cylinderZ(bank,x,y,-.293,.026,.267,8,blueSteel,metal,.192)
    cylinderZ(bank,x,y,-.318,-.283,.211,8,sun,lamp)
  }
  m.add(bank,[0,11.212,-.369],[-.282,0,0])
  for(const s of both)bar(m,[0,9.461,0],[1.357*s,10.837,-.164],.083,iron)
}
function windsock(m,far) {
  post(m,0,0,-.077,5.742,.098,alloy,metal,far?4:8,.052)
  const p=(t,a)=>[.306+3.46*t,5.524-.83*t*t+(.473-.314*t)*cos(a),.136*sin(PI*t)+(.473-.314*t)*sin(a)]
  const n=far?3:8
  if(!far) {
    post(m,0,0,.011,.367,.247,blueSteel,metal)
    post(m,0,0,5.659,5.978,.127,red,lit)
  }
  for(const s of both)bar(m,[0,5.524,0],[.306,5.524+s*.467,0],.028,iron)
  const count=far?3:7
  for(let i=0;i<count;i++) {
    const a=i/count,b=(i+1)/count
    for(let j=0;j<n;j++){
      const c=TAU*j/n,d=TAU*(j+1)/n
      m.quad(p(a,c),p(a,d),p(b,d),p(b,c),i%2?snow:red,11)
    }
  }
}

// Shared aircraft lofts. Frames describe the elliptical cross-sections
// [z, centre height, horizontal radius, vertical radius] of each fuselage.
function fuselage(m,frames,n,c,belly) {
  const p=([z,h,r,t],a)=>[Math.cos(a)*r,h+Math.sin(a)*t,z]
  for(let i=0;i<n;i++) {
    const a=TAU*i/n,b=TAU*(i+1)/n
    for(let j=1;j<frames.length;j++) {
      const u=frames[j-1],v=frames[j]
      m.quad(p(u,a),p(u,b),p(v,b),p(v,a),sin((a+b)*.5)<-.43?belly:c,satin)
    }
    const front=frames[0],back=frames.at(-1)
    m.tri([0,front[1],front[0]],p(front,b),p(front,a),c,satin)
    m.tri([0,back[1],back[0]],p(back,a),p(back,b),c,satin)
  }
}
// Each airfoil section spans leading edge, crest, trailing edge and belly.
function wing(m,sections,color,tipColor,far) {
  const p=([x,z,t,h,d],j)=>[x,j===1?h+d:j===3?h-d*.55:h,j===0?z:j===2?t:z+(t-z)*.315]
  for(let i=1;i<sections.length;i++) {
    const u=sections[i-1],v=sections[i],c=i===sections.length-1?tipColor:color
    if(far) {
      m.quad(p(u,0),p(v,0),p(v,2),p(u,2),c)
      continue
    }
    for(let k=0;k<4;k++){
      const j=(k+1)%4
      m.quad(p(u,k),p(v,k),p(v,j),p(u,j),c,satin)
    }
  }
  if(!far) {
    const v=sections.at(-1)
    m.quad(p(v,0),p(v,1),p(v,2),p(v,3),tipColor,satin)
  }
}
function fin(m,stations,color,tipColor) {
  const p=([h,z,t,w],s,j)=>[s*w,h,j?t:z]
  for(let i=1;i<stations.length;i++) {
    const a=stations[i-1],b=stations[i],c=i===stations.length-1?tipColor:color
    for(const s of both)m.quad(p(a,s,0),p(a,s,1),p(b,s,1),p(b,s,0),c,satin)
    for(const j of [0,1])m.quad(p(a,-1,j),p(a,1,j),p(b,1,j),p(b,-1,j),c,satin)
  }
  const b=stations.at(-1)
  m.quad(p(b,-1,0),p(b,1,0),p(b,1,1),p(b,-1,1),tipColor,satin)
}
function tyre(m,x,z,r,w,far) {
  m.tube([x-w*.5,r,z],[x+w*.5,r,z],r,far?6:12,black,10)
  if(!far)m.tube([x-w*.525,r,z],[x+w*.525,r,z],r*.56,10,alloy,metal)
}
function plane(m,far) {
  const stations=[[-3.63,1.151,.41,.388],[-3.247,1.146,.529,.517],
    [-1.752,1.168,.675,.566],[.041,1.161,.684,.589],
    [1.961,1.347,.398,.347],[3.933,1.405,.14,.196],[4.126,1.425,.068,.116]]
  fuselage(m,stations,far?6:12,snow,teal)
  // Windshield, cabin and the trailing edge of the cabin roof.
  m.quad([.589,1.687,-1.891],[-.589,1.687,-1.891],[-.596,2.238,-1.164],[.596,2.238,-1.164],0x27577a,glass)
  m.quad([.596,2.226,.019],[-.596,2.226,.019],[-.407,1.582,1.344],[.407,1.582,1.344],0x27577a,glass)
  for(const s of both) {
    const pane=[[.589*s,1.687,-1.891],[.596*s,2.238,-1.164],[.596*s,2.226,.019],[.407*s,1.582,1.344]]
    m.quad(...pane,0x27577a,glass)
    wing(m,[[0,-1.279,.194,2.213,.097],[3.14*s,-1.267,.2,2.294,.099],
      [5.06*s,-1.035,-.054,2.377,.054],[5.49*s,-.933,-.149,2.39,.049]],snow,flame,far)
    wing(m,[[0,2.645,3.815,1.45,.077],[1.664*s,3.015,3.865,1.477,.065],
      [1.896*s,3.123,3.782,1.482,.041]],snow,teal,far)
    bar(m,[s*.576,1.038,-.84],[s*3.47,2.315,-.651],.061,alloy,metal)
    bar(m,[s*.476,.921,-.34],[s*1.092,.261,.079],.054,iron,metal)
    tyre(m,s*1.092,.079,.247,.168,far)
    if(!far) {
      // Cabin pillars, access trim, tapered orange stripe and wheel spats.
      for(let i=0;i<pane.length;i++)bar(m,pane[i],pane[(i+1)%4],.044,pearl)
      bar(m,[s*.604,1.597,-.411],[s*.606,2.241,-.411],.04,alloy)
      bar(m,[s*.4,1.612,1.287],[s*.193,1.605,3.438],.092,chalk)
      bar(m,[s*.589,1.685,-1.89],[s*.423,1.589,1.36],.066,pearl)
      m.quad([s*.589,1.687,-1.891],[s*.407,1.582,1.344],[s*.389,1.352,1.344],[s*.552,1.421,-1.891],pearl)
      for(let i=1;i<stations.length;i++){
        const [u,v]=[stations[i-1],stations[i]],p=([z,y,r,h],j)=>[s*(r+.013),y+h*(j?.266:.054),z]
        m.quad(p(u,0),p(v,0),p(v,1),p(u,1),flame,satin)
      }
      m.box(s*.689,1.109,-.472,.049,.048,.207,iron)
      m.box(s*.691,1.137,-1.305,.026,.283,.316,teal,satin)
      m.ellipsoid([s*1.092,.361,.102],[.14,.167,.394],10,5,snow,satin)
      m.box(s*5.389,2.431,-.713,.143,.087,.108,s<0?red:ice,lit)
      m.box(s*4.179,2.345,.036,1.842,.064,.107,alloy,metal,0,s*.105)
      m.box(.201*s,1.276,-3.639,.201,.128,.042,deep)
    }
  }
  fin(m,[[1.395,2.171,3.962,.121],[2.617,3.199,3.992,.077],[2.936,3.396,3.924,.047]],teal,flame)
  bar(m,[0,.979,-2.576],[0,.222,-2.879],.067,iron)
  tyre(m,0,-2.879,.204,.123,far)
  cylinderZ(m,0,1.151,-4.167,-3.606,.061,far?6:12,flame,satin,.261)
  m.box(0,1.151,-3.823,.112,1.997,.059,deep,0,0,0,.439)
  if(!far) {
    for(const s of both)m.box(-.393*s,1.151+.834*s,-3.823,.126,.159,.079,gold,satin,0,0,.439)
    bar(m,[0,1.687,-1.891],[0,2.231,-1.16],.028,pearl)
    bar(m,[-.589,1.696,-1.895],[.589,1.696,-1.895],.049,pearl)
    m.box(0,1.583,-.935,1.143,.208,1.895,snow)
    post(m,0,3.754,2.901,2.984,.057,red,lit,5)
  }
}

function flightDeck(m,frames,n,s,far) {
  // Window bands track the curvature of the fuselage. Interpolate the loft
  // and use its actual polygonal radius, not an ideal ellipse.
  const cols=[[-14.854,.035,-14.139,.035],[-14.718,.578,-13.962,.5],
    [-14.443,.932,-13.436,.811],[-13.942,1.169,-12.753,.96],[-12.056,1.292,-12.104,1.021]]
  const blend=(a,b,t)=>a+(b-a)*t
  function p(left,right,u,v) {
    const [z0,a0,z1,a1]=left.map((q,i)=>blend(q,right[i],u))
    const z=blend(z0,z1,v),a=blend(a0,a1,v)
    const i=frames.findIndex(f=>f[0]>=z),lo=frames[i-1],hi=frames[i]
    const [,y,r,h]=lo.map((q,k)=>blend(q,hi[k],(z-lo[0])/(hi[0]-lo[0])))
    const delta=TAU/n,k=cos(delta/2)/cos(a%delta-delta/2)+(far?.142:.047)
    return [s*sin(a)*r*k,y+cos(a)*h*k,z]
  }
  const steps=far?1:3,rows=far?1:4
  for(let i=1;i<cols.length;i++) {
    const left=cols[i-1],right=cols[i]
    const pt=(u,v)=>p(left,right,u,v)
    for(let j=0;j<steps;j++) {
      const a=j/steps,b=(j+1)/steps
      for(let k=0;k<rows;k++) {
        const o=k/rows,p=(k+1)/rows
        m.quad(pt(a,o),pt(a,p),pt(b,p),pt(b,o),deep,glass)
      }
      if(!far)for(const t of [0,1])bar(m,pt(a,t),pt(b,t),.026,pearl)
    }
    if(!far)for(let k=0;k<rows;k++)bar(m,pt(1,k/rows),pt(1,(k+1)/rows),.029,pearl)
  }
}
function airliner(m,far) {
  const n=far?8:16
  const frames=[[-15.46,3.07,.166,.22],[-15.22,3.102,.625,.619],
    [-14.134,3.26,1.19,1.22],[-12.244,3.46,1.594,1.559],
    [-9.714,3.446,1.681,1.674],[7.493,3.446,1.681,1.674],
    [10.115,3.559,1.437,1.359],[13.615,3.94,.692,.682],[15.231,4.24,.177,.247]]
  fuselage(m,frames,n,snow,teal)
  for(const s of both) {
    wing(m,[[.731*s,-3.16,2.772,2.564,.399],[4.932*s,-1.991,2.596,2.744,.354],
      [12.713*s,1.092,3.243,3.392,.18],[13.86*s,1.571,3.24,3.491,.146]],pearl,aqua,far)
    wing(m,[[0,10.406,14.578,4.106,.198],[4.86*s,12.598,14.822,4.743,.126],
      [5.471*s,12.881,14.802,4.796,.103]],pearl,flame,far)
    // Slender upturned winglet.
    m.quad([s*13.85,3.47,1.58],[s*13.85,3.47,3.24],[s*13.979,4.873,3.438],[s*13.979,4.93,2.726],teal,satin)
    // Underslung turbofan and strut.
    const x=s*5.357
    m.box(x,2.454,-1.972,.704,1.065,2.46,alloy,metal,-.278)
    cylinderZ(m,x,1.587,-4.297,-1.156,1.084,far?6:14,teal,satin,.99)
    cylinderZ(m,x,1.587,-4.318,-4.292,.864,far?6:14,black)
    cylinderZ(m,x,1.587,-1.223,-.19,.778,far?6:12,blueSteel,metal,.491)
    bar(m,[s*2.849,2.724,1.491],[s*2.849,.419,1.831],.12,blueSteel,metal)
    tyre(m,s*2.849,1.831,.48,.547,far)
    // Livery stripe sits slightly above the widest row of the loft.
    for(let i=2;i<frames.length;i++) {
      const [u,v]=[frames[i-1],frames[i]]
      const p=([z,y,r,h],j)=>[s*(r+.012),y+(j?.135:-.057)*h,z]
      m.quad(p(u,0),p(u,1),p(v,1),p(v,0),flame,satin)
    }
    flightDeck(m,frames,n,s,far)
    if(!far) {
      m.ellipsoid([x,1.587,-4.26],[.239,.239,.225],8,5,alloy,metal)
      hoop(m,x,1.587,-4.306,.979,.216,.098,16,alloy,metal)
      for(let i=0;i<12;i++){
        const a=TAU*i/12
        const tip=t=>[x+.799*cos(t),1.587+.799*sin(t),-4.33]
        m.tri([x,1.587,-4.33],tip(a),tip(a+.296),iron,metal)
      }
      for(let i=0;i<19;i++) {
        const z=-8.55+i*.823
        const px=s*1.598
        m.box(px,4.005,z,.121,.389,.262,deep,glass)
      }
      for(const z of [-9.413,7.089]){
        m.box(s*1.638,3.623,z,.112,1.937,.831,alloy,metal)
        m.box(s*1.695,3.623,z,.056,1.803,.718,snow)
        m.box(s*1.733,4.061,z,.036,.334,.244,deep,glass)
        m.box(s*1.735,3.41,z,.038,.057,.322,flame)
      }
      m.box(s*13.873,3.514,1.685,.206,.17,.232,s<0?red:ice,lit)
      m.box(s*9.739,3.187,2.959,6.349,.184,.324,alloy,metal,0,-.105*s,.081*s)
      m.box(s*2.873,2.021,1.615,.692,.927,.092,deep,metal,.268)
      m.tube([s*1.713,2.673,1.461],[s*2.872,.777,1.778],.092,5,alloy,metal)
    }
  }
  fin(m,[[4.139,7.863,14.731,.239],[8.189,12.112,14.96,.14],[8.843,12.886,14.819,.117]],teal,flame)
  bar(m,[0,2.033,-11.343],[0,.4,-11.628],.127,iron,metal,far?4:8)
  tyre(m,0,-11.628,.379,.365,far)
  if(!far) {
    post(m,0,.327,5.071,5.247,.114,red,lit)
    cylinderZ(m,0,4.241,15.173,15.354,.18,8,iron)
    m.box(0,1.214,-11.59,.396,.314,.31,sun,lamp)
    for(const s of both) {
      // Painted sunset fan on the tail, in the vertical stabiliser's plane.
      const fan=m.child()
      sunBadge(fan,0,0,0,.974)
      m.add(fan,[s*.229,6.679,12.825],[0,-s*PI/2,s*.026])
    }
  }
}

// A continuous deck surface permits end-to-end joints. Mooring gear is kept
// to the edges so a player walking down the centre never clips it.
function pontoon(m,far) {
  m.box(0,.284,0,3.126,.583,11.971,espresso)
  if(far) {
    m.box(0,.592,0,3.176,.116,11.996,pine)
    return
  }
  for(let i=0;i<30;i++) {
    const z=(i-14.5)*.4
    m.box(0,.584,z,2.966,.132,.384,[0xde9555,0xd78f52,0xc17a45,0xe29d5c,0xcf8c52][i%5])
    for(const s of both) {
      const x=1.349*s
      m.quad([x-.017,.654,z-.022],[x-.017,.654,z+.022],[x+.017,.654,z+.022],[x+.017,.654,z-.022],iron)
    }
  }
  for(const s of both) {
    m.box(s*1.532,.487,0,.117,.326,11.992,cedar)
    m.box(s*1.556,.295,0,.088,.153,11.999,black,10)
    for(const t of both) {
      const x=s*1.316,z=t*4.348
      m.box(x,.674,z,.187,.055,.487,blueSteel,metal)
      m.box(x,.769,z,.109,.177,.318,alloy,metal)
      m.box(x,.849,z,.133,.067,.577,blueSteel,metal)
      m.box(s*1.539,.586,t*5.72,.121,.133,.358,butter,lamp)
    }
  }
}

function arcade(m,far) {
  // Side profile of a late-eighties upright cabinet. The recessed screen
  // remains legible from a standing eye height.
  const sides=[[-.374,.03],[.447,.03],[.447,1.862],[-.269,1.939],[-.368,1.717],
    [-.215,1.64],[-.362,1.092],[-.49,1.03],[-.49,.879],[-.346,.786]]
  const pt=(s,i)=>[s*.399,sides[i][1],sides[i][0]]
  if(far) {
    m.box(0,.941,.061,.79,1.862,.719,deep)
    m.box(0,.953,-.378,.814,.156,.208,snow,paint)
    print(m,0,1.384,-.31,.642,.493,ice,lamp)
    print(m,0,1.79,-.31,.731,.153,pink,lit)
    return
  }
  for(let i=0;i<sides.length;i++){
    const j=(i+1)%sides.length
    const stripe=i===7||i===3||i===1
    m.quad(pt(-1,i),pt(1,i),pt(1,j),pt(-1,j),stripe?snow:deep,stripe?paint:0)
  }
  for(const s of both) {
    // Triangle fan from a point inside the cabinet's waist.
    const center=[.399*s,1.399,.39]
    for(let i=0;i<sides.length;i++) {
      const j=(i+1)%sides.length
      m.tri(center,pt(s,i),pt(s,j),i===4||i===5?deep:0xd9e4ec,i===4||i===5?0:paint)
      bar(m,pt(s,i),pt(s,j),.016,deep)
    }
    const panel=m.child()
    print(panel,0,0,0,.57,.829,deep)
    sunBadge(panel,0,.157,-.006,.215)
    label(panel,'TURBO',0,-.196,-.009,.086,butter,lit)
    for(let i=0;i<4;i++)print(panel,0,-.294-.023*i,-.008,.442-.074*i,.01,ice)
    m.add(panel,[s*.406,.571,.048],[0,-s*PI/2,0])
  }
  m.box(0,.043,0,.802,.086,.796,black)
  m.box(0,.503,-.375,.349,.422,.056,black)
  for(const s of both) {
    m.box(s*.085,.61,-.412,.113,.155,.066,alloy,metal)
    print(m,s*.085,.637,-.455,.066,.015,black)
    print(m,s*.085,.589,-.455,.063,.041,red,lit)
    m.box(s*.085,.422,-.422,.089,.092,.044,iron)
  }
  m.box(0,.987,-.3,.781,.114,.373,iron)
  post(m,.213,-.375,1.037,1.072,.057,black,10)
  post(m,.213,-.375,1.072,1.142,.018,alloy,metal,6)
  m.ellipsoid([.213,1.179,-.375],[.053,.052,.053],8,5,red,satin)
  for(let i=0;i<3;i++)post(m,-.057-i*.083,-.438+i*.015,1.041,1.096+i*.006,.033,[pink,gold,aqua][i],lamp,8)
  const marquee=m.child()
  print(marquee,0,0,0,.76,.197,deep)
  label(marquee,'TURBO',0,0,-.013,.111,butter,lit)
  for(const s of both)print(marquee,0,s*.088,-.013,.707,.009,pink,lit)
  m.add(marquee,[0,1.829,-.335],[.419,0,0])
  // A miniature road scene; all coloured facets, no atlas or network assets.
  const crt=m.child()
  print(crt,0,0,0,.738,.547,black)
  print(crt,0,0,-.007,.616,.459,0x293668,lit)
  sunBadge(crt,.044,.077,-.012,.112)
  for(let j=0;j<14;j++){
    const h=.033+.09*(.5+.5*sin(j*41))
    print(crt,(j-6.5)*.044,h*.5-.031,-.018,.043,h,0x132339,lit)
  }
  print(crt,0,-.125,-.023,.616,.208,0x931a6e,lit)
  for(let i=0;i<4;i++)print(crt,0,-.049-i*i*.017,-.026,.616,.005,ice,lit)
  crt.quad([-.241,-.229,-.031],[.244,-.229,-.031],[.023,-.021,-.031],[-.056,-.021,-.031],deep,lit)
  for(let i=0;i<4;i++)print(crt,.02-.008*i,-.198+.048*i,-.038,.009,.023,chalk,lit)
  print(crt,.113,-.188,-.042,.105,.047,red,lit)
  print(crt,.113,-.148,-.042,.068,.026,black)
  for(const s of both)print(crt,.113+s*.033,-.18,-.045,.025,.012,butter,lit)
  m.add(crt,[0,1.367,-.31],[.263,0,0])
}

function stage(m,far) {
  m.box(0,.38,0,15.77,.76,7.77,deep)
  m.box(0,3.657,3.446,14.412,6.072,.363,black)
  m.box(0,7.368,.156,15.884,.373,7.617,deep)
  for(const s of both) {
    m.box(s*6.148,2.094,-2.12,1.848,2.761,1.445,black)
    for(const t of both)m.box(7.494*s,4.123,3.37*t,.331,6.692,.342,alloy,metal)
  }
  sunBadge(m,0,4.22,3.241,2.136)
  if(far) {
    for(const s of both)m.box(6.181*s,5.507,3.122,1.095,2.105,.18,pink,lamp)
    return
  }
  m.box(0,7.364,-3.741,8.292,.844,.163,iron)
  label(m,'SOLARA LIVE',0,7.371,-3.844,.535,ice,lit)
  for(const s of both) {
    for(let i=0;i<8;i++){
      const h=.116+.48*(.5+.5*cos(i*2.7))
      m.box(s*(4.473+.421*i),7.327,-3.719,.269,h,.177,i%2?pink:butter,lit)
    }
  }
  m.box(0,.612,-3.892,15.511,.082,.062,pink,lamp)
  for(let i=0;i<21;i++){
    const x=(i-10)*.594,h=.685+2.057*(.5+.5*sin(i*10.4))
    print(m,x,1.2+h*.5,3.186,.511,h,0x293557)
    print(m,x,1.221+h,3.178,.511,.054,i%2?pink:aqua,lit)
  }
  // Truss, hanging lights, stacked speaker cabinets.
  for(const s of both) {
    m.box(s*7.62,4.304,-3.501,.106,6.308,.178,s<0?pink:ice,lit)
    for(const t of both) {
      m.box(s*7.051,4.141,t*3.411,.078,6.732,.143,blueSteel)
      for(let i=0;i<9;i++){
        const a=.808+i*.705
        bar(m,[s*7.051,a,t*3.403],[s*7.431,a+.693,t*3.403],.046,alloy)
        bar(m,[s*7.431,a,t*3.403],[s*7.051,a+.693,t*3.403],.046,alloy)
      }
    }
    for(let i=0;i<2;i++){
      const y=1.459+1.317*i,x=s*6.147
      cylinderZ(m,x,y,-2.916,-2.791,.599,12,iron)
      cylinderZ(m,x,y,-2.938,-2.892,.481,12,black)
      cylinderZ(m,x,y,-3.02,-2.921,.138,8,blueSteel,metal,.257)
    }
    m.box(6.15*s,2.128,-2.866,1.801,.094,.084,blueSteel)
    m.box(5.259*s,4.043,3.205,.66,4.523,.174,s>0?pink:ice,lamp)
    m.box(4.41*s,4.132,3.205,.22,4.353,.174,s<0?pink:ice,lamp)
    // Wedge monitors and their indicator LEDs.
    m.box(3.19*s,.985,-3.106,1.368,.4,.672,iron,0,-.261)
    m.box(3.19*s,.976,-3.434,.709,.066,.108,ice,lit)
    // Microphone stands.
    const x=2.192*s
    post(m,x,-.89,.777,2.22,.024,alloy,metal,6)
    post(m,x,-.89,.774,.818,.196,black,0,8)
    bar(m,[x-.41,2.331,-1.167],[x+.323,2.108,-.725],.023,alloy,metal)
    m.ellipsoid([x-.406,2.323,-1.158],[.064,.066,.119],8,4,iron,metal)
  }
  for(let i=0;i<9;i++) {
    const x=(i-4)*1.458
    bar(m,[x,7.276,-2.857],[x,6.918,-2.857],.068,iron)
    m.tube([x,7.018,-2.801],[x,6.65,-3.074],.201,8,iron)
    m.tube([x,6.651,-3.08],[x,6.61,-3.115],.167,8,[pink,butter,ice][i%3],lit)
  }
  // Drum kit and synth.
  m.box(0,.892,1.879,4.103,.27,2.502,iron)
  cylinderZ(m,0,1.458,.924,1.502,.476,14,flame,satin)
  cylinderZ(m,0,1.458,.902,.925,.405,14,chalk)
  sunBadge(m,0,1.458,.886,.246)
  for(const s of both) {
    const x=.959*s
    post(m,x,1.421,1.023,2.244,.034,alloy,metal,5)
    post(m,x,1.421,2.217,2.282,.387,0xffcb49,metal,10,.149)
    post(m,x*.481,1.623,1.565,1.966,.244,red,satin)
    post(m,x*.481,1.623,1.946,1.994,.247,pearl,metal)
    bar(m,[2.72,.775,1.212+.199*s],[4.225,1.667,1.212+.199*s],.044,alloy,metal)
    bar(m,[4.225,.775,1.212+.199*s],[2.72,1.667,1.212+.199*s],.044,alloy,metal)
  }
  m.box(3.489,1.705,1.204,1.872,.135,.564,black)
  m.box(3.489,1.77,1.303,1.638,.061,.366,chalk)
  for(let i=0;i<19;i++)m.box(2.781+i*.079,1.826,1.222,.038,.058,.162,black)
}
function volley(m,far) {
  for(const s of both) {
    post(m,4.5*s,0,-.073,2.636,.083,teal,satin,far?4:8)
    if(!far) {
      post(m,4.5*s,0,.012,1.564,.142,flame,11,8)
      post(m,4.5*s,0,1.45,1.502,.149,chalk,11)
      bar(m,[4.5*s,2.532,0],[4.052*s,2.413,0],.023,pearl)
      bar(m,[4.5*s,1.287,0],[4.052*s,1.428,0],.023,pearl)
    }
  }
  m.box(0,2.413,0,far?9:8.14,.074,.042,chalk)
  m.box(0,1.446,0,far?9:8.14,.061,.033,chalk)
  if(far)return
  for(let i=0;i<=54;i++)print(m,(i-27)*.15,1.935,0,.013,.941,deep)
  for(let i=1;i<7;i++)print(m,0,1.451+i*.137,.005,8.096,.013,deep)
  for(const s of both) {
    m.box(s*4.057,1.925,0,.054,1,.05,chalk)
    m.box(s*4.057,2.54,0,.034,.29,.034,flame)
  }
}
function court(m,far) {
  volley(m,far)
  for(const s of both) {
    m.box(4*s,.026,0,.093,.017,16.055,pearl)
    m.box(0,.027,8*s,8.071,.018,.087,pearl)
  }
}

const components={
  lighthouse,wheel,wheelBase,wheelRing,wheelPod:pod,dish,turbine,turbineBase,turbineRotor,
  crane,sailboat,cargo,lifeguard,parasol,fountain,kiosk,fuel,busstop,bench,lamp:streetLight,
  neon,mailbox,hydrant,bin,news,container,playground,ramp,
  tower,terminal,platform,hangar,runwaylight,floodlight,windsock,plane,airliner,
  pontoon,arcade,stage,volley,court
}
export function landmark(m,key,lod=0) {
  if(!Object.hasOwn(components,key))throw new Error('Unknown landmark '+key)
  components[key](m,lod>0)
  return m
}
