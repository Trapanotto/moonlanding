// Shared physical constants and lighting set-up.
// World axes: +x = north, +y = up, +z = east (toward the sun). Eagle flies toward -z (west).
import * as THREE from 'three';
export const SUN_EL = 10.8 * Math.PI / 180;           // sun elevation at Tranquility Base, 20 July 1969
export const SUN_DIR = new THREE.Vector3(0, Math.sin(SUN_EL), Math.cos(SUN_EL));
export const SUN_TAN = Math.tan(SUN_EL);
export const SUN_I = 12;                              // sun irradiance in scene units
export const G_MOON = 1.622;
export const FT = 0.3048;
export const WEST = { x: -42, z: 190, r: 84 };          // West Crater, the one Armstrong flew over
export const LITTLE_WEST = { x: -14, z: -70, r: 16 }; // Little West Crater
