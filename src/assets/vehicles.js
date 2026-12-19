/**
 * Solara Bay Motor Works
 *
 * Original vehicles in metres. +Y up, -Z forward. Land vehicles are relative
 * to the ground plane. The speedboat uses the waterline instead. Wheel axles
 * run along local X. Full-detail wheels and helicopter rotors are separate
 * models so the game can steer them without rebuilding geometry.
 * A wheel entry is [x, y, z, radius, tyre width, steering axle].
 * The substitute first-person interior uses .driver as its eye point.
 */
function axles(...pairs) {
  return pairs.flatMap(([x,z,r,w,steer=false]) => [-1,1].map(s=>[s*x,r,z,r,w,steer]));
}
function spec(name,kind,width,height,length,driver,wheels=[],additional={}) {
  const [x,y,z] = driver;
  return {name,kind,width,height,length,driver,wheels,
    steering:[x,y-.347,z-.638],
    gauge:[x-.087,y-.342,z-.758],
    tach:[x+.087,y-.342,z-.758],
    ...additional};
}

export const VEHICLES = {
  comet: spec('Comet C12','car',2.02,1.175,4.52,[-0.395,1.009,-0.055],
    axles([0.811,-1.323,0.335,0.244,true],[0.827,1.295,0.353,0.302])),
  cab: spec('Brisa Taxi','car',1.91,1.67,4.86,[-0.402,1.312,-0.218],
    axles([0.781,-1.427,0.342,0.216,true],[0.781,1.428,0.342,0.222])),
  patrol: spec('Vigil SSP','car',1.97,1.61,4.98,[-0.411,1.259,-0.222],
    axles([0.805,-1.466,0.35,0.243,true],[0.805,1.461,0.35,0.25])),
  hatch: spec('Mica GT','car',1.7,1.415,3.686,[-0.358,1.237,-0.051],
    axles([0.7,-1.164,0.296,0.185,true],[0.7,1.118,0.296,0.19])),
  saloon: spec('Alto LX','car',1.87,1.418,4.704,[-0.397,1.241,-0.174],
    axles([0.765,-1.374,0.332,0.214,true],[0.765,1.386,0.332,0.214])),
  dune: spec('Dune 4×4','car',2.056,2.025,4.36,[-0.39,1.652,-0.212],
    axles([0.853,-1.351,0.436,0.323,true],[0.853,1.184,0.436,0.323])),
  volt: spec('Volt XR','car',2.086,1.133,4.72,[-0.386,0.976,-0.149],
    axles([0.852,-1.418,0.345,0.264,true],[0.858,1.359,0.366,0.328])),
  van: spec('Playa 240','truck',2.033,2.27,5.25,[-0.463,1.795,-1.37],
    axles([0.844,-1.732,0.376,0.229,true],[0.844,1.555,0.376,0.241])),
  freight: spec('Senda 8T','truck',2.56,3.596,7.36,[-0.567,2.474,-2.433],
    axles([0.99,-2.556,0.52,0.303,true],[1.013,1.995,0.52,0.429])),
  moto: spec('Cierzo 900','moto',0.79,1.202,2.066,[0,1.5,-0.19],
    [[0,0.303,-0.704,0.303,0.126,true],[0,0.319,0.706,0.319,0.196]],{
      seat:[0,.87,.22], steering:[0,1.015,-.36], gauge:[0,1.194,-.92], tach:null
    }),
  jet: spec('Nerea 24','boat',2.38,1.49,7.36,[-0.479,1.449,0.438],[],{
    steering:[-.479,1.023,-.208], gauge:[-.479,1.018,-.362], tach:null
  }),
  heli: spec('Ibis H5','heli',2.137,3.07,8.48,[-0.397,1.759,-1.257],[],{
    rotor:[0,2.996,0], tail:[0.181,1.979,4.381], steering:[-.397,1.306,-1.651], gauge:[-.397,1.306,-2.153], tach:null
  })
};

// Common materials and modelling helpers
const SIDES = [-1,1];
const TAU = Math.PI*2;
const BLACK = 0x101521, TRIM = 0x191f2c, RUBBER = 0x191b23, GRIP = 0x242730;
const ALLOY = 0xbfc4c9, CHROME = 0xd8d9d6, STEEL = 0x454954;
const GLASS = 0x142636, GLARE = 0x233d50, GASKET = 0x0c121c;
const LAMP = 0xfff0b5, RED = 0xfc2230, AMBER = 0xff8423;
const PAINT = 0xffffff, SHADE = 0xdddcdf, INSET = 0xb0b1bc;
const add = (a,b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
const lerp = (a,b,t) => a+(b-a)*t;
const mix = (a,b,t) => [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const mirror = (p,s=-1) => [s*p[0],p[1],p[2]];
const ray = (m,a,b,r,c,mat=0,n=6) => m.tube(a,b,r,n,c,mat,r,false);

function panel(m,a,b,c,d,col,mat=0) {
  // Allow the sides of lofted panels to close to a single vertex.
  if (a[0]!==b[0] || a[1]!==b[1] || a[2]!==b[2]) m.tri(a,b,c,col,mat);
  if (c[0]!==d[0] || c[1]!==d[1] || c[2]!==d[2]) m.tri(a,c,d,col,mat);
}

// Sweep an open or closed series of cross-sections along the Z axis. Each
// section has matching vertices in XY; a bevel costs just one extra edge.
function loft(m,sections,materials,closed=false,caps=null) {
  const count = sections[0].length;
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1], b=sections[i];
    for(let k=0;k<count-(closed?0:1);k++){
      const j=(k+1)%count, [color,mat=0]=materials[k%materials.length];
      panel(m,a[k],b[k],b[j],a[j],color,mat);
    }
  }
  if(caps)for(const ring of [sections[0],sections.at(-1)]) {
    // All capped sections are convex.
    for(let i=2;i<count;i++)m.tri(ring[0],ring[i-1],ring[i],...caps);
  }
}

// Chamfered strip running across a bumper or spoiler, tapered corners.
function blade(m,y,z,w,h,d,bevel,c,mat=0) {
  const zSign=z<0?-1:1;
  const x=w/2, zf=z+zSign*d/2, zb=z-zSign*d/2;
  const ring=[[-x,y-h/2,zb],[-x,y-h/2,zf-zSign*bevel],
    [-x+bevel,y-h/2,zf],[x-bevel,y-h/2,zf],[x,y-h/2,zf-zSign*bevel],[x,y-h/2,zb]];
  const top=ring.map(p=>add(p,[0,h,0]));
  loft(m,[ring,top],[[c,mat]],true,[c,mat]);
}

// Lathed profiles across the wheel axle. A radial vertex contains
// [axle offset, distance from axis, colour of next strip, material].
function lathe(m,axis,rings,n=20) {
  const point=([x,r],i)=>[axis*x,Math.cos(i*TAU/n)*r,Math.sin(i*TAU/n)*r];
  for(let j=1;j<rings.length;j++){
    const v=rings[j-1], w=rings[j];
    for(let i=0;i<n;i++) {
      const a=point(v,i),b=point(v,i+1),c=point(w,i+1),d=point(w,i);
      if(!v[1])m.tri(a,c,d,v[2],v[3]||0);
      else if(!w[1])m.tri(a,b,c,v[2],v[3]||0);
      else m.quad(a,b,c,d,v[2],v[3]||0);
    }
  }
}
function radial(axis,x,r,t){return [axis*x,r*Math.cos(t),r*Math.sin(t)]}

function spokeFace(m,s,h,r,n,rotorStyle,dark) {
  const tone=dark?0x637084:ALLOY;
  const x=h*.99;
  // Turned lip, contrasting dish and ventilated brake disc.
  lathe(m,s,[
    [h*.889,r*1.022,CHROME,2],[h*1.018,r,ALLOY,2],[h*1.018,r*.944,STEEL,2],
    [h*.855,r*.884,BLACK,10],[h*.52,r*.774,0x434959,2],[h*.52,0]
  ],n);
  const count = rotorStyle==='turbine'?22:rotorStyle==='cross'?5:
    rotorStyle==='split'?7:rotorStyle==='steel'?9:rotorStyle==='sport'?6:8;
  const turbine=rotorStyle==='turbine', steel=rotorStyle==='steel';
  const hubRadius=steel ? .5:turbine ? .275:.284;
  for(let i=0;i<count;i++){
    const da=TAU/count, t=i*da;
    const a=radial(s,x,r*hubRadius*.86,t);
    const b=radial(s,x,r*hubRadius*.86,t+da*(steel ? .82:.61));
    const sweep=turbine ? .145:steel?0:.071;
    const c=radial(s,h*.928,r*.952,t+sweep+da*(steel ? .66:turbine ? .55:.261));
    const d=radial(s,h*.928,r*.952,t+sweep);
    m.quad(a,b,c,d,turbine?0xb7a58d:tone,2);
    m.quad(a,d,add(d,[-s*.017,0,.002]),add(a,[-s*.014,0,.004]),STEEL,2);
    if(rotorStyle==='split'||rotorStyle==='sport'){
      m.quad(a,b,radial(s,h*.928,r*.953,t+.02),radial(s,h*.928,r*.953,t-.073),tone,2);
    }
  }
  lathe(m,s,[[x,r*hubRadius,tone,2],[h*1.06,r*hubRadius*.76,TRIM,2],[h*1.06,0]],steel?10:8);
  if(!steel)m.tube([s*h*1.062,0,0],[s*h*1.08,0,0],r*.114,6,turbine?0xe4ac4d:0xc2c5c6,2);
}

function motorcycleWheel(m,r,h) {
  lathe(m,1,[
    [-h*.69,r*.752,TRIM,10],[-h*.99,r*.834,GRIP,10],[-h*.916,r*.919,RUBBER,10],
    [-h*.53,r*.981,GRIP,10],[0,r,RUBBER,10],[h*.53,r*.981,GRIP,10],
    [h*.916,r*.919,GRIP,10],[h*.99,r*.834,TRIM,10],[h*.69,r*.752,STEEL,2],
    [h*.69,r*.703,BLACK,2],[-h*.69,r*.703,STEEL,2],[-h*.69,r*.752]
  ],22);
  for(const s of SIDES) {
    lathe(m,s,[
      [h*.694,r*.743,0xffb632,13],[h*.7,r*.708]
    ],22);
    for(let i=0;i<6;i++) {
      const t=i*TAU/6;
      m.quad(radial(s,.016,.026,t),radial(s,.016,.026,t+1),
        radial(s,h*.45,r*.734,t+.407),radial(s,h*.45,r*.734,t+.233),ALLOY,2);
    }
    const side=h*.846;
    lathe(m,s,[[side*.962,r*.46,ALLOY,2],[side,r*.439,0x626979,2],[side,r*.293]],12);
  }
  m.tube([-h*1.54,0,0],[h*1.54,0,0],.035,10,STEEL,2);
}

export function wheel(m,key,index) {
  const def=VEHICLES[key].wheels[index];
  if(!def)return;
  const [offset,,,r,width]=def;
  const s=Math.sign(offset),h=width*.5;
  if(key==='moto'){motorcycleWheel(m,r,h);return}
  const deep=key==='dune', commercial=['cab','van','freight'].includes(key);
  const style={comet:'turbine',volt:'split',hatch:'sport',saloon:'cross',dune:'cross'}[key]||
    (commercial||key==='patrol'?'steel':'mesh');
  const ratio=deep ? .528:commercial ? .579:key==='volt' ? .796:key==='comet' ? .703:.656;
  const n=key==='comet'||key==='volt'?24:commercial?16:20;
  const rim=r*ratio;
  lathe(m,s,[
    [-h*.8,0,BLACK,10],[-h*.824,r*.75,RUBBER,10],[-h*.984,r*.856,RUBBER,10],
    [-h*.89,r*.946,GRIP,10],[-h*.71,r,RUBBER,10],[h*.71,r,RUBBER,10],
    [h*.901,r*.962,GRIP,10],[h,r*lerp(1,ratio,.39),RUBBER,10],[h*.89,rim]
  ],n);
  spokeFace(m,s,h,rim,n,style,key==='patrol'||key==='dune'||key==='volt');
  if(deep)for(let i=0;i<n;i++) {
    const t=i*TAU/n;
    m.box(0,Math.cos(t)*(r-.017),Math.sin(t)*(r-.017),width*.91,.035,.086,GRIP,10,t,0,(i%2 ? .069:-.069));
  }
}

// Stations [Z, half breadth, deck height, depression along bonnet]. The
// shoulder, wheel openings and greenhouse all use the same interpolated rail.
const BODIES = {
  comet: {
    floor:.14, rail:.842, corners:.042,
    side:[
      [-2.26,.858,.529,.018],[-2.157,.934,.58,.023],[-1.755,.971,.693,.049],
      [-1.593,.981,.752,.065],[-1.323,.99,.777,.069],[-1.05,.98,.772,.028],
      [-.96,.978,.766,0],[-.48,.966,.753,0],[-.116,.954,.75,0],[.408,.962,.786,0],
      [.739,.986,.818,0],[1.098,1.005,.845,0],[1.328,1.01,.863,0],
      [1.764,1.004,.878,0],[2.102,.988,.891,0],[2.26,.936,.879,0]
    ],
    roof:[-1.024,-.199,.692,1.143,.435,.685,1.157,1.544],
    post:.265, quarter:.706
  },
  volt: {
    floor:.104, rail:.808, corners:.039,
    side:[
      [-2.36,.652,.411,.04],[-2.202,.922,.513,.06],[-1.939,.978,.639,.106],
      [-1.67,1.006,.76,.133],[-1.4,1.008,.796,.122],[-1.159,.994,.764,.04],
      [-1.05,.986,.732,0],[-.615,.946,.706,0],[-.139,.945,.726,0],
      [.438,.997,.767,0],[.901,1.025,.839,0],[1.361,1.043,.896,0],
      [1.866,1.032,.918,0],[2.205,.985,.897,0],[2.36,.878,.832,0]
    ],
    roof:[-1.12,-.317,.628,1.098,.298,.622,1.115,1.074],
    post:.113, quarter:.541
  },
  cab: {
    floor:.203, rail:.916, corners:.058,
    side:[
      [-2.43,.816,.845],[-2.285,.924,.875],[-1.496,.95,.924],[-.99,.951,.948],
      [.525,.955,.956],[1.618,.95,.993],[2.314,.924,.965],[2.43,.852,.93]
    ],
    roof:[-1.118,-.537,.746,1.465,.899,.752,1.473,1.576],
    post:.127, quarter:1.291
  },
  patrol: {
    floor:.169, rail:.911, corners:.056,
    side:[
      [-2.49,.914,.772],[-2.318,.962,.819],[-1.447,.977,.89],[-1.041,.976,.909],
      [.541,.979,.932],[1.627,.985,.991],[2.311,.958,.949],[2.49,.895,.907]
    ],
    roof:[-1.19,-.523,.725,1.411,.816,.724,1.421,1.64],
    post:.165, quarter:1.15
  },
  saloon: {
    floor:.179, rail:.904, corners:.049,
    side:[
      [-2.352,.791,.753],[-2.236,.903,.788],[-1.352,.932,.871],[-1.013,.935,.894],
      [.569,.935,.922],[1.639,.929,.946],[2.245,.894,.914],[2.352,.821,.891]
    ],
    roof:[-1.13,-.46,.695,1.39,.735,.707,1.4,1.527],
    post:.107, quarter:1.082
  },
  hatch: {
    floor:.164, rail:.924, corners:.053,
    side:[
      [-1.843,.723,.673],[-1.704,.81,.731],[-1.18,.838,.804],[-.754,.85,.85],
      [.595,.85,.899],[1.368,.843,.931],[1.771,.819,.936],[1.843,.749,.907]
    ],
    roof:[-.83,-.286,.659,1.381,1.15,.664,1.397,1.714],
    post:.352, quarter:1.299
  },
  dune: {
    floor:.394, rail:.916, corners:.043,
    side:[
      [-2.18,.832,1.06],[-2.083,.98,1.107],[-1.42,.985,1.142],[-.948,.95,1.157],
      [-.55,.93,1.167],[.555,.93,1.17],[1.414,1.003,1.191],[1.9,.916,1.185]
    ],
    roof:[-.926,-.635,.797,1.821,1.723,.812,1.833,1.896],
    post:.346, quarter:1.659
  },
  van: {
    floor:.227, rail:.952, corners:.045,
    side:[
      [-2.625,.898,1.026],[-2.502,.977,1.107],[-2.261,1.002,1.196],
      [-.86,1.016,1.201],[1.99,1.016,1.208],[2.532,1.01,1.207],[2.625,.944,1.196]
    ],
    roof:[-2.332,-1.856,.899,2.185,2.478,.91,2.206,2.596],
    post:-.843, quarter:-.788
  }
};

