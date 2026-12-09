/**
 * Mold price estimation engine.
 * Based on: steel weight × price factor methodology from Boyan Manufacturing.
 *
 * All dimensions in mm, prices in USD.
 */

const STEEL_PRICES = {
  P20: 1.8,   // $/kg – general purpose
  '718H': 3.0, // $/kg – improved pre-hardened
  H13: 5.0,   // $/kg – hot-work tool steel
  S136: 10.0  // $/kg – corrosion resistant / mirror
};

// Price factor = how many times the raw material cost the mold sells for
// Higher = more machining labour, tighter tolerances
const COMPLEXITY_FACTOR = {
  very_simple: [2.5, 3.5],
  simple:      [3.5, 4.5],
  medium:      [4.5, 5.5],
  complex:     [5.5, 7.0],
  very_complex:[7.0, 10.0]
};

const SLIDER_MULTIPLIER = {
  none:    [1.00, 1.00],
  one:     [1.15, 1.30],
  two_plus:[1.30, 1.55]
};

// Cavity multiplier vs single: larger base + runner system but shared
const CAVITY_MULTIPLIER = {
  1:  [1.00, 1.00],
  2:  [1.60, 1.85],
  4:  [2.60, 3.00],
  8:  [4.00, 4.80],
  16: [6.50, 7.50]
};

const SURFACE_MULTIPLIER = {
  standard:  [1.00, 1.00],
  textured:  [1.10, 1.20],
  polished:  [1.30, 1.60]
};

// Country multiplier vs China (1.0)
const COUNTRY_MULTIPLIER = {
  china:   1.0,
  india:   1.2,
  vietnam: 1.1,
  usa:     5.0,
  europe:  6.0
};

function getMoldMargins(partL, partW, partH) {
  const maxDim = Math.max(partL, partW);
  let T;
  if (maxDim <= 100) T = 55;
  else if (maxDim <= 200) T = 80;
  else if (maxDim <= 350) T = 110;
  else T = 150;

  // Cavity height = part height + parting line + base
  const baseH = Math.max(100, partH * 0.8 + 80);
  return { T, baseH };
}

function calculatePrice(params) {
  const {
    partL, partW, partH,
    cavities = 1,
    sliders = 'none',
    steelGrade = 'P20',
    complexity = 'medium',
    surfaceFinish = 'standard',
    country = 'china'
  } = params;

  const L = Math.max(partL, partW);
  const W = Math.min(partL, partW);

  const { T, baseH } = getMoldMargins(L, W, partH);

  // Single-cavity mold block dimensions
  const moldL = L + 2 * T;
  const moldW = W + 2 * T;
  const moldH = partH + baseH;

  const steelWeightKg = (moldL * moldW * moldH * 7.85) / 1_000_000;
  const materialCost = steelWeightKg * STEEL_PRICES[steelGrade];

  const [cfMin, cfMax] = COMPLEXITY_FACTOR[complexity] || COMPLEXITY_FACTOR.medium;
  const [sfMin, sfMax] = SLIDER_MULTIPLIER[sliders] || SLIDER_MULTIPLIER.none;
  const [cavMin, cavMax] = CAVITY_MULTIPLIER[cavities] || CAVITY_MULTIPLIER[1];
  const [finMin, finMax] = SURFACE_MULTIPLIER[surfaceFinish] || SURFACE_MULTIPLIER.standard;
  const cm = COUNTRY_MULTIPLIER[country] || 1.0;

  let priceMin = materialCost * cfMin * sfMin * cavMin * finMin * cm;
  let priceMax = materialCost * cfMax * sfMax * cavMax * finMax * cm;

  // Apply floor
  priceMin = Math.max(priceMin, 500 * cm);
  priceMax = Math.max(priceMax, 800 * cm);

  return {
    priceMin: Math.round(priceMin),
    priceMax: Math.round(priceMax),
    steelWeightKg: Math.round(steelWeightKg * 100) / 100,
    moldDimensions: {
      L: Math.round(moldL),
      W: Math.round(moldW),
      H: Math.round(moldH)
    }
  };
}

module.exports = { calculatePrice };
