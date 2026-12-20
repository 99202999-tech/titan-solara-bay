#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 texcoord;
layout(location=3) in vec4 colorKind;
layout(location=4) in vec4 detail;
layout(location=5) in vec3 dBlink;
layout(location=6) in vec3 dMouth;
layout(location=7) in vec3 dRound;
layout(location=8) in vec3 dSmile;
layout(location=9) in vec3 dBrow;
layout(location=10) in vec3 dFocus;
layout(location=11) in vec3 nBlink;
layout(location=12) in vec3 nMouth;
uniform mat4 vp;
uniform vec4 channels;
uniform vec2 expression;
out vec3 p;
out vec3 n;
out vec2 uv;
out vec4 extra;
out vec3 tint;
flat out int kind;
void main(){
    p=position+dBlink*channels.x+dMouth*channels.y+dRound*channels.z+dSmile*channels.w+dBrow*expression.x+dFocus*expression.y;
    n=normal+nBlink*channels.x+nMouth*channels.y;
    tint=colorKind.xyz;
    kind=int(round(colorKind.w));
    uv=texcoord;
    extra=detail;
    gl_Position=vp*vec4(p,1.);
}