function station(body,z) {
  const {side}=body;
  let j=1;
  while(j<side.length-1&&side[j][0]<z) j++;
  const [z0,w0,h0,d0=0]=side[j-1], [z1,w1,h1,d1=0]=side[j];
  const t=(z-z0)/(z1-z0);
  return [lerp(w0,w1,t),lerp(h0,h1,t),lerp(d0,d1,t)];
}
function sill(body,z,y,s=1,raise=0) {
  const [w,h]=station(body,z);
  return [s*(w-.049*(h-body.corners-y)/(h-body.corners-body.floor)+raise),y,z];
}
function deck(body,z,s=1) {
  const [w,h,d]=station(body,z);
  return [s*w*body.rail,h-d,z];
}
function belt(body,z,s=1) {
  const [w,h]=station(body,z);
  return [s*w,h-body.corners,z];
}

function shell(m,key,paint=PAINT,mat=1) {
  const body=BODIES[key], {side,floor}=body;
  const ax=VEHICLES[key].wheels.filter(w=>w[0]>0);
  const cuts=side.map(p=>p[0]);
  const gaps=ax.map(([x,y,z,r,w])=>{
    const radius=r+(key==='dune' ? .077:.042);
    const n=10;
    for(let i=0;i<=n;i++)cuts.push(z-radius*Math.cos(i*Math.PI/n));
    return {y,z,radius,inside:x-w/2-.078};
  });
  const zs=[...new Set(cuts)].sort((a,b)=>a-b);
  const cross=z=>{
    const [w,h]=station(body,z);
    const edge=[w*.954,h-.008,z], shoulder=belt(body,z),flat=deck(body,z);
    return [mirror(shoulder),mirror(edge),mirror(flat),flat,edge,shoulder];
  };
  const top=side.map(p=>cross(p[0]));
  loft(m,top,[[paint,mat]]);
  for(const z of [zs[0],zs.at(-1)]) {
    const ring=cross(z);
    const low=sill(body,z,floor);
    m.quad(mirror(low),low,ring.at(-1),ring[0],paint,mat);
    for(let i=1;i<ring.length-2;i++){
      const a=ring[i], b=ring[i+1];
      // Cap the bevel as vertical strips to allow a recessed bonnet.
      const foot=p=>[p[0],ring[0][1],z];
      const p=foot(a),q=foot(b);
      if(i===1)m.tri(ring[0],a,p,paint,mat);
      m.quad(p,a,b,q,paint,mat);
      if(i===ring.length-3)m.tri(q,b,ring.at(-1),paint,mat);
    }
  }
  for(const s of SIDES) {
    for(let j=1;j<zs.length;j++) {
      const z0=zs[j-1],z1=zs[j],zm=(z0+z1)/2;
      const cut=gaps.find(g=>Math.abs(zm-g.z)<g.radius);
      const arch=z=>cut ? cut.y+Math.sqrt(Math.max(0,cut.radius**2-(z-cut.z)**2)):floor;
      const a=sill(body,z0,arch(z0),s), b=sill(body,z1,arch(z1),s);
      const c=belt(body,z1,s),d=belt(body,z0,s);
      m.quad(a,b,c,d,paint,mat);
      if(cut){
        const inset=p=>{
          const [,h,d]=station(body,p[2]);
          return [s*cut.inside,Math.min(p[1]-.009,h-d-.018),p[2]];
        };
        const A=inset(a),B=inset(b);
        m.quad(a,b,B,A,TRIM,10);
        m.tri(A,B,[A[0],floor,cut.z],BLACK,10);
        if(key!=='dune') {
          const lip=p=>[p[0]+s*.011,p[1]+.015,p[2]+(p[2]-cut.z)*.027];
          m.quad(a,b,lip(b),lip(a),paint,mat);
        }
      } else {
        const inner=p=>[p[0]-s*.041,p[1]-.021,p[2]];
        m.quad(a,b,inner(b),inner(a),BLACK,10);
        m.quad(inner(a),inner(b),[0,floor-.021,z1],[0,floor-.021,z0],BLACK,10);
      }
    }
    for(const g of gaps)for(const edge of SIDES) {
      const z=g.z+g.radius*edge, a=sill(body,z,floor,s), b=sill(body,z,g.y,s);
      m.quad(a,b,[s*g.inside,b[1],z],[s*g.inside,a[1],z],TRIM,10);
      m.tri([s*g.inside,g.y,z],[s*g.inside,floor,z],[s*g.inside,floor,g.z],BLACK,10);
    }
  }
}

// Raked, individually framed screens and a separate painted roof crown.
function screen(m,low,high,column,color=GLARE,paint=PAINT,mat=1) {
  const inset=(p,w)=>[p[0]-w,p[1],p[2]];
  const l=inset(low,column),h=inset(high,column);
  m.quad(mirror(l),l,h,mirror(h),color,3);
  for(const s of SIDES) {
    m.quad(mirror(l,s),mirror(low,s),mirror(high,s),mirror(h,s),paint,mat);
    ray(m,mirror(l,s),mirror(h,s),.009,GASKET,10,4);
  }
  ray(m,mirror(l),l,.013,GASKET,10,4);
  ray(m,mirror(h),h,.015,GASKET,10,4);
}
function glazing(m,key) {
  const body=BODIES[key];
  const [start,forward,fw,fh,back,rw,rh,end]=body.roof;
  const p=deck(body,start), q=[fw,fh,forward], r=[rw,rh,back], t=deck(body,end);
  const contrast=key==='patrol', camper=key==='van', safari=key==='dune';
  const roofCol=contrast?0xf3f1e7:safari?0xf9dfaa:PAINT;
  const roofMat=contrast||safari?13:1;
  const column=key==='volt' ? .05:safari||camper ? .07:.042;
  screen(m,p,q,column);
  if(camper){
    m.quad(mirror(r),r,t,mirror(t),PAINT,1);
  } else {
    screen(m,t,r,key==='comet' ? .106:key==='volt' ? .127:.094,GLASS);
  }
  const cap=camper ? .064:.018;
  const roof=([x,y,z])=>[[-x,y,z],[-x*.872,y+cap,z],[x*.872,y+cap,z],[x,y,z]];
  loft(m,[roof(q),roof(r)],[[roofCol,roofMat]],true);
  // Fill the shallow crown above the windscreen and rear window.
  for(const v of [q,r]) m.quad(...roof(v),roofCol,roofMat);
  const upper=z=>{
    if(z<=start)return p;
    if(z>=end)return t;
    if(z<=forward)return mix(p,q,(z-start)/(forward-start));
    if(z<=back)return mix(q,r,(z-forward)/(back-forward));
    return mix(r,t,(z-back)/(end-back));
  };
  const cuts=[...new Set([
    start,end,forward,back,body.post,body.quarter,
    ...body.side.map(v=>v[0]).filter(z=>z>start&&z<end)
  ])].sort((a,b)=>a-b);
  for(const s of SIDES){
    const blackRoof=key==='volt';
    for(let j=1;j<cuts.length;j++) {
      const z0=cuts[j-1],z1=cuts[j];
      const a=deck(body,z0,s), b=deck(body,z1,s), c=mirror(upper(z1),s),d=mirror(upper(z0),s);
      const fill=z0>=body.quarter;
      if(fill) {
        panel(m,a,d,c,b,blackRoof?TRIM:contrast?roofCol:PAINT,blackRoof?2:contrast?13:1);
      } else {
        const a1=mix(a,d,.048),b1=mix(b,c,.048),a2=mix(a,d,.948),b2=mix(b,c,.948);
        panel(m,a,a1,b1,b,GASKET,10);
        panel(m,a1,a2,b2,b1,z0>=body.post?GLASS:GLARE,3);
        panel(m,a2,d,c,b2,GASKET,10);
      }
    }
    const post=body.post,quarter=body.quarter;
    const foot=deck(body,post,s), head=mirror(upper(post),s);
    const capPt=mirror(upper(quarter),s);
    const up=deck(body,quarter,s);
    ray(m,foot,head,safari ? .039:camper ? .034:.024,TRIM,10,5);
    ray(m,up,capPt,.019,TRIM,10,5);
    ray(m,mirror(q,s),mirror(r,s),.014,blackRoof?BLACK:roofCol,blackRoof?10:roofMat,5);
    ray(m,mirror(q,s),mirror(p,s),.019,PAINT,1,6);
    if (!camper) ray(m,mirror(r,s),mirror(t,s),.019,PAINT,1,6);
  }
}

export function vehicle(m,key,lod=0) {
  if(lod>0){ distant(m,key,lod);return }
  if(BODIES[key]){
    shell(m,key);
    glazing(m,key);
  }
  switch(key) {
    case 'comet': comet(m); break;
    case 'volt': volt(m); break;
    case 'cab': case 'saloon': case 'hatch': case 'patrol': passenger(m,key); break;
    case 'dune': offroad(m); break;
    case 'van': van(m); break;
    case 'freight': boxTruck(m); break;
    case 'moto': motorcycle(m); break;
    case 'jet': speedboat(m); break;
    case 'heli': helicopter(m); break;
  }
}

// Detail sheets are projected onto the flank at each break in the body
// profile. This keeps painted mouldings attached on tapered fenders.
function sideStrip(m,b,s,z0,z1,y0,y1,width,c,mat=0,out=.008) {
  const segments=[z0,...b.side.map(p=>p[0]).filter(z=>z>z0&&z<z1),z1];
  const p=(z,r)=>sill(b,z,lerp(y0,y1,(z-z0)/(z1-z0))+r*width,s,out);
  for(let i=1;i<segments.length;i++){
    const a=segments[i-1],d=segments[i];
    m.quad(p(a,0),p(d,0),p(d,1),p(a,1),c,mat);
  }
}
function seam(m,b,s,zy,color=TRIM,r=.005) {
  const p=([z,y])=>sill(b,z,y,s,.004);
  for(let i=1;i<zy.length;i++)ray(m,p(zy[i-1]),p(zy[i]),r,color,0,4);
}
function doorGrip(m,b,s,z,y,color=TRIM,mat=0) {
  const [x]=sill(b,z,y,s,.009);
  m.box(x,y,z,.025,.048,.161,GASKET,10);
  m.box(x+s*.014,y+.008,z,.023,.024,.153,color,mat);
}
function wingMirrors(m,b,tall=false,col=PAINT,mat=1) {
  const z=b.roof[0]+(b.roof[1]-b.roof[0])*.43;
  const [x,y]=deck(b,z);
  for(const s of SIDES) {
    const anchor=[x*s,y+.014,z];
    const mx=(x+(tall ? .242:.219))*s, my=y+(tall ? .141:.089), mz=z-.033;
    const w=tall ? .144:.185, h=tall ? .23:.098;
    m.tube(anchor,[mx-s*.042,my-.019,mz],.024,6,TRIM,10,.031);
    m.box(mx,my,mz,w,h,.101,col,mat,0,-s*.156);
    m.box(mx+s*.009,my,mz+.054,w*.917,h*.84,.015,BLACK,10,0,-s*.156);
    m.box(mx+s*.012,my,mz+.064,w*.827,h*.735,.011,0x829caf,3,0,-s*.156);
  }
}

function face(m,x,y,z,w,h,color,mat=0) {
  m.quad([x-w*.5,y-h*.5,z],[x+w*.5,y-h*.5,z],[x+w*.5,y+h*.5,z],[x-w*.5,y+h*.5,z],color,mat);
}
function plate(m,y,z,x=0,light=false) {
  const f=z<0?-1:1;
  const ink=light?0x192039:0xf9dc95;
  m.box(x,y,z,.451,.148,.021,STEEL,2);
  face(m,x,y,z+.013*f,.436,.132,light?0xece7cc:0x101829,13);
  const mark=(cx,cy,w,h)=>face(m,x+cx,y+cy,z+.017*f,w,h,ink);
  for(const t of [-.118,-.012]) {
    mark(t,.033,.059,.014);
    mark(t,-.007,.014,.066);
  }
  mark(-.065,0,.014,.08);
  const stem=(a,b,c,d)=>{
    const p=(i,j)=>[x+i,y+j,z+.018*f];
    m.quad(p(a-.007,b),p(c-.007,d),p(c+.007,d),p(a+.007,b),ink);
  };
  stem(.017,-.04,.046,.039); stem(.046,.039,.074,-.04);
  mark(.046,-.016,.031,.011);
  mark(.096,0,.013,.08); mark(.145,0,.013,.08);
  stem(.097,.04,.144,-.04);
  for(const s of SIDES)mark(s*.189,.039,.011,.011);
}
function pipe(m,x,y,z,r=.049) {
  m.tube([x,y,z-.132],[x,y,z],r,10,CHROME,2,r*1.084,false);
  m.tube([x,y,z],[x,y,z+.003],r*.931,10,BLACK,10);
}
function louvres(m,b,number,width=.925,paint=TRIM,mat=10) {
  const [,,,,z,x,y,end]=b.roof;
  const a=[x,y,z],d=deck(b,end);
  for(let i=0;i<number;i++) {
    const [xx,yy,zz]=mix(a,d,(i+.71)/(number+.8));
    const gap=(end-z)/(number+.8);
    m.box(0,yy+.023,zz,xx*width*2,.031,gap*.761,paint,mat,.109);
  }
}

function comet(m) {
  const b=BODIES.comet;
  wingMirrors(m,b);
  louvres(m,b,8,.886);
  // Long blade over the rear engine deck, three illuminated light ribbons.
  blade(m,.892,2.214,1.914,.087,.164,.062,TRIM,10);
  m.box(0,.68,2.259,1.832,.303,.045,BLACK,10);
  for(let i=0;i<3;i++) {
    const yy=.587+i*.086;
    face(m,0,yy,2.284,1.796,.035,0x611324,13);
    for(const s of SIDES)for(let k=0;k<2;k++){
      const x=s*(.476+k*.284);
      face(m,x,yy,2.288,.273,.058,0x9d1528,13);
      face(m,x,yy,2.292,.263,.034,RED,6);
      face(m,x,yy+.006,2.296,.253,.009,0xff8065,6);
    }
  }
  face(m,0,.689,2.289,.086,.013,ALLOY,2);
  face(m,0,.67,2.289,.017,.041,ALLOY,2);
  blade(m,.443,2.242,1.918,.15,.142,.065,PAINT,1);
  m.box(0,.245,2.249,1.756,.208,.089,BLACK,10);
  for(let i=-4;i<=4;i++) m.box(i*.106,.203,2.285,.012,.123,.082,STEEL,2,-.108);
  plate(m,.377,2.321);
  for(const s of SIDES) {
    pipe(m,s*.611,.236,2.343,.052);
    pipe(m,s*.737,.236,2.343,.052);
    // Air scoops sweeping back from the door seam.
    const S=(z,y,r=.011)=>sill(b,z,y,s,r);
    const p=S(-.845,.481),q=S(.712,.558),r=S(.776,.219),u=S(-.595,.252);
    m.quad(p,q,r,u,SHADE,1);
    m.quad(S(.206,.524,.029),S(.745,.579,.029),S(.782,.228,.029),S(.242,.239,.029),BLACK,10);
    for(let i=0;i<4;i++) {
      const t=i/3;
      const front=lerp(-.758,-.569,t), yf=lerp(.469,.268,t),yr=lerp(.557,.249,t);
      sideStrip(m,b,s,front,.754,yf,yr,.019,PAINT,1,.041);
      sideStrip(m,b,s,front,.754,yf-.014,yr-.014,.014,INSET,1,.039);
    }
    seam(m,b,s,[[-.865,.705],[-.824,.499],[-.717,.242],[-.645,.216],[.382,.216],[.421,.729]]);
    doorGrip(m,b,s,.234,.656,STEEL,2);
    sideStrip(m,b,s,-.895,.871,.158,.158,.061,SHADE,1,.018);
    sideStrip(m,b,s,-.911,.88,.14,.14,.026,TRIM,10,.025);
    sideStrip(m,b,s,-2.131,-1.876,.339,.339,.045,AMBER,s===-1?14:15);
    sideStrip(m,b,s,1.912,2.118,.411,.411,.047,RED,6);
    // Flush headlamp doors with small gaps on the bonnet.
    const hood=(x,z,h)=>{
      const [,y,d]=station(b,z);
      return [s*x,y-d+h,z];
    };
    m.quad(hood(.469,-2.14,.005),hood(.772,-2.14,.005),hood(.802,-1.784,.005),hood(.503,-1.784,.005),TRIM,10);
    m.quad(hood(.481,-2.127,.009),hood(.76,-2.127,.009),hood(.786,-1.795,.009),hood(.516,-1.795,.009),PAINT,1);
    for(let i=0;i<4;i++){
      const z=-1.349+i*.053;
      m.quad(hood(.384,z,.008),hood(.681,z,.008),hood(.681,z+.025,.008),hood(.384,z+.025,.008),TRIM,10);
    }
    // Rectangular lamp clusters nested in the sculpted nose.
    m.box(s*.599,.387,-2.262,.462,.119,.042,BLACK,10);
    face(m,s*.552,.389,-2.286,.321,.071,LAMP,7);
    face(m,s*.775,.389,-2.286,.071,.071,AMBER,s===-1?14:15);
  }
  blade(m,.146,-2.218,1.883,.069,.162,.113,BLACK,10);
  m.box(0,.229,-2.257,1.039,.094,.044,TRIM,10);
  for(let i=-5;i<=5;i++)face(m,i*.089,.228,-2.282,.015,.077,BLACK,10);
  m.box(0,.424,-2.267,.067,.041,.018,CHROME,2);
}

