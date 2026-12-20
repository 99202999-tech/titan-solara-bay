"""Proportional neck sculpt shared by Blender and the numerical fit test.

Millimetres in head space. A rear-biased brush reshapes the nape while
preserving the underside of the moving jaw. The new lower lip of the mesh
nests inside the separately rigged neck and shoulders.
"""
import numpy as np
from cast_profiles import ACTORS,FEMALE,rgb8
COLOURS={'0':(184,125,102),'9':(188,130,97),'12':(178,126,95)}
COLOURS.update({slot:rgb8(actor.skin) for slot,actor in ACTORS.items()})
def smooth(a,b,t):
    v=np.clip((t-a)/(b-a),0,1)
    return v*v*(3.-2.*v)
def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),.000001)
def throat(style,y):
    # The body designer's shared moving throat. Positive z points rearward.
    h=[-70,-55,-40,-25,-12,0,10,22]
    width=np.interp(y,h,[66,54,52,51,51,49,45,34])
    front=np.interp(y,h,[-54,-47,-46,-44,-42,-39,-34,-23])
    back=np.interp(y,h,[69,58,56,55,55,53,49,41])
    if style=='12':width+=2.5;back+=1.
    if style in FEMALE:width*=.933;front*=.933;back*=.933
    return width,(back-front)*.5,(front+back)*.5
def warp(points,style):
    x,y,z=points.T
    grown=smooth(-27,-58,y)
    width=51.2+grown*2.7
    depth=48.7+grown*3.68
    middle=5.56
    if style=='12':
        width+=2.5
        depth+=.5
        middle+=.5
    if style in FEMALE:width*=.933;depth*=.933;middle*=.933
    R=np.sqrt((x/width)**2+((z-middle)/depth)**2)
    target=1.006+.181*smooth(-19,12,y)-.046*smooth(-14,-33,y)-.286*smooth(-29,-53,y)
    # A gentle clamping profile prevents collapse on oblique angles.
    pressure=smooth(37,-9,y)*smooth(-77,-21,z)
    scale=1.+.921*pressure*(np.minimum(1.035,target/np.maximum(R,.35))-1.)
    return np.column_stack((x*scale,y,middle+(z-middle)*scale))
def blend_region(points,style):
    x,y,z=points.T
    rx,rz,mid=throat(style,y)
    rho=np.sqrt((x/rx)**2+((z-mid)/rz)**2)
    amount=smooth(6,-17,y)*smooth(-68,-41,z)*smooth(1.195,1.005,rho)
    # Match the cheek material to the adjoining shirt-neck skin shader.
    ao=np.interp(y,[-70,-40,-20,3],[.945,.887,.852,.834])
    ao-=.055*smooth(4,-25,z)*smooth(-75,-45,y)
    normal=unit(np.column_stack((x/rx**2,np.full_like(x,.00095),(z-mid)/rz**2)))
    return amount,ao,normal
def sculpt(style,points,src,section):
    q=warp(points,style)
    region=np.flatnonzero(np.max(np.abs(q-points),axis=1)>.00001)
    if len(region):
        rest=points[region]
        D=np.eye(3,dtype=np.float32)
        J=np.stack([(warp(rest+d*.02,style)-warp(rest-d*.02,style))/.04 for d in D],axis=2)
        assert np.min(np.linalg.det(J))>.006,'Nape deformation inverted the skin'
        inv=np.linalg.inv(J)
        def rotate(v):
            return unit(np.einsum('ni,nij->nj',v,inv))
        n=src[region,3:6]
        new=rotate(n)
        if section==0:
            for start in [34,37]:
                src[region,start:start+3]=rotate(n+src[region,start:start+3])-new
        if section in (2,8,22,23):
            src[region,13:16]=unit(np.einsum('nij,nj->ni',J,src[region,13:16]))
        src[region,3:6]=new
        # A speaking jaw rotates over a relatively fixed throat. Applying
        # the full pressure brush to both jaw endpoints pulls the submental
        # fold backwards too far, so feather into the motion above the rim.
        anchor=smooth(-77,-34,rest[:,2])*smooth(37,-16,rest[:,1])
        coupling=smooth(-73,-24,rest[:,2])*smooth(4,-36,rest[:,1])
        for start in range(16,34,3):
            block=src[region,start:start+3]
            if np.max(np.abs(block))>1.e-6:
                deformed=warp(rest+block,style)-q[region]
                swing=block+(deformed-block)*(.633*anchor[:,None])
                src[region,start:start+3]=swing*(1.-.94*coupling[:,None])
    if section==0:
        amount,ao,normal=blend_region(q,style)
        src[:,8:11]=np.array(COLOURS[style])/255.
        src[:,13]=amount
        src[:,14]=ao
        mix=amount[:,None]*.951
        src[:,3:6]=unit(src[:,3:6]*(1.-mix)+normal*mix)
        src[:,34:40]*=1.-mix
    return q

