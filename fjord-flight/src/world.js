// The world: art direction, the hour track and the grade. The land itself lives in fjord/path.js and
// fjord/surface.js; this file decides light, colour and the look.
//
//   WORLD:      an endless Norwegian fjord, flown low by a small red seaplane
//   TIME:       first light -> sunrise -> clear bright morning, low mist on glass-calm water
//   HERO SHOT:  chase cam low over mirror water, the sun breaking at the far end between 600-900 m walls
//   DIRECTION:  "Fjord sunrise" (custom, docs/observations.md)
//   CAMERA:     low drone
//   DIALS:      REALISM 9 · DENSITY 8 · LIFE 8

export const TITLE = 'Fjord Flight';
export const SEED = 7;

// The fjord runs toward +Z and the sun rises at its far end, a few degrees off the axis: the walls take it at a
// grazing angle (one warm, one in blue shade as the fjord bends) and it clears the far ridges from about 6 degrees.
export const SUN_AZIMUTH = 0.045;

// The day track. t runs 0..1: 0 first light, 0.24 sun just under the far ridge, 0.46 sunrise,
// 0.72 golden morning, 1 bright morning. Fields beyond the kit's are read by the fjord systems:
// mist (density of the low mist), mistTop (height of the mist layer in metres), mistSun (sun scatter in mist).
export const FJORD_DAY = [
  {
    t: 0.0, sunElevation: -2.6, sunIntensity: 0.55, hemiIntensity: 2.5, groundFill: 1.0, fogDensity: 0.00011, valleyDensity: 0.00032,
    exposure: 1.22, lamps: 0.95, cloudAmount: 0.42, glow: 0.75, stars: 0.06, mist: 1.0, mistTop: 34, mistSun: 0.5,
    sunColor: 0xff8670, skyZenith: 0x27456f, skyMid: 0x6a80ab, skyHorizonSun: 0xf3a184, skyHorizonAway: 0x7f8cb6, skyGlow: 0xff8a6a,
    fogSun: 0xb7909a, fogAway: 0x667aa4, hemiSky: 0x7e9ad0, hemiGround: 0x3c3f49, cloudLit: 0xf09c9e, cloudShade: 0x46507a,
  },
  {
    t: 0.24, sunElevation: 4.4, sunIntensity: 2.6, hemiIntensity: 2.5, groundFill: 1.0, fogDensity: 0.00012, valleyDensity: 0.00036,
    exposure: 1.12, lamps: 0.7, cloudAmount: 0.54, glow: 1.15, stars: 0, mist: 1.0, mistTop: 34, mistSun: 1.0,
    sunColor: 0xff9650, skyZenith: 0x365c94, skyMid: 0x879cc2, skyHorizonSun: 0xffb272, skyHorizonAway: 0xa9a6bd, skyGlow: 0xff9a4c,
    fogSun: 0xdfa176, fogAway: 0x7e8fb1, hemiSky: 0x8aa3d2, hemiGround: 0x4a4440, cloudLit: 0xffab7c, cloudShade: 0x55577a,
  },
  {
    t: 0.46, sunElevation: 9.6, sunIntensity: 4.8, hemiIntensity: 2.45, groundFill: 1.0, fogDensity: 0.00012, valleyDensity: 0.00036,
    exposure: 0.97, lamps: 0.15, cloudAmount: 0.56, glow: 1.2, stars: 0, mist: 0.9, mistTop: 32, mistSun: 1.0,
    sunColor: 0xffb466, skyZenith: 0x3b659a, skyMid: 0x90a8c8, skyHorizonSun: 0xffcc8a, skyHorizonAway: 0xbbb6c8, skyGlow: 0xffbc66,
    fogSun: 0xecbc88, fogAway: 0x94a6c2, hemiSky: 0x9ab4da, hemiGround: 0x5a4c3a, cloudLit: 0xffc690, cloudShade: 0x5f6286,
  },
  {
    t: 0.72, sunElevation: 17.0, sunIntensity: 5.3, hemiIntensity: 2.2, groundFill: 0.96, fogDensity: 0.00011, valleyDensity: 0.00030,
    exposure: 0.93, lamps: 0.0, cloudAmount: 0.5, glow: 0.85, stars: 0, mist: 0.62, mistTop: 28, mistSun: 1.0,
    sunColor: 0xffd29a, skyZenith: 0x3f70b0, skyMid: 0x95b6d8, skyHorizonSun: 0xf4e2c4, skyHorizonAway: 0xc2d2e2, skyGlow: 0xffd8a0,
    fogSun: 0xe4d4bc, fogAway: 0xa5bad4, hemiSky: 0xa6c2e6, hemiGround: 0x625640, cloudLit: 0xfff0da, cloudShade: 0x8d9ab4,
  },
  {
    t: 1.0, sunElevation: 29.0, sunIntensity: 5.2, hemiIntensity: 1.85, groundFill: 0.95, fogDensity: 0.000095, valleyDensity: 0.00022,
    exposure: 0.9, lamps: 0.0, cloudAmount: 0.4, glow: 0.55, stars: 0, mist: 0.34, mistTop: 22, mistSun: 0.9,
    sunColor: 0xfff0da, skyZenith: 0x356cb4, skyMid: 0x86b0dc, skyHorizonSun: 0xdfe6ee, skyHorizonAway: 0xc4d6e8, skyGlow: 0xfff2d8,
    fogSun: 0xd4dee8, fogAway: 0xacc4de, hemiSky: 0xaccaf0, hemiGround: 0x5e5a46, cloudLit: 0xffffff, cloudShade: 0x9daac2,
  },
];

// Where the day starts (the first second must already be beautiful: the sky is alight and the peaks have
// caught the sun while the water is still blue), how long first light -> bright morning takes, in seconds.
export const DAY_START = 0.26;
export const DAY_SECONDS = 600;

// A gentle finish: a touch of blue in the shadows, a touch of warmth in the highlights.
export const GRADE = { saturation: 1.02, contrast: 1.05, lift: [0.002, 0.005, 0.012], gain: [1.015, 1.0, 0.975] };