function roundLamp(m,x,y,z,r,c=LAMP,mat=7,ring=ALLOY) {
  const d=z<0?-1:1;
  m.tube([x,y,z-.023*d],[x,y,z+.014*d],r,10,ring,2);
  m.tube([x,y,z+.013*d],[x,y,z+.026*d],r*.806,10,c,mat,r*.743);
}
function spoiler(m,y,z,width,height,mat=1,col=PAINT,pedestal=.076) {
  for(const s of SIDES) {
    m.box(s*width*.291,y+height*.415,z-.034,pedestal,height*1.168,.111,TRIM,2,.271);
    m.box(s*width*.483,y+height+.013,z,.029,.127,.289,col,mat,.076);
  }
  m.box(0,y+height,z,width,.045,.243,col,mat,-.091);
  m.box(0,y+height+.019,z+.103,width*.953,.029,.049,TRIM,10,-.091);
}
function volt(m) {
  const b=BODIES.volt;
  wingMirrors(m,b,false,TRIM,2);
  // Tinted canopy, raked fins and mid-engine cover.
  louvres(m,b,5,.82);
  spoiler(m,.874,2.088,1.941,.164,2,TRIM);
  for(const s of SIDES) {
    const p=(x,z,h=.009)=>{
      const [,y,d]=station(b,z);
      return [s*x,y-d+h,z];
    };
    m.quad(p(.105,1.079),p(.651,1.162),p(.611,1.779),p(.105,1.835),BLACK,10);
    for(let i=0;i<7;i++) {
      const z=1.156+i*.091;
      m.quad(p(.14,z,.026),p(.584,z,.026),p(.575,z+.037,.026),p(.14,z+.037,.026),STEEL,2);
    }
    const a=deck(b,.441,s),d=deck(b,1.568,s);
    const y=[s*.67,1.071,.388];
    m.tri(a,y,d,SHADE,1);
    m.tri(y,d,p(.546,1.128),PAINT,1);
    m.box(s*.536,.615,2.35,.661,.284,.061,BLACK,10);
    for(let k=0;k<2;k++) {
      const x=s*(.384+k*.289);
      roundLamp(m,x,.637,2.382,.118,RED,6,0x821f35);
      m.tube([x,.637,2.411],[x,.637,2.417],.047,8,BLACK,10);
    }
    pipe(m,s*.091,.235,2.47,.072);
    for(let k=0;k<3;k++)m.box(s*(.408+k*.16),.183,2.39,.024,.195,.211,TRIM,2,-.26);
    // Negative side scoop and two-tone sill.
    const S=(z,y,r=.02)=>sill(b,z,y,s,r);
    m.quad(S(.722,.745),S(-.494,.234),S(-.198,.167),S(.883,.238),BLACK,10);
    m.quad(S(.771,.794,.031),S(-.603,.253,.031),S(-.361,.292,.031),S(.774,.694,.031),PAINT,1);
    m.quad(S(.838,.667,.038),S(.113,.298,.038),S(.361,.32,.038),S(.883,.479,.038),STEEL,2);
    sideStrip(m,b,s,-.938,.875,.111,.134,.076,TRIM,10,.041);
    sideStrip(m,b,s,-.912,.877,.127,.148,.019,PAINT,12,.048);
    seam(m,b,s,[[-.836,.64],[-.795,.25],[-.524,.222],[.159,.495],[.228,.693]]);
    doorGrip(m,b,s,.073,.626);
    sideStrip(m,b,s,-2.047,-1.902,.374,.439,.032,AMBER,s===-1?14:15);
    sideStrip(m,b,s,1.967,2.23,.37,.407,.031,RED,6);
    // Swept projector lamps on the bonnet.
    const A=p(.416,-2.278,.009),B=p(.714,-2.205,.012),C=p(.803,-1.947,.017),D=p(.671,-1.943,.016);
    m.quad(A,B,C,D,GASKET,10);
    for(let i=0;i<2;i++) {
      const t=.133+i*.366;
      const edge=(u,v)=>add(mix(mix(A,D,u),mix(B,C,u),v),[0,.011,0]);
      m.quad(edge(t,.106),edge(t,.912),edge(t+.179,.912),edge(t+.179,.106),LAMP,7);
    }
    m.quad(p(.252,-1.896,.013),p(.551,-1.896,.013),p(.562,-1.67,.013),p(.276,-1.67,.013),TRIM,10);
    m.quad(p(.276,-1.67,.013),p(.562,-1.67,.013),p(.566,-1.441,.013),p(.29,-1.441,.013),TRIM,10);
    for(let i=0;i<3;i++){
      const z=-1.833+i*.123;
      m.quad(p(.288,z,.024),p(.542,z,.024),p(.542,z+.034,.024),p(.298,z+.034,.024),STEEL,2);
    }
  }
  blade(m,.123,-2.267,1.939,.066,.328,.229,BLACK,10);
  m.box(0,.248,-2.358,1.208,.112,.021,TRIM,10);
  for(let i=-6;i<=6;i++)face(m,i*.089,.248,-2.373,.017,.106,STEEL,2);
  blade(m,.205,2.315,1.84,.193,.181,.076,BLACK,10);
  plate(m,.404,2.411,0,true);
  m.box(0,.729,2.375,.361,.037,.032,RED,6);
}

function taxiLabel(m,y,z) {
  const f=z<0?-1:1;
  const stroke=(x,h,w,d)=>face(m,f*x,h+y,z,w,d,BLACK);
  stroke(-.108,.039,.061,.014);
  stroke(-.108,0,.014,.089);
  const slash=(x,a,b)=>{
    m.quad([f*(x+a-.008),y-.046,z],[f*(x+a+.008),y-.046,z],
      [f*(x+b+.008),y+.046,z],[f*(x+b-.008),y+.046,z],BLACK);
  };
  slash(-.035,-.028,0); slash(-.035,.028,0);
  stroke(-.035,-.012,.037,.015);
  slash(.046,-.024,.024);slash(.046,.024,-.024);
  stroke(.107,0,.016,.093);
}
function taxiGear(m) {
  m.box(0,1.488,.064,.514,.047,.269,BLACK,10);
  m.box(0,1.577,.064,.403,.148,.181,0xffcf56,5);
  taxiLabel(m,1.577,-.03);
  taxiLabel(m,1.577,.158);
  for(const s of SIDES){
    const b=BODIES.cab;
    sideStrip(m,b,s,-.986,1.008,.648,.648,.104,0xf5ebca,13);
    for(let i=0;i<36;i++){
      const z=-.984+i*.055, y=.648+(i%2)*.052;
      sideStrip(m,b,s,z,z+.055,y,y,.052,BLACK,10,.014);
    }
  }
}

function policeGear(m) {
  const b=BODIES.patrol;
  // Light bar with two contrasting strobe channels.
  m.box(0,1.483,-.028,1.261,.073,.254,TRIM,10);
  for(const s of SIDES) {
    const red=s<0;
    for(let i=0;i<3;i++)
      m.box(s*(.186+i*.172),1.558,-.028,.165,.105,.224,red?0xff233c:0x287eff,red?8:9);
    const p=(z,y,o=.011)=>sill(b,z,y,s,o);
    m.quad(p(-1.005,.265),p(1.013,.265),p(1.037,.864),p(-1.027,.864),0xfff9e5,13);
    sideStrip(m,b,s,-1.027,1.026,.722,.723,.049,0x1b3663,13,.022);
    sideStrip(m,b,s,-1.025,1.03,.692,.693,.018,0xf2bc57,13,.022);
    const badge=(scale,c,offset)=>{
      const pt=(z,y)=>p(-.416+z*scale,.511+y*scale,offset);
      m.quad(pt(-.151,-.025),pt(.151,-.025),pt(.141,.143),pt(-.141,.143),c,13);
      m.tri(pt(-.151,-.025),pt(.151,-.025),pt(0,-.169),c,13);
    };
    badge(1,0x12274f,.023);badge(.823,0xe7be62,.027);badge(.648,0x1f3760,.031);
    for(let j=0;j<5;j++){
      const a=j*TAU/5;
      const pt=(r,t)=>p(-.416+r*Math.sin(t),.518+r*Math.cos(t),.036);
      m.tri(pt(.084,a),pt(.044,a+TAU*.331),pt(.044,a-TAU*.331),0xffcd6e,2);
    }
    // Push bars and grille strobes.
    m.box(s*.417,.501,-2.57,.059,.479,.091,BLACK,10,.046);
    face(m,s*.253,.632,-2.556,.138,.059,red?0xff233c:0x287eff,red?8:9);
  }
  m.box(0,1.564,-.028,.201,.102,.189,0xfff1c8,7);
  m.box(0,.387,-2.592,1.065,.058,.081,STEEL,2);
  ray(m,[.623,.954,1.877],[.623,1.644,2.023],.007,TRIM,10);
}

function passenger(m,key) {
  const b=BODIES[key], patrol=key==='patrol', cab=key==='cab', hatch=key==='hatch';
  const [front,frontW,frontH]=b.side[0], [rear,rearW,rearH]=b.side.at(-1);
  const nose=frontH-.167,tail=rearH-.199;
  const bright=cab||key==='saloon';
  wingMirrors(m,b,false,bright?CHROME:TRIM,bright?2:10);
  blade(m,b.floor+.168,front+.011,frontW*2+.108,.129,.155,.067,TRIM,10);
  blade(m,b.floor+.133,rear-.025,rearW*2+.098,.134,.191,.079,TRIM,10);
  if(bright) {
    face(m,0,b.floor+.195,front-.069,frontW*1.932,.027,CHROME,2);
    face(m,0,b.floor+.163,rear+.074,rearW*1.917,.026,CHROME,2);
  }
  const grille=hatch ? .563:.74;
  m.box(0,nose,front-.008,grille,.196,.043,BLACK,10);
  const grilleMat=bright?CHROME:STEEL;
  for(let j=-5;j<=5;j++) {
    if(bright)face(m,j*grille*.084,nose,front-.033,.017,.162,grilleMat,2);
    else face(m,0,nose+j*.015,front-.033,grille*.965,.005,grilleMat,2);
  }
  m.box(0,nose,front-.038,.069,.055,.021,ALLOY,2);
  plate(m,hatch ? .59:.54,rear+.026,0,bright);
  const left=key==='hatch'?-.746:patrol?-1.057:cab?-1.009:-.995;
  const stop=hatch ? .667:1.027;
  for(const s of SIDES) {
    const tx=s*(rearW-.225);
    m.box(tx,tail,rear+.023,.391,.174,.057,0x42172b,13);
    face(m,tx+s*.139,tail,rear+.055,.079,.132,AMBER,s===-1?14:15);
    face(m,tx-s*.043,tail+.026,rear+.055,.266,.076,RED,6);
    face(m,tx-s*.083,tail-.038,rear+.055,.149,.034,0xe1e0cf,7);
    if(cab||patrol) {
      m.box(s*(frontW-.215),nose,front-.009,.388,.173,.045,STEEL,2);
      for(let j=0;j<2;j++)
        face(m,s*(frontW-.314+j*.152),nose,front-.036,.139,.118,LAMP,7);
      face(m,s*(frontW-.056),nose,front-.036,.044,.127,AMBER,s===-1?14:15);
    } else {
      const x=hatch ? .515:.552;
      if(hatch)roundLamp(m,s*x,nose,front-.024,.117);
      else for(let j=0;j<2;j++)roundLamp(m,s*(x-.074+j*.172),nose,front-.018,.084);
      face(m,s*(frontW-.046),nose,front-.027,.061,.108,AMBER,s===-1?14:15);
    }
    const bottom=b.floor+.069;
    const A=belt(b,left)[1], B=belt(b,stop)[1];
    const trim=bright?CHROME:TRIM,mat=bright?2:10;
    seam(m,b,s,[[left,A],[left+.029,bottom+.069],[left+.09,bottom],[stop-.163,bottom],[stop-.047,bottom+.172],[stop,B]]);
    if(!hatch){
      seam(m,b,s,[[b.post,bottom],[b.post,.554],[b.post,belt(b,b.post)[1]]],TRIM,patrol ? .009:.005);
      doorGrip(m,b,s,stop-.224,B-.098,trim,mat);
    }
    doorGrip(m,b,s,b.post-.161,belt(b,b.post)[1]-.079,trim,mat);
    sideStrip(m,b,s,left-.011,stop-.029,b.floor+.174,b.floor+.174,.046,TRIM,10,patrol ? .023:.012);
    sideStrip(m,b,s,left-.012,stop-.031,b.floor+.176,b.floor+.176,.011,bright?ALLOY:0xbabbbc,bright?2:12,patrol ? .026:.016);
    sideStrip(m,b,s,front+.097,left-.814,b.floor+.173,b.floor+.173,.041,TRIM,10);
    sideStrip(m,b,s,stop+.845,rear-.069,b.floor+.153,b.floor+.153,.044,TRIM,10);
    if(hatch){
      sideStrip(m,b,s,-.772,.752,.434,.44,.037,PAINT,12);
      sideStrip(m,b,s,-.772,.752,.497,.5,.015,PAINT,12);
      sideStrip(m,b,s,1.511,1.755,.451,.451,.059,RED,6);
    }
    if(s<0||patrol)pipe(m,s*(rearW-.222),b.floor+.026,rear+.117,.041);
  }
  if(hatch) {
    m.box(0,1.403,1.193,1.396,.042,.217,TRIM,10,-.085);
    m.box(0,.834,rear+.021,.289,.056,.046,BLACK,10);
    ray(m,[.03,.975,1.686],[-.482,1.188,1.475],.012,BLACK,10);
  }
  if(cab)taxiGear(m);
  if(patrol)policeGear(m);
}

