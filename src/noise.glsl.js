export const NOISE = /* glsl */`
uint ihash(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v>>16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v.x ^ v.z; }
uvec3 ihash3(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v>>16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec3 h3(ivec2 c, uint s){ return vec3(ihash3(uvec3(uint(c.x+0x40000), uint(c.y+0x40000), s)) >> 8u) / 16777216.0; }
vec2 grad2(ivec2 c, uint s){ float a = float(ihash(uvec3(uint(c.x+0x40000), uint(c.y+0x40000), s))>>8u)/16777216.0*6.2831853; return vec2(cos(a), sin(a)); }
float gnoise(vec2 p, uint s){
  vec2 f = floor(p); ivec2 i = ivec2(f); f = p - f;
  vec2 u = f*f*f*(f*(f*6.-15.)+10.);
  return 1.4*mix(mix(dot(grad2(i,s),f), dot(grad2(i+ivec2(1,0),s),f-vec2(1,0)),u.x),
             mix(dot(grad2(i+ivec2(0,1),s),f-vec2(0,1)), dot(grad2(i+ivec2(1,1),s),f-vec2(1,1)),u.x),u.y);
}
`;
