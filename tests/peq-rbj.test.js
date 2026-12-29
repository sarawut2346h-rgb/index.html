"use strict";

const assert = require("node:assert/strict");

function coefficients(freq, q, gainDb, type, sampleRate) {
  const f = Math.max(20, Math.min(Math.min(20000, sampleRate * 0.499), freq));
  const A = Math.pow(10, gainDb / 40);
  const w0 = 2 * Math.PI * f / sampleRate;
  const cw = Math.cos(w0), sw = Math.sin(w0);
  let b0, b1, b2, a0, a1, a2;

  if (type === "Low Shelf" || type === "High Shelf") {
    const S = 1;
    const alpha = sw / 2 * Math.sqrt((A + 1 / A) * (1 / S - 1) + 2);
    const beta = 2 * Math.sqrt(A) * alpha;
    if (type === "Low Shelf") {
      b0 = A * ((A + 1) - (A - 1) * cw + beta);
      b1 = 2 * A * ((A - 1) - (A + 1) * cw);
      b2 = A * ((A + 1) - (A - 1) * cw - beta);
      a0 = (A + 1) + (A - 1) * cw + beta;
      a1 = -2 * ((A - 1) + (A + 1) * cw);
      a2 = (A + 1) + (A - 1) * cw - beta;
    } else {
      b0 = A * ((A + 1) + (A - 1) * cw + beta);
      b1 = -2 * A * ((A - 1) + (A + 1) * cw);
      b2 = A * ((A + 1) + (A - 1) * cw - beta);
      a0 = (A + 1) - (A - 1) * cw + beta;
      a1 = 2 * ((A - 1) - (A + 1) * cw);
      a2 = (A + 1) - (A - 1) * cw - beta;
    }
  } else {
    const alpha = sw / (2 * q);
    b0 = 1 + alpha * A;
    b1 = -2 * cw;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cw;
    a2 = 1 - alpha / A;
  }

  assert.ok(Number.isFinite(a0) && Math.abs(a0) > 1e-12, "finite nonzero a0");
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

function responseDb(c, hz, sampleRate) {
  const [b0, b1, b2, a1, a2] = c;
  const w = 2 * Math.PI * Math.min(hz, sampleRate * 0.499) / sampleRate;
  const c1 = Math.cos(w), s1 = Math.sin(w);
  const c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const nr = b0 + b1 * c1 + b2 * c2;
  const ni = -(b1 * s1 + b2 * s2);
  const dr = 1 + a1 * c1 + a2 * c2;
  const di = -(a1 * s1 + a2 * s2);
  return 20 * Math.log10(Math.hypot(nr, ni) / Math.hypot(dr, di));
}

function maxPoleRadius(a1, a2) {
  const discriminant = a1 * a1 - 4 * a2;
  if (discriminant >= 0) {
    const root = Math.sqrt(discriminant);
    return Math.max(Math.abs((-a1 + root) / 2), Math.abs((-a1 - root) / 2));
  }
  return Math.sqrt(Math.abs(a2));
}

let cases = 0, maxRadius = 0, maxBellCenterError = 0, maxShelfPassbandError = 0;
for (const sampleRate of [44100, 48000, 96000]) {
  const freqs = [20, 30, 100, 1000, 5000, 10000, Math.min(20000, sampleRate * 0.45)];
  for (const freq of freqs) {
    for (const q of [0.3, 0.5, 1, 2, 5, 10]) {
      for (const gain of [-15, -6, 0, 6, 15]) {
        for (const type of ["Bell", "Low Shelf", "High Shelf"]) {
          const c = coefficients(freq, q, gain, type, sampleRate);
          const radius = maxPoleRadius(c[3], c[4]);
          assert.ok(radius < 1, `unstable poles: fs=${sampleRate}, f=${freq}, q=${q}, gain=${gain}, type=${type}, r=${radius}`);
          maxRadius = Math.max(maxRadius, radius);
          if (type === "Bell") {
            maxBellCenterError = Math.max(maxBellCenterError, Math.abs(responseDb(c, freq, sampleRate) - gain));
          } else {
            const passbandHz = type === "Low Shelf" ? 1 : sampleRate * 0.499;
            maxShelfPassbandError = Math.max(maxShelfPassbandError, Math.abs(responseDb(c, passbandHz, sampleRate) - gain));
          }
          cases++;
        }
      }
    }
  }
}

assert.ok(maxBellCenterError < 1e-6, `Bell center gain error too high: ${maxBellCenterError} dB`);
assert.ok(maxShelfPassbandError < 0.01, `Shelf passband gain error too high: ${maxShelfPassbandError} dB`);
console.log(JSON.stringify({ status: "PASS", cases, maxPoleRadius: maxRadius, maxBellCenterErrorDb: maxBellCenterError, maxShelfPassbandErrorDb: maxShelfPassbandError }));