function archTrim(m,s,x,y,z,r,thick,c=TRIM,mat=10) {
  const edge=(t,radius,off=0)=>[s*(x+off),y+Math.sin(t)*radius,z-Math.cos(t)*radius];
  for(let i=0;i<10;i++) {
    const t=i*Math.PI/10,u=(i+1)*Math.PI/10;
    m.quad(edge(t,r),edge(u,r),edge(u,r+thick),edge(t,r+thick),c,mat);
    m.quad(edge(t,r+thick),edge(u,r+thick),edge(u,r+thick,-.103),edge(t,r+thick,-.103),c,mat);
    m.quad(edge(t,r),edge(u,r),edge(u,r,-.101),edge(t,r,-.101),GASKET,10);
  }
}
function rack(m,w,y,z,d) {
  const h=.116;
  for(const s of SIDES) {
    const x=s*w/2;
    m.box(x,y+.047,z,.045,.099,d,TRIM,10);
    ray(m,[x,y+h,z-d/2],[x,y+h,z+d/2],.024,STEEL,2);
    ray(m,[-w/2,y+h,z-s*d/2],[w/2,y+h,z-s*d/2],.024,STEEL,2);
  }
  for(let i=-2;i<=2;i++)m.box(0,y+.045,z+i*d*.222,w,.043,.063,TRIM,10);
}
function offroad(m) {
  const b=BODIES.dune;
  wingMirrors(m,b,true,TRIM,10);
  rack(m,1.473,1.85,.54,1.974);
  blade(m,.485,-2.16,2.035,.188,.211,.098,TRIM,10);
  blade(m,.467,1.892,2,.174,.172,.074,TRIM,10);
  m.box(0,.841,-2.175,1.61,.337,.074,STEEL,2);
  for(let i=-5;i<=5;i++)face(m,i*.081,.835,-2.218,.044,.294,BLACK,10);
  m.tube([0,1.018,1.881],[0,1.018,2.168],.405,20,RUBBER,10);
  m.tube([0,1.018,2.169],[0,1.018,2.185],.23,16,STEEL,2);
  m.tube([0,1.018,2.188],[0,1.018,2.235],.089,8,TRIM,10);
  for(let i=0;i<6;i++) {
    const a=TAU*i/6;
    m.tube([.161*Math.cos(a),1.018+.161*Math.sin(a),2.182],
      [.161*Math.cos(a),1.018+.161*Math.sin(a),2.193],.036,6,BLACK,10);
  }
  plate(m,.572,1.988,.465);
  for(const s of SIDES) {
    roundLamp(m,.632*s,.831,-2.226,.141,LAMP,7,BLACK);
    face(m,.635*s,.621,-2.217,.137,.063,AMBER,s===-1?14:15);
    m.box(.463*s,.631,-2.294,.047,.481,.068,STEEL,2);
    m.box(.245*s,.498,-2.272,.088,.089,.147,0xb15732,13);
    m.box(.777*s,.877,1.897,.153,.437,.066,TRIM,10);
    face(m,.777*s,.914,1.939,.113,.191,RED,6);
    face(m,.777*s,.766,1.939,.113,.069,AMBER,s===-1?14:15);
    m.box(.94*s,.353,-.084,.203,.081,1.307,TRIM,10);
    m.box(1.026*s,.372,-.084,.032,.024,1.308,STEEL,2);
    archTrim(m,s,1.038,.436,-1.351,.503,.072);
    archTrim(m,s,1.038,.436,1.184,.503,.072);
    seam(m,b,s,[[-.756,1.098],[-.756,.527],[.345,.527],[.345,1.107]]);
    doorGrip(m,b,s,.169,1.011,ALLOY,2);
    for(let i=0;i<2;i++) {
      const y=.637+i*.309;
      m.box(s*.927,y,-.73,.049,.045,.117,TRIM,10);
      sideStrip(m,b,s,-.797,.621,.665+i*.084,.749+i*.084,.061,PAINT,i?12:13,.016);
    }
    m.box(s*.416,1.161,-1.616,.029,.038,.263,TRIM,10);
  }
  m.box(0,.853,-2.293,.963,.053,.063,STEEL,2);
  // Raised snorkel runs up the passenger A-pillar.
  m.tube([.961,.985,-1.019],[.859,1.814,-.731],.047,8,TRIM,10);
  m.box(.857,1.853,-.716,.121,.113,.191,TRIM,10,0,0,.108);
}

function van(m) {
  const b=BODIES.van;
  wingMirrors(m,b,true,TRIM,10);
  blade(m,.397,-2.605,1.962,.186,.185,.092,TRIM,10);
  blade(m,.351,2.609,1.954,.144,.186,.063,TRIM,10);
  m.box(0,.764,-2.626,.932,.263,.056,STEEL,2);
  for(let i=0;i<5;i++)face(m,0,.679+i*.045,-2.66,.916,.022,BLACK,10);
  m.box(0,.798,-2.663,.072,.089,.026,ALLOY,2);
  for(const s of SIDES) {
    m.box(.68*s,.756,-2.635,.371,.211,.045,TRIM,10);
    face(m,.643*s,.759,-2.663,.246,.151,LAMP,7);
    face(m,.815*s,.759,-2.663,.061,.152,AMBER,s===-1?14:15);
    const rearX=.839*s;
    m.box(rearX,.887,2.61,.137,.501,.068,TRIM,10);
    face(m,rearX,.906,2.649,.112,.206,RED,6);
    face(m,rearX,1.064,2.649,.112,.088,AMBER,s===-1?14:15);
    face(m,rearX,.722,2.649,.112,.062,0xf5dfbe,13);
    const rear=(x,y)=>[x*s,y,2.598-(y-1.197)*.117+.011];
    m.quad(rear(.052,1.324),rear(.741,1.324),rear(.741,2.063),rear(.052,2.063),TRIM,10);
    m.quad(add(rear(.081,1.357),[0,0,.008]),add(rear(.714,1.357),[0,0,.008]),
      add(rear(.714,2.034),[0,0,.008]),add(rear(.081,2.034),[0,0,.008]),GLASS,3);
    sideStrip(m,b,s,-1.284,1.103,.38,.38,.071,TRIM,10,.011);
    sideStrip(m,b,s,-2.477,2.517,.942,1.027,.073,0xf9ead0,13,.012);
    sideStrip(m,b,s,-2.477,2.517,.886,.971,.037,PAINT,12,.013);
    seam(m,b,s,[[-2.312,1.137],[-2.312,.783],[-1.85,.831],[-1.239,.776],
      [-1.208,.312],[-.844,.312],[-.844,1.155]]);
    doorGrip(m,b,s,-1.028,1.086);
    seam(m,b,s,[[-.733,1.147],[-.733,.343],[.854,.343],[.854,1.148]]);
    doorGrip(m,b,s,-.524,1.088);
    // Sliding door seals and coloured inset panel.
    const skin=(z,y,r=.011)=>{
      const [x,base]=deck(b,z);
      const topX=lerp(.899,.91,(z+1.856)/4.334);
      return [s*(lerp(x,topX,(y-base)/(2.2-base))+r),y,z];
    };
    for(const z of [-.733,.854])ray(m,skin(z,1.204),skin(z,2.047),.008,TRIM,10,4);
    ray(m,skin(-.733,2.047),skin(.854,2.047),.008,TRIM,10,4);
    m.quad(skin(-.625,1.315),skin(2.237,1.315),skin(2.237,1.965),skin(-.625,1.965),0xffedc9,13);
    for(let j=0;j<3;j++){
      const z=1.073+j*.372;
      m.quad(skin(z,1.357,.023),skin(z+.204,1.357,.023),
        skin(z+.50,1.924,.023),skin(z+.296,1.924,.023),j===2?0xf66d3a:j===1?0xf1ad38:0x1b436b,13);
    }
    for(let j=0;j<4;j++){
      const y=1.489+j*.063;
      m.quad(skin(-.445,y,.025),skin(.551,y,.025),skin(.551,y+.027,.025),skin(-.445,y+.027,.025),STEEL,2);
    }
  }
  ray(m,[0,.469,2.633],[0,1.194,2.633],.009,BLACK,10,4);
  ray(m,[0,1.198,2.603],[0,2.179,2.49],.01,BLACK,10,4);
  m.box(.131,1.026,2.642,.174,.063,.042,TRIM,10);
  plate(m,.657,2.641,0,true);
  pipe(m,-.781,.254,2.721);
}

function boxTruck(m) {
  // Cab-over delivery lorry, engine and driveline under the seats.
  m.box(0,.694,-.044,1.241,.353,6.553,TRIM,10);
  for(const s of SIDES){
    m.box(.794*s,1.018,1.121,.146,.204,4.573,STEEL,2);
    m.box(.865*s,.678,-.109,.523,.507,1.442,ALLOY,2);
    for(const z of [-.666,.391])m.box(.868*s,.675,z,.548,.531,.073,STEEL,2);
    m.box(1.001*s,.443,2.636,.474,.496,.034,BLACK,10);
    m.box(.982*s,.754,3.575,.436,.154,.107,TRIM,10);
    face(m,.917*s,.754,3.634,.232,.119,RED,6);
    face(m,1.121*s,.754,3.634,.111,.117,AMBER,s===-1?14:15);
  }
  m.box(0,.711,3.537,2.162,.125,.186,TRIM,10);
  for(const s of SIDES)m.box(s*.431,.667,3.424,.108,.323,.454,STEEL,2);
  m.box(0,.521,3.578,2.418,.149,.136,STEEL,2);
  plate(m,.546,3.658,0,true);
  // Painted cab, steps and over-wheel blisters.
  m.box(0,1.485,-2.594,2.29,.681,2.116,PAINT,1);
  m.box(0,.848,-3.394,2.285,.733,.574,SHADE,1);
  m.box(0,.849,-1.766,2.211,.633,.411,SHADE,1);
  m.box(0,.614,-3.616,2.327,.221,.226,TRIM,10);
  m.box(0,1.226,-3.659,1.319,.704,.095,TRIM,10);
  for(let i=0;i<8;i++)face(m,0,.945+i*.078,-3.711,1.234,.024,STEEL,2);
  m.box(0,1.291,-3.72,.119,.074,.042,ALLOY,2);
  face(m,0,1.712,-3.677,2.261,.046,0xeccf91,13);
  m.box(0,3.068,-2.434,2.294,.161,1.962,PAINT,1);
  m.box(0,2.419,-1.553,2.268,1.279,.148,PAINT,1);
  screen(m,[1.102,1.808,-3.634],[1.095,2.994,-3.403],.077);
  // Roof air deflector and marker lamps.
  const air=(s,z,y)=>[1.023*s,y,z];
  m.quad(air(-1,-3.306,3.141),air(1,-3.306,3.141),air(1,-1.479,3.574),air(-1,-1.479,3.574),PAINT,1);
  for(let i=-2;i<=2;i++)m.box(i*.433,3.061,-3.423,.124,.047,.034,AMBER,5);
  for(const s of SIDES) {
    archTrim(m,s,1.176,.52,-2.556,.561,.084);
    m.box(1.052*s,.584,-1.781,.317,.083,.32,STEEL,2);
    m.box(1.052*s,.885,-1.781,.317,.083,.32,STEEL,2);
    m.box(.912*s,.993,-3.682,.413,.264,.063,BLACK,10);
    face(m,.866*s,.996,-3.722,.269,.197,LAMP,7);
    face(m,1.062*s,.996,-3.722,.075,.198,AMBER,s===-1?14:15);
    const a=[1.102*s,1.808,-3.634],b=[1.095*s,2.994,-3.403];
    const c=[1.103*s,2.994,-1.561],d=[1.15*s,1.808,-1.561];
    m.quad(a,b,c,d,PAINT,1);
    const out=(p,f)=>add(p,[.019*s,f,0]);
    m.quad(out(mix(a,d,.049),.045),out(mix(b,c,.061),-.074),out(mix(b,c,.796),-.074),out(mix(a,d,.746),.052),GLARE,3);
    ray(m,out(mix(a,d,.173),.048),out(mix(b,c,.114),-.068),.021,TRIM,10);
    m.box(1.159*s,1.645,-2.248,.053,.066,.176,BLACK,10);
    m.box(1.141*s,1.361,-2.595,.021,.081,1.949,0xffdc83,13);
    for(const h of [2.023,2.796])ray(m,[1.104*s,h,-3.129],[1.344*s,h,-3.174],.024,BLACK,10);
    m.box(1.35*s,2.421,-3.18,.215,.612,.128,TRIM,10,.022,-s*.163);
    m.box(1.372*s,2.421,-3.106,.171,.554,.018,0xa2adb1,3,.022,-s*.163);
    m.tri(air(s,-3.306,3.141),air(s,-1.479,3.574),air(s,-1.479,3.141),SHADE,1);
  }
  // Insulated box with alloy corners, roll-up rear door and speed motif.
  m.box(0,2.357,1.148,2.476,2.433,5.032,0xf4ecd9,13);
  for(const s of SIDES) {
    const x=1.244*s;
    for(const y of [1.187,3.54])m.box(x,y,1.151,.067,.098,5.067,ALLOY,2);
    for(const z of [-1.329,3.628])m.box(x,2.361,z,.069,2.43,.101,ALLOY,2);
    for(let i=0;i<5;i++)m.box(1.277*s,1.21,-.968+i*1.094,.019,.042,.137,AMBER,5);
    const P=(z,y,o=.005)=>[x+s*o,y,z];
    m.quad(P(-1.24,1.37),P(3.553,1.37),P(3.553,1.695),P(-1.24,1.695),PAINT,1);
    for(let i=0;i<3;i++){
      const z=-.978+i*.621;
      m.quad(P(z,2.035),P(z+.42,2.035),P(z+1.011,3.076),P(z+.591,3.076),i===2?0xf96d35:i===1?0xf7b539:0x16416a,13);
    }
    for(let i=0;i<3;i++){
      const y=2.051+i*.3;
      m.quad(P(1.064+i*.175,y),P(3.311,y),P(3.311,y+.165),P(1.152+i*.175,y+.165),PAINT,1);
    }
    m.box(.713*s,2.297,3.703,.036,2.082,.054,STEEL,2);
    m.box(.621*s,1.692,3.739,.224,.059,.044,TRIM,10);
  }
  for(let i=0;i<11;i++)face(m,0,1.311+i*.206,3.674,2.413,.024,0x939698,2);
  m.box(0,1.177,3.648,2.483,.111,.121,ALLOY,2);
}

