// Shared physical constants and lighting set-up.
// World axes: +x = north, +y = up, +z = east (toward the sun). Eagle flies toward -z (west).
import * as THREE from 'three';
export const SUN_EL = 10.8 * Math.PI / 180;           // sun elevation at Tranquility Base, 20 July 1969
export const SUN_DIR = new THREE.Vector3(0, Math.sin(SUN_EL), Math.cos(SUN_EL));
export const SUN_TAN = Math.tan(SUN_EL);
export const SUN_I = 12;                              // sun irradiance in scene units
// many phones cannot filter 32-bit float textures: then heights are interpolated by hand
export const FLOAT_LINEAR = !/[?&]nolinear/.test(globalThis.location?.search || '') && (() => { try { const g = document.createElement('canvas').getContext('webgl2'), ok = !!g?.getExtension('OES_texture_float_linear'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok; } catch { return true; } })();
export const BASE_LOOKUP = FLOAT_LINEAR ? 'float baseT(highp sampler2DArray t,vec3 u){ return textureLod(t,u,0.).r; }' : `float baseT(highp sampler2DArray t,vec3 u){ ivec2 n=textureSize(t,0).xy; vec2 p=u.xy*vec2(n)-.5,f=fract(p); ivec2 b=ivec2(floor(p)),m=n-1; int l=int(u.z+.5);
  return mix(mix(texelFetch(t,ivec3(clamp(b,ivec2(0),m),l),0).r,texelFetch(t,ivec3(clamp(b+ivec2(1,0),ivec2(0),m),l),0).r,f.x),mix(texelFetch(t,ivec3(clamp(b+ivec2(0,1),ivec2(0),m),l),0).r,texelFetch(t,ivec3(clamp(b+ivec2(1,1),ivec2(0),m),l),0).r,f.x),f.y); }`;
export const G_MOON = 1.622;
export const FT = 0.3048;
export const WEST = { x: -42, z: 190, r: 84 };          // West Crater, the one Armstrong flew over
export const LITTLE_WEST = { x: -14, z: -70, r: 16 }; // Little West Crater
