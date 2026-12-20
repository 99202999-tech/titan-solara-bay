// Relative to a service building's centre. Both the worker mesh and the
// collision plan consume these exact dimensions, including the seat backs.
// Leave the middle of every venue free for the door, camera and story events.
export function furnishings(type){
 const items=[]
 const add=(kind,x,z,w,d,h,face=1,bottom=0)=>items.push({kind,x,z,w,d,h,face,bottom})
 const palm=(x,z)=>add('palm',x,z,1.04,1.04,.96)
 const seat=(x,z,width,face)=>{
   add('seat',x,z,width,.796,.576,face)
   add('back',x,z-face*.301,width,.194,1.167,face,.576)
 }
 const booth=(x,z,w=2.56)=>{
   add('table',x,z,w,1.38,.833)
   seat(x,z-2.09,w+.14,1)
   seat(x,z+2.09,w+.14,-1)
 }
 switch(type){
   case 'cafe':
     booth(-15.86,-5.27);booth(-16.76,5.08);booth(-8.04,5.78)
     booth(-7.73,-5.54);booth(13.71,5.42)
     palm(19.74,7.44);palm(-20.48,.5)
     break
   case 'radio':
     add('studioBooth',-13.65,-11.095,10.3,3.05,5.19)
     add('studioLibrary',12.46,12.365,8.85,.75,1.52)
     booth(-14.69,-1.62,3.98)
     add('records',-19.35,-7.85,3.27,1.23,1.18)
     add('records',16.28,5.76,3.27,1.23,1.18)
     palm(-8.99,-5.84);palm(20.64,-6.14)
     break
   case 'shop':
     add('shelf',-16.25,-3.39,1.71,8.48,1.64)
     add('shelf',-8.72,-3.39,1.71,8.48,1.64)
     add('shelf',-11.81,6.32,6.46,1.71,1.64)
     add('shelf',14.32,5.93,6.46,1.71,1.64)
     palm(20.41,8.71)
     break
   case 'bank':
     seat(-12.72,-4.78,5.67,1);seat(-12.72,4.48,5.67,-1)
     seat(12.51,5.66,5.67,-1)
     palm(-18.24,-4.78);palm(17.68,5.66)
     break
   case 'arcade':
     booth(-14.23,3.46,3.71);seat(13.92,5.64,5.13,-1)
     break
   case 'garage':
     add('bench',-14.56,-4.63,6.86,1.61,1.043)
     add('tools',-17.26,6.48,3.84,1.54,1.094)
     add('tools',17.84,6.48,3.84,1.54,1.094)
     break
   case 'dealer':
     booth(-15.79,-3.92,3.28);palm(-15.79,4.7);palm(17.87,6.09)
     break
 }
 return items
}