// Cierzo 900. Rear-set pegs and low clips align with the riding pose.
function bikeShell(m,sections,c=PAINT,mat=1) {
  const shape=([z,w,b,t])=>[
    [-w*.731,b,z],[-w,b+(t-b)*.248,z],[-w*.931,t-(t-b)*.203,z],
    [-w*.634,t,z],[w*.634,t,z],[w*.931,t-(t-b)*.203,z],[w,b+(t-b)*.248,z],[w*.731,b,z]
  ];
  loft(m,sections.map(shape),[[c,mat]],true,[c,mat]);
}
function bikeControls(m) {
  for(const s of SIDES) {
    const center=[0,0,0], clip=[s*.236,.012,-.039], end=[s*.382,-.009,.019];
    m.tube(center,clip,.018,8,STEEL,2);
    m.tube(clip,end,.027,8,RUBBER,10);
    m.box(s*.244,.021,-.024,.053,.057,.063,TRIM,10);
    ray(m,[s*.23,.017,-.053],[s*.368,.016,-.046],.009,ALLOY,2);
    m.box(s*.22,.043,-.021,.031,.023,.039,s<0?AMBER:RED,13);
  }
  m.tube([0,-.139,.037],[0,.034,-.009],.039,8,STEEL,2);
  m.tube([0,.034,-.009],[0,.042,-.011],.017,8,GASKET,10);
}
function bikeFairing(m) {
  bikeShell(m,[[-.942,.147,.791,.963],[-.826,.257,.705,1.01],
    [-.573,.283,.682,1.024],[-.372,.218,.526,.894]]);
  // Stepped screen and staggered rectangular lights.
  const wind=(w,h,z)=>[[-w,h-.069,z],[-w*.693,h,z],[w*.693,h,z],[w,h-.069,z]];
  loft(m,[wind(.219,1.006,-.846),wind(.187,1.148,-.724),wind(.146,1.201,-.551)],[[GLASS,3]]);
  m.box(0,.874,-.944,.281,.123,.039,TRIM,10);
  for(const s of SIDES) {
    face(m,.066*s,.875,-.969,.114,.09,LAMP,7);
    m.box(s*.246,.854,-.821,.054,.046,.09,AMBER,s===-1?14:15);
    ray(m,[s*.213,.994,-.666],[s*.319,1.141,-.601],.01,STEEL,2);
    m.box(s*.341,1.139,-.604,.107,.068,.047,TRIM,10,0,-s*.189);
    m.box(s*.343,1.139,-.58,.089,.057,.009,0x829caf,3,0,-s*.189);
    m.quad([s*.282,.951,-.577],[s*.26,.948,-.781],[s*.253,.899,-.781],[s*.282,.824,-.577],PAINT,12);
  }
}
function motorcycle(m) {
  bikeFairing(m);
  const controls=m.child();
  bikeControls(controls);
  m.add(controls,VEHICLES.moto.steering);
  // Mudguard follows the tyre but leaves space for steering travel.
  const fender=[];
  for(let i=0;i<8;i++){
    const t=.335+i*.314;
    const ring=(x,r)=>[x,.303+r*Math.sin(t),-.704-r*Math.cos(t)];
    fender.push([ring(-.094,.324),ring(-.062,.353),ring(.062,.353),ring(.094,.324)]);
  }
  loft(m,fender,[[SHADE,1],[PAINT,1],[SHADE,1]]);
  m.box(0,.474,-.021,.358,.325,.431,TRIM,2,.049);
  m.box(0,.531,-.221,.367,.251,.186,STEEL,2,.28);
  for(let j=0;j<5;j++)m.box(0,.427+j*.042,-.235,.377,.018,.193,ALLOY,2,.28);
  m.tube([-.198,.407,.056],[.198,.407,.056],.126,12,STEEL,2);
  for(const s of SIDES) {
    m.tube([s*.116,.292,-.718],[s*.116,.571,-.589],.033,9,STEEL,2);
    m.tube([s*.116,.566,-.594],[s*.116,1.005,-.377],.026,9,CHROME,2);
    m.tube([s*.097,.303,-.704],[s*.153,.303,-.704],.027,8,ALLOY,2);
    ray(m,[s*.175,.427,.08],[s*.146,.319,.706],.036,STEEL,2);
    ray(m,[s*.153,.654,.382],[s*.146,.319,.648],.035,0xe29d31,2);
    ray(m,[s*.177,.374,.134],[s*.186,.747,.161],.024,ALLOY,2);
    ray(m,[s*.188,.368,.133],[s*.178,.81,-.326],.026,ALLOY,2);
    ray(m,[s*.184,.449,.136],[s*.146,.734,.694],.021,TRIM,2);
    ray(m,[s*.176,.779,.106],[s*.164,.732,.764],.017,STEEL,2);
    // Rider boot contacts.
    m.tube([s*.136,.359,.271],[s*.278,.359,.271],.019,8,TRIM,10);
    // Swept exhaust headers into brushed alloy silencers.
    ray(m,[s*.077,.545,-.247],[s*.112,.203,-.162],.028,0xcdab83,2);
    ray(m,[s*.112,.203,-.162],[s*.181,.267,.296],.026,0xcdab83,2);
    m.tube([s*.181,.267,.296],[s*.193,.465,.928],.042,10,ALLOY,2,.063);
    m.tube([s*.193,.458,.915],[s*.193,.479,.96],.052,10,BLACK,10,.041);
    m.tube([s*.197,.407,.056],[s*.217,.407,.056],.092,10,ALLOY,2);
    // Fairing panel at either side of the radiator.
    const F=(z,y)=>[s*(.203+.081*Math.min(1,Math.max(0,(-z-.159)*2.591))),y,z];
    m.quad(F(-.617,.699),F(-.542,.909),F(-.109,.789),F(-.255,.513),PAINT,1);
    m.quad(F(-.393,.612),F(-.106,.788),F(-.154,.448),F(-.292,.337),PAINT,1);
    const G=(z,y)=>add(F(z,y),[.019*s,0,0]);
    m.quad(G(-.585,.737),G(-.54,.824),G(-.113,.725),G(-.196,.611),PAINT,12);
    m.quad(G(-.334,.453),G(-.282,.559),G(-.206,.53),G(-.271,.434),TRIM,10);
    m.box(s*.159,.766,.816,.059,.024,.044,TRIM,10);
    m.box(s*.188,.766,.816,.046,.044,.081,AMBER,s===-1?14:15);
  }
  bikeShell(m,[[-.312,.136,.272,.371],[-.217,.239,.167,.39],[.118,.209,.154,.302],[.262,.147,.23,.265]]);
  bikeShell(m,[[-.372,.132,.73,.863],[-.203,.187,.691,.98],[-.059,.183,.682,.99],[.103,.119,.73,.824]]);
  m.tube([0,.989,-.126],[0,.997,-.126],.037,8,ALLOY,2);
  bikeShell(m,[[.085,.134,.714,.802],[.278,.121,.71,.792],[.497,.151,.748,.841],[.704,.126,.774,.856]],TRIM,10);
  bikeShell(m,[[.473,.151,.674,.786],[.746,.164,.726,.872],[.946,.096,.771,.837]]);
  face(m,0,.801,.949,.176,.055,RED,6);
  m.box(0,.702,.86,.206,.098,.017,0xeee1bc,13,-.246);
}

// Deep-V runabout. Bow quantity, chines and upper rail flare independently
// as the hull flattens out aft. Waterline is Y = 0.
const HULL = [
  [-3.68,.041,1.027,.894,.794],[-3.315,.396,.994,.521,.183],
  [-2.841,.685,.936,.154,-.118],[-2.103,.94,.879,-.034,-.323],
  [-1.416,1.089,.816,-.112,-.432],[-.847,1.153,.791,-.163,-.481],
  [.438,1.182,.74,-.174,-.447],[1.924,1.178,.709,-.131,-.413],
  [2.841,1.121,.686,-.081,-.371],[3.283,1.002,.668,-.054,-.348]
];
function hullSection([z,w,y,chine,bottom],s) {
  const edge=(x,h)=>[s*x*w,h,z], d=Math.min(1,(y-chine)*1.6);
  return [
    edge(0,bottom),edge(.741,chine),edge(.828,chine+.048*d),
    edge(.877,lerp(chine,y,.346)),edge(.917,lerp(chine,y,.417)),
    edge(.993,y-.136*d),edge(1.002,y-.087*d),edge(1.002,y-.036*d),
    edge(.965,y),edge(.876,y+.009*d)
  ];
}
const MARINE=0xfff0d7, LEATHER=0xeed3ab, TEAK=0xab6c42;
function boatSeat(m,x,y,z,w) {
  m.box(x,y-.091,z,w,.197,.452,LEATHER,11);
  m.box(x,y+.086,z+.191,w,.512,.138,MARINE,11,-.144);
  m.box(x,y+.119,z+.116,w*.29,.407,.031,PAINT,1,-.144);
  for(const s of SIDES)m.box(x+s*w*.475,y+.046,z+.042,.078,.147,.419,MARINE,11);
}
function speedboat(m,first=false) {
  for(const s of SIDES) {
    const rows=HULL.map(p=>hullSection(p,s));
    loft(m,rows,[[0x243241,13],[PAINT,1],[MARINE,13],[PAINT,12],[PAINT,1],
      [MARINE,13],[TRIM,10],[ALLOY,2],[MARINE,13]]);
    for(const row of [rows[0],rows.at(-1)]) {
      const middle=p=>[0,p[1],p[2]];
      for(let i=1;i<row.length;i++)
        panel(m,row[i-1],middle(row[i-1]),middle(row[i]),row[i],i<3?TRIM:i<6?PAINT:MARINE,i<3?10:i<6?1:13);
    }
    const bow=rows.slice(0,6).map(row=>{
      const p=row.at(-1);
      return [p,[p[0]*.463,p[1]+.045,p[2]],[p[0]*.274,p[1]+.057,p[2]],[0,p[1]+.061,p[2]]];
    });
    loft(m,bow,[[MARINE,13],[PAINT,1],[MARINE,13]]);
    const gunwale=rows.slice(5).map(row=>{
      const p=row.at(-1);
      return [p,[p[0]*.966,.326,p[2]],[0,.299,p[2]]];
    });
    loft(m,gunwale,[[LEATHER,11],[TEAK,13]]);
    // Low rail in polished steel, with a matching row of cleats.
    const posts=rows.slice(1,6).map(row=>{
      const p=row.at(-1),q=add(p,[0,.111,0]);
      ray(m,p,q,.011,ALLOY,2);
      return q;
    });
    for(let i=1;i<posts.length;i++)ray(m,posts[i-1],posts[i],.013,CHROME,2);
    for(const z of [.153,2.411]){
      const x=s*(z>1?1.071:1.101), y=z>1 ? .711:.774;
      m.box(x,y,z,.041,.046,.078,STEEL,2);
      m.box(x,y+.024,z,.041,.019,.182,CHROME,2);
    }
    m.box(s*1.07,.845,-1.013,.064,.052,.109,s<0?RED:0x12e99c,5);
    // Wraparound screen, finished with a thin chrome perimeter.
    const a=[s*.988,.791,-.842],b=[s*.918,1.148,-.434],c=[s*1.054,.746,.611];
    m.tri(a,b,c,GLASS,3);
    ray(m,a,b,.018,ALLOY,2);
    ray(m,b,c,.016,ALLOY,2);
    boatSeat(m,s*.479,.642,.527,.65);
    m.box(s*.969,.57,.721,.079,.128,2.171,MARINE,11);
    m.box(s*.944,.57,.721,.047,.061,2.191,PAINT,1);
    // Raised motor vents and stern platform brackets.
    m.box(s*.628,.766,2.779,.398,.113,.556,MARINE,13,.104);
    for(let i=0;i<5;i++)m.box(s*.628,.849-i*.008,2.572+i*.081,.314,.016,.045,TRIM,10,.118);
    m.box(s*.768,.128,3.376,.057,.18,.305,STEEL,2);
    m.tube([s*.364,.136,3.185],[s*.364,.136,3.484],.103,10,ALLOY,2);
    m.tube([s*.364,.136,3.481],[s*.364,.136,3.503],.084,10,BLACK,10);
    face(m,s*.724,.493,3.291,.236,.065,RED,6);
  }
  m.box(0,.554,-.562,2.053,.52,.587,MARINE,13);
  m.box(0,.848,-.523,1.862,.188,.444,TRIM,10,-.087);
  m.box(0,.721,-.29,1.962,.083,.086,PAINT,1);
  m.box(0,.547,2.729,1.733,.341,1.099,MARINE,13,.047);
  m.box(0,.731,2.707,.453,.031,1.071,PAINT,1,.047);
  boatSeat(m,0,.599,1.848,1.772);
  m.box(0,.266,3.471,1.839,.104,.417,TEAK,13);
  for(let i=0;i<3;i++)m.box(0,.321,3.331+i*.137,1.837,.012,.017,TRIM,10);
  const a=[.988,.791,-.842],b=[.918,1.148,-.434];
  if(!first)m.quad(mirror(a),a,b,mirror(b),GLARE,3);
  ray(m,mirror(b),b,.022,CHROME,2);
  ray(m,[0,.811,-.828],[0,1.148,-.434],.012,ALLOY,2);
  m.tube([-.479,.902,-.328],[-.479,1.023,-.208],.057,10,STEEL,2);
  for(let i=0;i<4;i++){
    const x=-.774+i*.202;
    m.tube([x,.857,-.307],[x,.857,-.278],.068,10,STEEL,2);
    m.tube([x,.857,-.278],[x,.857,-.273],.055,10,i%2?LEATHER:BLACK,2);
  }
  m.tube([.071,.773,-.313],[.071,1.016,-.194],.016,6,CHROME,2);
  m.box(.071,1.016,-.194,.047,.052,.081,TRIM,10,.136);
  if(!first){
    const t=m.child();
    steering(t,'jet');
    m.add(t,VEHICLES.jet.steering);
  }
}

// Animated first-person parts are local to the steering pivots in VEHICLES.
export function steering(m,key) {
  if(key==='moto'){bikeControls(m);return}
  if(key==='heli'){
    ray(m,[0,-.669,.094],[0,-.074,.039],.017,STEEL,2,8);
    m.tube([0,-.074,.039],[0,.089,-.007],.031,8,TRIM,10,.041);
    m.box(.015,.083,.01,.067,.059,.069,BLACK,10,.236);
    m.box(.021,.116,.017,.024,.021,.022,RED,13);
    return;
  }
  const marine=key==='jet',large=VEHICLES[key].kind==='truck',
    sport=['comet','volt','hatch'].includes(key);
  const r=large ? .202:marine ? .161:sport ? .163:.184;
  const rim=marine?TEAK:TRIM;
  const style=marine||sport?CHROME:STEEL;
  const n=28;
  const edge=(t,radius,z)=>[radius*Math.sin(t),radius*Math.cos(t),z];
  const rings=[];
  for(let i=0;i<=n;i++) {
    const t=i*TAU/n;
    rings.push(Array.from({length:6},(_,k)=>{
      const u=k*TAU/6;
      return edge(t,r+.016*Math.cos(u),.016*Math.sin(u));
    }));
  }
  loft(m,rings,[[rim,marine?13:10]],true);
  for(const t of [-1.592,1.592,Math.PI]) {
    const p=(a,b,c)=>edge(t+a,b,c);
    m.quad(p(-.393,.046,.006),p(.393,.046,.006),p(.142,r-.008,-.004),p(-.142,r-.008,-.004),style,2);
    m.quad(p(-.155,.077,.009),p(.155,.077,.009),p(.056,r-.021,.002),p(-.056,r-.021,.002),GASKET,10);
  }
  m.tube([0,0,-.069],[0,0,.013],.036,12,TRIM,10,.064);
  m.tube([0,0,.014],[0,0,.022],.047,12,marine?CHROME:BLACK,marine?2:10);
  face(m,0,.011,.024,.049,.008,marine?TRIM:ALLOY,2);
  face(m,0,-.006,.024,.009,.027,marine?TRIM:ALLOY,2);
  if(sport)m.box(0,r,.001,.025,.039,.037,PAINT,12);
}

// Utility helicopter, framed panoramic canopy and high-mounted tail rotor.
// Cabin rows are [station, half width, belly, window sill, crown].
const FUSELAGE = [
  [-3.02,.261,1.015,1.192,1.369],[-2.901,.564,.78,1.148,1.6],
  [-2.594,.834,.579,1.139,1.957],[-2.144,.99,.486,1.181,2.214],
  [-1.873,1.034,.449,1.206,2.295],[-1.533,1.066,.431,1.219,2.328],
  [-.648,1.066,.438,1.238,2.341],[.103,.973,.532,1.243,2.283],
  [.493,.822,.693,1.252,2.081],[.932,.556,.855,1.292,1.86],
  [1.223,.313,1.088,1.357,1.704]
];
function fuselageRow([z,w,b,h,t]) {
  const shape=[[w*.521,b,z],[w*.881,b+(h-b)*.323,z],[w,h-.089,z],
    [w,h,z],[w*.944,t-(t-h)*.179,z],[w*.707,t,z]];
  return [...shape.map(p=>mirror(p)),...shape.reverse()];
}
function skids(m,s) {
  const x=.873*s;
  m.tube([x,.061,-2.131],[x,.061,1.238],.06,9,TRIM,2);
  m.tube([x,.061,-2.112],[x,.238,-2.421],.059,9,TRIM,2,.043);
  for(const z of [-1.576,.33]) {
    ray(m,[x,.063,z],[x*.808,.745,z+.159],.047,STEEL,2,8);
    m.box(x,.076,z,.139,.118,.181,PAINT,1);
  }
  m.box(x,.061,.936,.144,.101,.31,BLACK,10);
  ray(m,[x,.097,.099],[s*1.081,.254,-.071],.023,STEEL,2);
  ray(m,[s*1.081,.254,-.071],[s*1.081,.254,-1.426],.027,STEEL,2);
  ray(m,[s*1.081,.254,-1.426],[x,.097,-1.581],.023,STEEL,2);
}
function helicopter(m) {
  const rows=FUSELAGE.map(fuselageRow);
  for(let i=1;i<rows.length;i++){
    const canopy=i<=4, window=i<=7;
    const left=[[SHADE,1],canopy?[GLASS,3]:[PAINT,1],[PAINT,12],
      window?[GLARE,3]:[PAINT,1],window?[GLASS,3]:[PAINT,1]];
    const top=canopy?[GLARE,3]:[PAINT,1];
    loft(m,[rows[i-1],rows[i]],[...left,top,...left.reverse(),[STEEL,2]],true);
    if(canopy) {
      const mid=r=>mix(r[5],r[6],.5);
      ray(m,mid(rows[i-1]),mid(rows[i]),.022,TRIM,10);
    }
  }
  for(const row of [rows[0],rows.at(-1)]) {
    const center=mix(row[0],row[6],.5);
    for(let i=0;i<row.length;i++)m.tri(center,row[i],row[(i+1)%row.length],i>=3&&i<8?GLASS:PAINT,i>=3&&i<8?3:1);
  }
  for(const s of SIDES) {
    skids(m,s);
    // Door posts, cargo latches and structural windscreen rails.
    for(const j of [2,4,6,7]) {
      const row=rows[j];
      for(let k=3;k<5;k++)ray(m,mirror(row[k],s),mirror(row[k+1],s),j===6 ? .056:.028,PAINT,1);
      if(j===4||j===6) {
        ray(m,mirror(row[3],s),mirror(row[1],s),.022,TRIM,10);
      }
    }
    for(let i=1;i<8;i++){
      const a=rows[i-1],b=rows[i];
      ray(m,mirror(a[3],s),mirror(b[3],s),.018,TRIM,10,5);
      ray(m,mirror(a[5],s),mirror(b[5],s),.019,PAINT,1,5);
    }
    m.box(s*1.036,1.016,-.893,.087,.052,.171,TRIM,10,0,0,-s*.161);
    m.box(s*.946,.972,-.168,.069,.056,.171,TRIM,10,0,s*.164,-s*.204);
    m.box(s*1.069,1.193,-1.314,.041,.067,.136,s<0?RED:0x21ff9d,5);
    for(let j=0;j<3;j++)m.box(s*.916,1.494-j*.093,.231,.103,.057,.246,TRIM,10,0,s*.266);
    // Twin turboshaft nacelles and exhausts.
    m.ellipsoid([s*.339,2.231,-.184],[.348,.364,1.118],10,5,SHADE,1,.057);
    m.tube([s*.334,2.29,-1.237],[s*.334,2.31,-.816],.166,10,STEEL,2,.239);
    m.tube([s*.334,2.29,-1.249],[s*.334,2.29,-1.242],.137,10,BLACK,10);
    m.tube([s*.347,2.284,.502],[s*.433,2.317,1.016],.183,10,STEEL,2,.143);
    m.tube([s*.433,2.317,1.018],[s*.433,2.317,1.023],.127,10,BLACK,10);
  }
  // Instrument pod below nose, with search light.
  m.ellipsoid([0,.561,-2.321],[.244,.236,.234],10,5,TRIM,10);
  roundLamp(m,0,.512,-2.547,.123,LAMP,7,STEEL);
  // Tapered boom with contrasting side band and a swept fin.
  const boom=(z,y,r)=>{
    const coords=[[-.69,-.87],[-1,-.221],[-1,.041],[-.691,.761],[0,1],[.691,.761],[1,.041],[1,-.221],[.69,-.87],[0,-1]];
    return coords.map(([x,h])=>[x*r,y+h*r,z]);
  };
  loft(m,[boom(.749,1.375,.441),boom(1.389,1.426,.33),boom(3.783,1.663,.164),boom(4.514,1.794,.113)],
    [[SHADE,1],[PAINT,12],[PAINT,1],[PAINT,1],[PAINT,1],[PAINT,1],[PAINT,12],[SHADE,1],[INSET,1],[INSET,1]],true,[SHADE,1]);
  const fin=(s)=>[[s*.063,1.517,4.099],[s*.063,2.649,4.293],[s*.063,2.696,4.668],[s*.063,1.214,4.51]];
  loft(m,[fin(-1),fin(1)],[[PAINT,1]],true,[PAINT,1]);
  m.box(0,2.69,4.498,.159,.079,.364,TRIM,10);
  m.box(0,2.748,4.427,.133,.067,.121,RED,5);
  for(const s of SIDES) {
    const wing=(h)=>[[0,h,3.297],[s*.923,h+.103,3.582],[s*.993,h+.103,3.853],[0,h,3.848]];
    loft(m,[wing(1.656),wing(1.706)],[[TRIM,10]],false,[PAINT,1]);
    m.box(s*.938,1.783,3.733,.057,.172,.268,TRIM,10,-.103);
    m.box(s*.933,1.87,3.754,.057,.031,.081,s<0?RED:0x21ff9d,5);
  }
  m.tube([-.099,1.979,4.381],[.186,1.979,4.381],.076,9,STEEL,2);
  m.tube([0,2.37,0],[0,2.694,0],.263,10,TRIM,10,.184);
  m.tube([0,2.688,0],[0,3.039,0],.071,10,CHROME,2);
  for(let i=0;i<4;i++) {
    const t=i*TAU/4;
    ray(m,[.193*Math.cos(t),2.646,.193*Math.sin(t)],[.115*Math.cos(t),2.949,.115*Math.sin(t)],.016,STEEL,2);
  }
}

export function rotor(m,tail=false) {
  if(tail){
    m.tube([-.036,0,0],[.063,0,0],.067,10,CHROME,2);
    for(let i=0;i<3;i++){
      const t=i*TAU/3,y=Math.cos(t),z=Math.sin(t);
      m.box(0,.334*y,.334*z,.034,.624,.09,TRIM,10,t);
      m.box(0,.621*y,.621*z,.037,.087,.093,0xf5c54c,13,t);
    }
    return;
  }
  m.tube([0,-.076,0],[0,.057,0],.171,12,STEEL,2);
  m.tube([0,.056,0],[0,.076,0],.091,8,ALLOY,2);
  for(let i=0;i<4;i++){
    const t=i*TAU/4,x=Math.cos(t),z=Math.sin(t);
    m.tube([x*.102,0,z*.102],[x*.429,0,z*.429],.046,6,ALLOY,2);
    const blade=(r,w,y)=>[x*r-z*w,y,z*r+x*w];
    const section=(r,shift,h=0)=>[blade(r,-.113+shift,h+.014),blade(r,.116+shift,h-.007),
      blade(r,.117+shift,h-.029),blade(r,-.113+shift,h-.019)];
    loft(m,[section(.382,0),section(3.804,.047,-.044),section(4.027,.062,-.083)],[[TRIM,10]],true,[BLACK,10]);
    loft(m,[section(4.027,.062,-.083),section(4.236,.091,-.117)],[[0xf5c54c,13]],true);
    const end=section(4.236,.091,-.117);
    m.quad(...end,0xf5c54c,13);
  }
}

// Traffic / distance models. Reuse shell stations, paint slots and lamp
// locations; replace animation components with baked geometry.
function trafficWheels(m,key,far) {
  const bike=key==='moto';
  for(const [x,y,z,r,w] of VEHICLES[key].wheels) {
    const s=Math.sign(x)||1;
    const edge=bike?w*.5:Math.abs(x)+w*.5;
    const inner=edge-w, outside=far&&!bike?VEHICLES[key].width*.5+.003:edge;
    const arc=(xc,i,n,d)=>[s*xc,y+Math.cos(i*TAU/n)*d,z+Math.sin(i*TAU/n)*d];
    if(far&&!bike) {
      // The low-poly silhouette uses just the exposed semicircle and a disc.
      for(let i=0;i<8;i++){
        m.tri([s*outside,y,z],arc(outside,i,8,r),arc(outside,i+1,8,r),RUBBER,10);
        if(i>=2&&i<6)m.quad(arc(outside,i,8,r),arc(outside,i+1,8,r),arc(inner,i+1,8,r),arc(inner,i,8,r),BLACK,10);
      }
      const x0=outside+.004,k=r*.374;
      m.quad([s*x0,y-k,z-k],[s*x0,y+k,z-k],[s*x0,y+k,z+k],[s*x0,y-k,z+k],STEEL,2);
    } else {
      m.tube([s*inner,y,z],[s*outside,y,z],r,8,RUBBER,10);
      for(const side of bike?SIDES:[s]) {
        const xc=side*s*(outside+.006),n=far?4:8;
        const radius=r*(key==='dune' ? .546:.664);
        if(far)m.quad(...[0,1,2,3].map(i=>arc(xc,i,n,radius)),ALLOY,2);
        else for(let i=0;i<n;i++)m.tri([s*xc,y,z],arc(xc,i,n,radius),arc(xc,i+1,n,radius),ALLOY,2);
        if(!far)for(let i=0;i<6;i++)m.tri(arc(xc+side*s*.006,i,6,radius*.861),
          arc(xc+side*s*.006,i+.579,6,radius*.861),arc(xc+side*s*.006,i+.241,6,radius*.191),STEEL,2);
      }
    }
  }
}

function proxyShell(m,key,far) {
  const b=BODIES[key],sides=b.side;
  const f=sides[0][0],r=sides.at(-1)[0], [a,,,,,,,z]=b.roof;
  const gaps=VEHICLES[key].wheels.filter(w=>w[0]>0);
  const road=far?[f,a,z,r]:[...sides.map(v=>v[0]),a,z];
  if(far&&(key==='volt'||key==='comet'))road.push(...gaps.map(v=>v[2]));
  const base=(pos,s,y)=>[s*(station(b,pos)[0]-.031),y,pos];
  const top=(pos,s)=>{
    const [w,h,d]=station(b,pos);
    return [s*w*(far ? .942:.951),h-(far?d*.6:.023),pos];
  };
  if(!far)for(const [,,pos,radius] of gaps) {
    for(const k of [-1.063,-.748,0,.748,1.063])road.push(pos+k*radius);
  }
  const zs=[...new Set(road)].sort((aa,bb)=>aa-bb);
  for(let i=1;i<zs.length;i++){
    const u=zs[i-1],v=zs[i],mid=(u+v)/2;
    const cut=far?null:gaps.find(w=>Math.abs(mid-w[2])<w[3]*1.063);
    const low=pos=>cut?cut[1]+Math.sqrt(Math.max(0,(cut[3]*1.065)**2-(pos-cut[2])**2)):b.floor;
    m.quad(top(u,-1),top(u,1),top(v,1),top(v,-1),PAINT,1);
    for(const s of SIDES) {
      const t=pos=>far?top(pos,s):belt(b,pos,s);
      m.quad(base(u,s,low(u)),base(v,s,low(v)),t(v),t(u),PAINT,1);
      if(!far)m.quad(t(u),t(v),top(v,s),top(u,s),PAINT,1);
      if(cut){
        const edge=(z,y)=>[s*(station(b,z)[0]-.086),y,z];
        m.tri(edge(u,low(u)),edge(v,low(v)),edge(cut[2],b.floor),BLACK,10);
      }
    }
  }
  for(const pos of [f,r]) {
    m.quad(base(pos,-1,b.floor),base(pos,1,b.floor),top(pos,1),top(pos,-1),PAINT,1);
    if(!far)for(const s of SIDES)m.tri(base(pos,s,b.floor),top(pos,s),belt(b,pos,s),PAINT,1);
  }
  m.quad(base(f,-1,b.floor),base(f,1,b.floor),base(r,1,b.floor),base(r,-1,b.floor),BLACK,10);
}
function proxyCabin(m,key,far) {
  const b=BODIES[key], [a,z1,w1,h1,z2,w2,h2,d]=b.roof;
  const dark=key==='patrol',safari=key==='dune';
  const base=z=>{
    const [w,h,dep]=station(b,z);
    return [w*b.rail,h-(far ? .008:.032)-dep*.58,z];
  };
  const p=base(a),q=[w1,h1,z1],r=[w2,h2,z2],t=base(d);
  m.quad(mirror(q),q,r,mirror(r),dark?0xf9f6ec:safari?0xf9dfaa:PAINT,dark||safari?13:1);
  m.quad(mirror(p),p,q,mirror(q),GLARE,3);
  m.quad(mirror(t),t,r,mirror(r),key==='van'?PAINT:GLASS,key==='van'?1:3);
  for(const s of SIDES) {
    const S=v=>mirror(v,s);
    const term=b.quarter;
    const foot=mix(p,t,(term-a)/(d-a));
    const head=term>z2?mix(r,t,(term-z2)/(d-z2)):mix(q,r,(term-z1)/(z2-z1));
    m.tri(S(p),S(q),S(foot),GLARE,3);
    if(term>z2) {
      m.quad(S(foot),S(q),S(r),S(head),GLASS,3);
      m.tri(S(foot),S(head),S(t),PAINT,1);
    } else {
      m.tri(S(foot),S(q),S(head),GLASS,3);
      m.quad(S(foot),S(head),S(r),S(t),PAINT,1);
    }
    if(!far) {
      const lower=mix(p,t,(b.post-a)/(d-a)),upper=mix(q,r,(b.post-z1)/(z2-z1));
      ray(m,S(lower),S(upper),.024,TRIM,10,4);
      ray(m,S(p),S(q),.028,PAINT,1,4);
      ray(m,S(r),S(t),.037,PAINT,1,4);
      const [x,y,z]=mix(p,q,.218);
      ray(m,[x*s,y,z],[(x+.181)*s,y,z],.024,TRIM,10,4);
      m.box((x+.227)*s,y,z,.221,.106,.111,TRIM,10);
    }
  }
}

function proxyCar(m,key,far) {
  const b=BODIES[key], [f,fw,fh]=b.side[0], [r,rw,rh]=b.side.at(-1);
  const sport=key==='comet'||key==='volt';
  proxyShell(m,key,far);
  proxyCabin(m,key,far);
  trafficWheels(m,key,far);
  if(!far) {
    for(const [z,w] of [[f,fw],[r,rw]])m.box(0,b.floor+.117,z,2*w,.102,.107,TRIM,10);
    if(!sport)face(m,0,fh-.189,f-.009,fw*.75,.162,TRIM,10);
    face(m,0,b.floor+.22,r+.013,.398,.129,0xe6d7bd,13);
    if(key==='comet'){
      for(let j=0;j<6;j++){
        const point=t=>mix([.699,1.169,.436],[.846,.875,1.536],t);
        const a=point((j+.5)/7),d=point((j+1.07)/7);
        m.quad(a,d,mirror(d),mirror(a),TRIM,10);
      }
      m.box(0,.886,2.184,1.872,.068,.141,TRIM,10);
      face(m,0,.699,2.27,1.798,.247,BLACK,10);
    }
    if(key==='volt')spoiler(m,.875,2.088,1.94,.163,2,TRIM);
    if(key==='dune') {
      m.tube([0,1.026,1.89],[0,1.026,2.163],.402,8,TRIM,10);
      m.box(0,1.908,.473,1.491,.118,1.944,TRIM,10);
    }
  }
  for(const s of SIDES) {
    face(m,fw*.702*s,fh-(key==='volt' ? .099:.159),f-.013,fw*.364,.097,LAMP,7);
    face(m,rw*.685*s,rh-.195,r+.018,rw*(sport ? .474:.372),sport ? .136:.119,RED,6);
    if(key==='patrol'){
      m.box(s*.333,1.522,-.028,.621,.149,.246,s<0?0xff233c:0x287eff,s<0?8:9);
      const x=s*.983;
      m.quad([x,.255,-1.035],[x,.255,.99],[x,.859,1.037],[x,.859,-1.035],0xf7f5eb,13);
    }
    if(!far){
      if(sport){
        const p=(z,y)=>sill(b,z,y,s,.02);
        m.quad(p(-.586,.291),p(.741,.56),p(.782,.228),p(-.52,.243),TRIM,10);
      }
      if(key==='cab'){
        for(let i=0;i<12;i++){
          const z=-.967+i*.165;
          sideStrip(m,b,s,z,z+.146,.631,.631,.091,BLACK,10,.019);
        }
      }
      if(key==='van'){
        const x=s*.972;
        m.quad([x,1.328,-.62],[x,1.328,2.223],[s*.929,1.964,2.223],[s*.929,1.964,-.62],0xffedc9,13);
        sideStrip(m,b,s,-2.43,2.461,.939,1.022,.119,0xf9ead0,13,.014);
      }
    }
  }
  if(key==='cab')m.box(0,1.56,.066,.401,.161,.192,0xffd25c,5);
}

function proxyTruck(m,far) {
  m.box(0,.691,-.077,1.34,.514,6.648,TRIM,10);
  m.box(0,2.367,1.143,2.536,2.433,5.044,0xf4ecd9,13);
  m.box(0,1.461,-2.616,2.288,.702,2.102,PAINT,1);
  m.box(0,.797,-3.36,2.261,.647,.602,SHADE,1);
  const front=[1.11,1.806,-3.63],top=[1.09,3.012,-3.382];
  m.quad(mirror(front),front,top,mirror(top),GLARE,3);
  if(far)m.quad([-1.129,3.016,-3.392],[1.129,3.016,-3.392],[1.129,3.016,-1.463],[-1.129,3.016,-1.463],PAINT,1);
  else m.box(0,3.075,-2.429,2.258,.172,1.933,PAINT,1);
  for(const s of SIDES){
    m.quad(mirror(front,s),mirror(top,s),[1.10*s,3.012,-1.517],[1.113*s,1.806,-1.517],GLASS,3);
    face(m,s*.91,.991,-3.668,.344,.181,LAMP,7);
    face(m,s*.96,1.244,3.672,.308,.112,RED,6);
    const x=1.276*s;
    m.quad([x,1.374,-1.244],[x,1.374,3.551],[x,1.688,3.551],[x,1.688,-1.244],PAINT,1);
    if(!far){
      m.box(s*.862,.67,-.114,.536,.513,1.455,ALLOY,2);
      for(let i=0;i<3;i++){
        const z=-.974+i*.621;
        m.quad([x,2.034,z],[x,2.034,z+.43],[x,3.078,z+1.01],[x,3.078,z+.58],i===0?0x16416a:i===1?0xf7b539:0xf96d35,13);
      }
    }
  }
  m.quad([1.113,1.806,-1.517],[1.1,3.012,-1.517],[-1.1,3.012,-1.517],[-1.113,1.806,-1.517],PAINT,1);
  face(m,0,1.213,-3.687,1.339,.704,TRIM,10);
  trafficWheels(m,'freight',far);
}

function proxyMoto(m,far) {
  trafficWheels(m,'moto',far);
  m.box(0,.486,-.046,.403,.493,.654,PAINT,1);
  m.box(0,.753,.357,.283,.116,1.034,TRIM,10,-.126);
  m.box(0,.851,-.241,.323,.199,.468,PAINT,1);
  m.box(0,.837,-.704,.478,.29,.403,PAINT,1,-.159);
  m.box(0,1.047,-.621,.328,.277,.056,GLASS,3,.676);
  face(m,0,.871,-.935,.264,.094,LAMP,7);
  face(m,0,.808,.912,.167,.055,RED,6);
  if(far){
    ray(m,[0,.303,-.704],[0,.889,-.401],.055,STEEL,2,4);
    ray(m,[0,.388,0],[0,.319,.706],.061,STEEL,2,4);
  } else {
    m.box(0,1.013,-.356,.736,.045,.045,TRIM,10);
    bikeShell(m,[[-.871,.179,.732,.973],[-.643,.267,.66,.985],[-.338,.208,.391,.818]]);
    bikeShell(m,[[.423,.151,.669,.786],[.746,.164,.726,.872],[.946,.096,.771,.837]]);
    for(const s of SIDES){
      m.quad([s*.271,.716,-.615],[s*.282,.801,-.546],[s*.221,.697,-.113],[s*.227,.579,-.211],PAINT,12);
      ray(m,[s*.14,.442,.106],[s*.134,.731,.679],.024,STEEL,2);
    }
    for(const s of SIDES) {
      ray(m,[s*.113,.303,-.704],[s*.113,1.003,-.362],.038,ALLOY,2,6);
      ray(m,[s*.19,.384,.079],[s*.152,.319,.706],.041,STEEL,2,6);
      ray(m,[s*.166,.221,.214],[s*.174,.477,.934],.062,ALLOY,2,6);
      ray(m,[s*.143,.652,.399],[s*.139,.354,.65],.033,0xe29d31,2,6);
    }
  }
}

function proxyJet(m,far) {
  const selected=far?[0,2,5,9]:[0,1,2,3,5,6,7,9];
  for(const s of SIDES) {
    const rows=selected.map(j=>{
      const a=hullSection(HULL[j],s);
      return [a[0],a[3],a[6],a[8],[0,a[8][1],a[8][2]]];
    });
    loft(m,rows,[[MARINE,13],[PAINT,1],[TRIM,10],[MARINE,13]]);
    for(const row of [rows[0],rows.at(-1)])for(let i=2;i<row.length;i++)m.tri(row[0],row[i-1],row[i],PAINT,1);
    const a=[s*.988,.791,-.842],b=[s*.918,1.148,-.434],c=[s*1.054,.746,.611];
    m.tri(a,b,c,GLASS,3);
    if(!far) {
      m.box(s*.479,.939,.698,.604,.512,.138,MARINE,11,-.144);
      m.box(s*.618,.766,2.786,.391,.114,.559,TRIM,10,.107);
    }
  }
  const a=[.988,.791,-.842],b=[.918,1.148,-.434];
  m.quad(mirror(a),a,b,mirror(b),GLARE,3);
  m.box(0,.806,1.888,1.886,.323,.126,LEATHER,11);
  m.box(0,.259,3.476,1.839,.102,.413,TEAK,13);
}

function proxyHeli(m,far) {
  const selected=far?[0,4,7,10]:[0,1,2,4,5,6,7,8,9,10];
  const rows=selected.map(j=>{
    const [z,w,b,h,t]=FUSELAGE[j];
    return [[-w*.617,b,z],[-w,h,z],[-w*.76,t,z],[w*.76,t,z],[w,h,z],[w*.617,b,z]];
  });
  for(let i=1;i<rows.length;i++){
    const col=selected[i]<=7?[GLASS,3]:[PAINT,1];
    loft(m,[rows[i-1],rows[i]],[[PAINT,1],col,selected[i]<=4?[GLARE,3]:[PAINT,1],col,[PAINT,1],[SHADE,1]],true);
  }
  for(const row of [rows[0],rows.at(-1)])for(let i=2;i<row.length;i++)m.tri(row[0],row[i-1],row[i],PAINT,1);
  m.tube([0,1.397,.815],[0,1.806,4.489],.393,far?4:7,PAINT,1,.118,false);
  m.quad([0,1.517,4.099],[0,2.649,4.293],[0,2.696,4.668],[0,1.214,4.51],PAINT,1);
  m.quad([-.989,1.776,3.414],[-.989,1.776,3.818],[.989,1.776,3.818],[.989,1.776,3.414],PAINT,1);
  m.tube([0,2.23,0],[0,3.028,0],.112,5,STEEL,2,.078,false);
  for(let i=0;i<2;i++) {
    const j=i===0?1:-1;
    m.quad([-2.987,2.912,-2.987*j],[-3.107,2.918,-2.86*j],[2.987,2.912,2.987*j],[3.107,2.918,2.86*j],TRIM,10);
    m.tube([j*.873,.061,-2.149],[j*.873,.061,1.223],.061,4,TRIM,10,.061,false);
    for(const z of [-1.576,.33])ray(m,[j*.873,.063,z],[j*.71,.745,z+.159],.047,STEEL,2,far?3:5);
    if(!far){
      m.box(j*.337,2.326,-.156,.583,.431,1.741,SHADE,1,.084);
      for(const row of [rows[3],rows[5]])ray(m,mirror(row[1],j),mirror(row[2],j),.051,PAINT,1,4);
    }
  }
  if(!far)m.box(.168,1.979,4.381,.048,1.215,.107,TRIM,10,.483);
}
function distant(m,key,lod) {
  const far=lod>1;
  if(key==='freight')proxyTruck(m,far);
  else if(key==='moto')proxyMoto(m,far);
  else if(key==='jet')proxyJet(m,far);
  else if(key==='heli')proxyHeli(m,far);
  else proxyCar(m,key,far);
}

// Driver's view. The camera sits at VEHICLES[key].driver. Shell windows
// intentionally use reflective opaque glass, so this is a separate interior
// with open fields of view. Hardware is real geometry, including all gauges.
const AQUA=0x5bdddc, GOLD=0xffc15a, WHITE=0xf5ebca, CORAL=0xff5d44;
export function speedNeedle(m) {
  m.tri([-.005,-.013,.002],[.005,-.013,.002],[0,.061,.002],CORAL,4);
  m.tube([0,0,.002],[0,0,.006],.008,8,BLACK,10);
  m.tube([0,0,.006],[0,0,.007],.004,6,ALLOY,2);
}
function dial(m,center,tone=AQUA,tach=false) {
  const [x,y,z]=center;
  m.tube([x,y,z-.036],[x,y,z-.014],.083,24,STEEL,2);
  m.tube([x,y,z-.013],[x,y,z-.009],.076,24,0x0b121d,10);
  const mark=(a,r)=>[x-Math.sin(a)*r,y+Math.cos(a)*r,z-.005];
  const count=tach?24:30;
  for(let i=0;i<=count;i++) {
    const theta=2.28-4.56*i/count, major=i%3===0;
    const dr=major ? .052:.061, dw=major ? .032:.019;
    m.quad(mark(theta-dw,dr),mark(theta+dw,dr),mark(theta+dw,.069),mark(theta-dw,.069),
      tach&&i>=count*.75?CORAL:major?tone:0x9dbdc3,4);
  }
  face(m,x,y-.031,z-.004,.026,.004,tone,4);
}
function vents(m,x,y,z,w,h=.056) {
  m.box(x,y,z,w,h,.015,TRIM,10);
  for(let i=-1;i<=1;i++)face(m,x,y+i*h*.263,z+.011,w*.944,h*.122,0x4a4b54,2);
  face(m,x,y,z+.014,.013,h*.73,STEEL,2);
}
function smallRadio(m,x,y,z,tone) {
  m.box(x,y,z,.29,.118,.053,TRIM,10);
  face(m,x,y+.019,z+.029,.182,.042,BLACK,10);
  for(let i=0;i<14;i++){
    const h=.005+.017*(.5+.5*Math.sin(i*1.6));
    face(m,x-.075+i*.0115,y+.005+.5*h,z+.03,.007,h,i>10?GOLD:tone,4);
  }
  for(const s of SIDES) {
    m.tube([x+s*.119,y+.012,z+.025],[x+s*.119,y+.012,z+.046],.02,10,STEEL,2);
    face(m,x+s*.119,y+.022,z+.048,.003,.008,tone,4);
  }
  for(let i=-2;i<=2;i++)face(m,x+i*.038,y-.023,z+.031,.03,.021,STEEL,2);
}
function carCabin(m,key) {
  const v=VEHICLES[key], b=BODIES[key], [x,eye,z]=v.driver;
  const [wx,wy,wz]=v.steering;
  const sport=key==='comet'||key==='volt';
  const big=key==='dune'||v.kind==='truck';
  const classic=key==='saloon'||key==='cab'||key==='dune';
  const tone=classic||key==='comet'?GOLD:AQUA;
  const dash=classic?0x483a35:0x202633;
  const fabric=classic?0x8c6750:0x293447;
  const width=v.width*.482, lip=eye-.292, end=z-1.024, top=eye+.179, edge=z-.333;
  const near=width*.881;
  // A low bonnet beyond the cowl, with vents recessed into the nose.
  if(b&&key!=='van'){
    const f=b.side[0][0];
    const point=(s,k,u)=>{
      const [w,h,d]=station(b,u);
      return [s*k*w,h-d+.011,u];
    };
    const bonnet=[...b.side.map(p=>p[0]).filter(v=>v<end),end].map(u=>{
      const a=point(1,.731,u),e=add(point(1,.932,u),[0,.038,0]);
      return [mirror(e),mirror(a),a,e];
    });
    loft(m,bonnet,[[SHADE,1],[PAINT,1],[SHADE,1]]);
    for(const s of SIDES) {
      if(sport)for(let i=0;i<4;i++) {
        const u=f+(.313+i*.029)*(end-f);
        m.quad(...[point(s,.356,u),point(s,.617,u),point(s,.617,u+.018),point(s,.356,u+.018)].map(a=>add(a,[0,.012,0])),TRIM,10);
      }
    }
  }
  // Instrument binnacle and dash. Needle pivots are in vehicle space.
  m.box(0,lip-.211,end+.046,2*width,.432,.281,dash,10);
  m.box(0,lip-.016,end+.046,2*width,.079,.281,TRIM,10,-.064);
  for(const [l,r] of [[-width,x-.259],[x+.259,width]]) {
    m.box((l+r)*.5,lip-.089,z-.822,r-l,.027,.018,classic?0xad7852:PAINT,classic?13:12);
  }
  for(const s of SIDES) {
    m.box(s*width*.497,lip+.024,end-.045,width*.742,.012,.07,BLACK,10,-.064);
    for(let i=0;i<4;i++)m.box(s*width*.497,lip+.033,end-.071+i*.016,width*.708,.008,.006,STEEL,2,-.064);
  }
  const cap=([cx,cy,cz])=>[[-.273,-.081],[-.206,.061],[-.139,.083],[.139,.083],[.206,.061],[.273,-.081]]
    .map(([dx,dy])=>[cx+dx,cy+dy,cz]);
  loft(m,[cap([x,eye-.305,z-.924]),cap([x,eye-.313,z-.737])],[[TRIM,10]]);
  m.box(x,eye-.354,z-.813,.473,.229,.064,BLACK,10);
  dial(m,v.gauge,tone);
  dial(m,v.tach,tone,true);
  for(let i=-2;i<=2;i++) {
    face(m,x+i*.027,eye-.442,z-.755,.018,.009,[AQUA,tone,0x4fe398,tone,CORAL][i+2],4);
  }
  m.tube([x,eye-.377,z-.794],[wx,wy,wz-.031],.059,10,GASKET,10,.041);
  m.tube([x-.236,wy-.018,wz-.062],[x+.224,wy-.018,wz-.062],.008,6,TRIM,10);
  for(const s of SIDES) {
    m.tube([x+s*.181,wy-.018,wz-.062],[x+s*.233,wy-.018,wz-.062],.014,8,BLACK,10);
    vents(m,s*(width-.117),lip-.035,z-.824,.139);
  }
  m.box(.019,lip-.187,z-.769,.357,.361,.134,dash,10);
  for(const s of SIDES)vents(m,.019+s*.084,lip-.057,z-.691,.138);
  smallRadio(m,.019,lip-.181,z-.676,tone);
  m.box(.11,lip-.451,z-.201,.248,.251,.793,TRIM,10);
  m.tube([.109,lip-.337,z-.418],[.097,lip-.174,z-.415],.015,8,ALLOY,2);
  m.ellipsoid([.097,lip-.174,z-.415],[.039,.044,.053],8,4,BLACK,10);
  // Upper frame and side cards. Open glass avoids an opaque FP windscreen.
  m.box(0,top+.036,z+.52,near*2.174,.068,1.711,dash,11);
  m.box(0,top+.014,edge,near*2.021,.067,.097,TRIM,10);
  for(const s of SIDES) {
    const a=[width*s,lip,end],d=[near*s,top,edge];
    const shifted=(p,u)=>add(p,[-u*s,.007,0]);
    m.quad(a,d,shifted(d,.066),shifted(a,.095),dash,11);
    ray(m,a,d,.018,PAINT,1,6);
    ray(m,shifted(a,.102),shifted(d,.074),.012,BLACK,10,5);
    m.box(s*width,lip-.211,z+.12,.081,.467,2.273,dash,11);
    m.box(s*width,lip+.007,z+.093,.074,.047,2.273,TRIM,10);
    m.box(s*(width-.073),lip-.163,z+.097,.121,.064,.677,fabric,11);
    m.box(s*(width-.047),lip-.078,z-.211,.037,.044,.129,STEEL,2);
    m.box(s*width*.943,eye-.059,z+.327,.131,.553,.096,TRIM,10);
    // Mirror housings and rear seat bolsters.
    const mx=s*(width+.093),my=eye-.192,mz=z-.774;
    m.box(mx,my,mz,.186,big ? .171:.109,.082,PAINT,1,0,-s*.241);
    m.box(mx+s*.014,my,mz+.051,.169,big ? .151:.092,.015,TRIM,10,0,-s*.241);
    m.box(mx+s*.019,my,mz+.062,.146,big ? .132:.075,.012,0x7d93aa,3,0,-s*.241);
    ray(m,[s*width,lip,z-.706],[mx,my-.036,mz],.024,TRIM,10);
    m.box(-s*x,eye-.345,z+.316,.487,.568,.141,fabric,11,-.167);
    m.box(-s*x,eye-.093,z+.344,.219,.234,.119,fabric,11,-.147);
    m.box(-s*x,eye-.606,z+.036,.476,.161,.454,fabric,11);
  }
  // Rear-view mirror and bracket. No HUD numbers are baked into the model.
  const mx=x+.293;
  m.box(mx,eye+.186,z-.421,.039,.079,.041,TRIM,10,.336);
  m.box(mx,eye+.139,z-.409,.212,.064,.029,BLACK,10,0,-.139);
  m.box(mx+.004,eye+.139,z-.389,.197,.052,.009,0x778698,3,0,-.139);
}

function motoCabin(m) {
  // A low helmet perspective: the cowl, stays and instruments are the only
  // parts projecting into the forward field of view.
  const key='moto',gauge=VEHICLES[key].gauge;
  const section=(z,w,y)=>[[-w,y-.187,z],[-w*.853,y-.061,z],[-w*.441,y,z],
    [w*.441,y,z],[w*.853,y-.061,z],[w,y-.187,z]];
  loft(m,[section(-1.093,.326,1.283),section(-.942,.302,1.299)],[[PAINT,1]],true,[TRIM,10]);
  dial(m,gauge,GOLD);
  for(const s of SIDES) {
    m.box(s*.146,1.191,-.931,.099,.063,.029,BLACK,10);
    for(let i=0;i<4;i++)face(m,s*(.114+.021*i),1.191,-.914,.011,.029,i===3?CORAL:AQUA,4);
    ray(m,[s*.196,1.204,-.993],[s*.371,1.297,-.883],.012,TRIM,10);
    m.box(s*.414,1.307,-.88,.153,.082,.043,BLACK,10,0,-s*.257);
    m.box(s*.419,1.307,-.857,.128,.062,.015,0x788da6,3,0,-s*.257);
    m.tube([s*.127,1.026,-.661],[s*.183,1.139,-.89],.027,8,STEEL,2);
  }
  m.box(0,1.055,-.822,.303,.088,.294,BLACK,10,-.09);
}
function flightDeck(m) {
  const key='heli',v=VEHICLES[key];
  m.box(0,1.024,-2.41,1.65,.719,.434,TRIM,10);
  m.box(0,1.404,-2.384,1.704,.086,.478,BLACK,10,-.116);
  m.box(0,.919,-1.698,.28,.31,1.418,TRIM,10);
  dial(m,v.gauge,AQUA);
  for(const s of SIDES) {
    ray(m,[s*.874,1.172,-2.601],[s*.817,2.227,-1.991],.041,TRIM,10);
    ray(m,[s*.938,1.08,-1.726],[s*.912,2.223,-1.726],.047,BLACK,10);
    ray(m,[s*.938,1.08,-1.726],[s*.874,1.172,-2.601],.041,TRIM,10);
    m.box(.961*s,.883,-1.192,.153,.581,1.82,TRIM,10);
    m.box(.142*s,1.298,-2.168,.171,.172,.051,BLACK,10);
    for(let i=0;i<6;i++) {
      const h=.045+.063*Math.abs(Math.sin(i*.736));
      face(m,s*(.094+i*.02),1.245+h*.5,-2.136,.011,h,i===5?GOLD:AQUA,4);
    }
    for(let j=0;j<4;j++)m.box(.112*s,1.037,-1.296+j*.143,.064,.115,.049,STEEL,2,-.163);
  }
  // Small artificial horizon and standby instruments.
  for(const x of [-.589,.378,.568]){
    m.tube([x,1.305,-2.226],[x,1.305,-2.166],.085,16,BLACK,10);
    m.tube([x,1.305,-2.163],[x,1.305,-2.16],.07,16,0x386484,4);
    face(m,x,1.305,-2.157,.143,.006,GOLD,4);
    face(m,x,1.305,-2.156,.005,.033,WHITE,4);
  }
  m.box(0,2.346,-.91,1.823,.222,2.178,TRIM,10);
  ray(m,[0,1.365,-2.641],[0,2.339,-2.031],.019,BLACK,10);
  ray(m,[-.842,2.227,-1.994],[.842,2.227,-1.994],.035,TRIM,10);
  m.box(0,.557,-1.344,1.968,.153,2.143,TRIM,10);
}
export function cockpit(m,key) {
  if(key==='moto')motoCabin(m);
  else if(key==='jet'){
    speedboat(m,true);
    const [x,y,z]=VEHICLES.jet.gauge;
    m.box(x,y-.024,z-.057,.221,.209,.081,TRIM,10);
    dial(m,[x,y,z],GOLD);
  } else if(key==='heli')flightDeck(m);
  else carCabin(m,key);
}

// Bolt-on garage equipment. Separate buffers allow instant previews and
// independent tint changes; factory equipment stays on the base vehicle.
function ribbons(m,key,hoodOnly=false) {
  const b=BODIES[key], [start,z1,,h1,z2,,h2,end]=b.roof;
  const point=(x,z)=>{
    const [,h,d]=station(b,z);
    return [x,h-d+.013,z];
  };
  const path=(x,w,f,t)=>{
    if(t-f<.08)return;
    const zs=[f,...b.side.map(p=>p[0]).filter(v=>v>f&&v<t),t];
    for(let i=1;i<zs.length;i++){
      const u=zs[i-1],v=zs[i];
      m.quad(point(x,u),point(x+w,u),point(x+w,v),point(x,v),PAINT,12);
    }
  };
  for(const s of SIDES) {
    const extent=key==='volt' ? .091:.193;
    path(s*.027,s*(extent-.027),b.side[0][0]+.029,start-.009);
    if(hoodOnly)continue;
    path(s*.027,s*(extent-.027),end+.012,b.side.at(-1)[0]-.009);
    const col=(s,k,u,hh)=>[s*k,hh+(key==='van' ? .071:.026),u];
    m.quad(col(s,.027,z1,h1),col(s,extent,z1,h1),col(s,extent,z2,h2),col(s,.027,z2,h2),PAINT,12);
  }
}
function raceKit(m,key) {
  const b=BODIES[key], [f,fw]=b.side[0], [r,rw,rh]=b.side.at(-1);
  const ax=VEHICLES[key].wheels;
  const first=ax[0][2]+ax[0][3]+.077,last=ax[2][2]-ax[2][3]-.077;
  const [,,,,roofEnd,,roofHeight]=b.roof;
  ribbons(m,key);
  if(['van','dune','hatch'].includes(key)){
    for(const s of SIDES)m.box(s*rw*.513,roofHeight+.018,roofEnd-.011,.049,.081,.099,TRIM,10);
    m.box(0,roofHeight+.071,roofEnd+.057,rw*1.981,.059,.257,PAINT,12,-.17);
    m.box(0,roofHeight+.05,roofEnd+.151,rw*1.921,.041,.09,TRIM,10,-.118);
  } else if(key==='volt') {
    m.box(0,1.076,2.088,1.874,.037,.254,PAINT,12,-.091);
    for(const s of SIDES)m.box(s*.938,1.072,2.088,.043,.202,.343,PAINT,12,.075);
    m.box(0,.841,2.369,1.644,.043,.069,PAINT,12);
  } else {
    spoiler(m,rh-.017,r-.191,rw*1.972,.212,12,PAINT,.068);
  }
  for(const s of SIDES) {
    const corner=(z,t,d)=>sill(b,z,b.floor+t,s,d);
    m.quad(corner(first,.006,-.007),corner(last,.006,-.007),corner(last,.036,.094),corner(first,.029,.094),TRIM,10);
    m.quad(corner(first,.029,.094),corner(last,.036,.094),corner(last,.077,.091),corner(first,.049,.091),PAINT,12);
    m.quad(corner(last-.301,.077,.091),corner(last,.077,.091),corner(last,.25,.032),corner(last-.062,.167,.056),PAINT,12);
    const edge=(x,y,z)=>[x*s,b.floor+y,f+z];
    m.quad(edge(fw*.153,-.019,-.094),edge(fw*.966,-.018,-.133),
      edge(fw+.079,.007,.377),edge(fw*.045,.019,.288),TRIM,10);
    m.quad(edge(fw*.161,-.016,-.097),edge(fw*.966,-.013,-.136),
      edge(fw*.959,.009,-.133),edge(fw*.161,.009,-.098),PAINT,12);
    sideStrip(m,b,s,first,last,b.floor+.091,b.floor+.141,.022,PAINT,12,.017);
  }
}
function roadLights(m,y,z,total,r,separation,bracket=true) {
  const w=(total-1)*separation+r*2;
  if(bracket)m.box(0,y-r*.767,z+.017,w,.042,.112,TRIM,10);
  for(let i=0;i<total;i++) {
    const x=(i-(total-1)/2)*separation;
    m.box(x,y,z+.016,r*1.79,r*1.79,r*1.327,TRIM,10);
    roundLamp(m,x,y,z-r*.561,r,0xffdc7d,7,STEEL);
  }
}
function rallyKit(m,key) {
  const b=BODIES[key], [f,,fh]=b.side[0], [r]=b.side.at(-1);
  const [,z1,,,z2,,h2]=b.roof;
  const sport=key==='comet'||key==='volt';
  const cab=key==='cab'||key==='patrol';
  if(!cab){
    if(key==='dune'||key==='van') {
      if(key==='van')rack(m,1.561,2.266,.581,2.765);
      const h=key==='dune'?1.975:2.387;
      m.box(-.227,h+.149,.578,.756,.316,1.39,0x806044,11);
      for(const z of [.061,1.079])m.box(-.227,h+.154,z,.779,.343,.066,TRIM,10);
      m.box(.416,h+.109,.538,.416,.223,1.35,PAINT,12);
      const barZ=key==='van'?-.794:-.459;
      for(const s of SIDES)m.box(s*.516,h+.021,barZ,.039,.096,.078,TRIM,10);
      roadLights(m,h+.117,barZ,4,.094,.344);
    } else {
      const z=lerp(z1,z2,.33);
      m.box(0,h2+.091,z,.477,.121,.378,PAINT,12,.053);
      face(m,0,h2+.089,z-.203,.39,.069,TRIM,10);
      m.box(0,h2+.047,z,.507,.064,.412,TRIM,10);
      roadLights(m,fh+.073,f-.033,4,sport ? .086:.093,.218);
    }
  } else {
    roadLights(m,fh+.09,f-.066,4,.094,.231);
  }
  ribbons(m,key,true);
  for(const [x,,z,rad,width] of VEHICLES[key].wheels){
    const y=b.floor*.589+.083;
    m.box(x,y,z+rad+.075,width*1.107,y*1.644,.027,TRIM,10,.072);
    m.box(x,y*.328,z+rad+.094,width*1.08,.033,.014,PAINT,12,.074);
  }
  for(const s of SIDES){
    const panel=(z,y)=>sill(b,z+(key==='patrol' ? .862:0),y,s,sport ? .052:.029);
    const y=b.floor+(sport ? .179:.195);
    m.quad(panel(-.459,y),panel(-.102,y),panel(-.039,y+.227),panel(-.394,y+.227),0xf3ead1,13);
    for(let i=0;i<3;i++){
      const a=-.419+i*.09, q=(z,y)=>add(panel(z,y),[s*.009,0,0]);
      m.quad(q(a,y+.028),q(a+.064,y+.028),q(a+.133,y+.194),q(a+.069,y+.194),i===2?CORAL:i===1?GOLD:TRIM,13);
    }
  }
  if(key!=='van'&&key!=='dune') {
    m.box(0,b.floor+.139,r+.094,.541,.067,.067,STEEL,2);
    m.box(.228,b.floor+.103,r+.143,.084,.093,.079,0xf43a25,13);
  }
}
function otherKit(m,key,rally) {
  if(key==='moto') {
    if(rally) {
      for(const s of SIDES) {
        ray(m,[s*.172,.697,.432],[s*.276,.649,.473],.017,STEEL,2);
        m.box(s*.267,.637,.583,.171,.249,.404,TRIM,10);
        m.box(s*.267,.769,.583,.178,.044,.417,PAINT,12);
        face(m,s*.267,.648,.789,.121,.063,RED,6);
      }
      m.box(0,.967,.767,.413,.217,.289,TRIM,10);
      m.box(0,1.074,.767,.421,.041,.289,PAINT,12);
    } else {
      bikeShell(m,[[.411,.147,.841,.861],[.579,.144,.827,.939],[.876,.091,.811,.882]],PAINT,12);
      for(const s of SIDES)m.box(s*.254,.914,-.679,.283,.031,.176,PAINT,12,.109,s*.249,s*.174);
    }
  } else if(key==='jet') {
    if(rally) {
      for(const s of SIDES) {
        ray(m,[s*1.06,.745,1.129],[s*.927,1.89,1.416],.034,ALLOY,2);
        ray(m,[s*1.06,.729,1.781],[s*.927,1.89,1.416],.034,ALLOY,2);
      }
      m.box(0,1.9,1.416,1.945,.061,.396,PAINT,12);
      roadLights(m,1.994,1.34,2,.076,1.306);
    } else {
      spoiler(m,.687,3.126,1.949,.339,12,PAINT,.084);
      for(const s of SIDES)m.box(s*.517,.854,2.173,.471,.208,.346,PAINT,12,-.219);
    }
  } else if(key==='heli') {
    for(const s of SIDES) {
      if(rally) {
        m.tube([s*.882,.149,-1.993],[s*.882,.149,1.041],.151,10,PAINT,12);
        for(const z of [-1.661,.599])m.box(s*.882,.159,z,.314,.298,.087,TRIM,10);
        for(const z of [-.533,.109])m.box(s*.98,.833,z,.266,.078,.099,STEEL,2);
        m.box(s*1.146,.799,-.203,.258,.401,.894,0xee5532,13);
        m.box(s*1.146,.983,-.203,.269,.111,.91,TRIM,10);
      }else {
        m.box(s*1.123,.727,-.679,.879,.059,.352,PAINT,12,0,s*.181,s*.131);
        m.box(s*1.509,.798,-.606,.134,.112,.522,TRIM,10,.113);
      }
    }
  } else if(key==='freight') {
    if(rally){
      roadLights(m,3.234,-3.39,5,.094,.341);
      m.box(0,.636,-3.781,2.294,.099,.149,STEEL,2);
      for(const s of SIDES)m.box(s*.637,1.065,-3.805,.091,.991,.094,TRIM,10);
      m.box(0,1.542,-3.805,1.376,.086,.094,TRIM,10);
    } else {
      m.box(0,3.027,-3.516,2.346,.072,.297,PAINT,12,-.152);
      m.box(0,.429,-3.641,2.327,.153,.187,PAINT,12);
      for(const s of SIDES)m.box(s*1.134,.633,-.026,.108,.504,2.968,PAINT,12);
    }
  }
}
export function accessory(m,key,style) {
  const rally=style==='rally'||style===2;
  if(!rally&&style!=='street'&&style!=='spoiler'&&style!=='trim'&&style!==1)return;
  if(!BODIES[key])otherKit(m,key,rally);
  else if(rally)rallyKit(m,key);
  else raceKit(m,key);
}
