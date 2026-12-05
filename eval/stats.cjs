'use strict';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((s, v) => s + Number(v), 0) / arr.length;
}

function round4(n) {
  return Math.round(Number(n || 0) * 10000) / 10000;
}

function pairedBootstrapCI(xs, ys, { B = 10000, alpha = 0.05, seed = 2027 } = {}) {
  if (xs.length !== ys.length || xs.length === 0) {
    throw new Error('pairedBootstrapCI requires equal non-empty arrays');
  }
  const n = xs.length;
  const diffs = xs.map((x, i) => Number(x) - Number(ys[i]));
  const obs = mean(diffs);
  const rand = mulberry32(seed);
  const samples = new Array(B);
  for (let b = 0; b < B; b++) {
    let s = 0;
    for (let i = 0; i < n; i++) {
      s += diffs[Math.floor(rand() * n)];
    }
    samples[b] = s / n;
  }
  samples.sort((a, b) => a - b);
  const loIdx = Math.max(0, Math.floor((alpha / 2) * B));
  const hiIdx = Math.min(B - 1, Math.floor((1 - alpha / 2) * B));
  return {
    n,
    B,
    mean_diff: round4(obs),
    ci_lo: round4(samples[loIdx]),
    ci_hi: round4(samples[hiIdx]),
  };
}

function bootstrapMeanCI(xs, { B = 10000, alpha = 0.05, seed = 2027 } = {}) {
  return pairedBootstrapCI(xs, new Array(xs.length).fill(0), { B, alpha, seed });
}

function pairedSignFlipPValue(xs, ys, { B = 10000, seed = 2027 } = {}) {
  if (xs.length !== ys.length || xs.length === 0) {
    throw new Error('pairedSignFlipPValue requires equal non-empty arrays');
  }
  const diffs = xs.map((x, i) => Number(x) - Number(ys[i]));
  const n = diffs.length;
  const obs = Math.abs(mean(diffs));
  if (obs === 0) return 1.0;

  // Exact enumeration when n <= 14 (2^14 = 16,384 fast & exact!)
  if (n <= 14) {
    const total = 1 << n;
    let extreme = 0;
    for (let mask = 0; mask < total; mask++) {
      let s = 0;
      for (let i = 0; i < n; i++) {
        s += (mask & (1 << i)) ? diffs[i] : -diffs[i];
      }
      if (Math.abs(s / n) >= obs - 1e-12) extreme += 1;
    }
    return round4(extreme / total);
  }

  // Monte Carlo paired sign-flip with Phipson-Smyth (1 + extreme) / (B + 1)
  const rand = mulberry32(seed);
  let extreme = 0;
  for (let b = 0; b < B; b++) {
    let s = 0;
    for (let i = 0; i < n; i++) {
      s += rand() < 0.5 ? diffs[i] : -diffs[i];
    }
    if (Math.abs(s / n) >= obs - 1e-12) extreme += 1;
  }
  return round4((1 + extreme) / (B + 1));
}

function holmBonferroni(rawPValues) {
  const m = rawPValues.length;
  const indexed = rawPValues.map((p, idx) => ({ idx, p: Number(p) }));
  indexed.sort((a, b) => a.p - b.p);
  const adjusted = new Array(m);
  let runningMax = 0;
  for (let rank = 0; rank < m; rank++) {
    const val = Math.min(1.0, indexed[rank].p * (m - rank));
    runningMax = Math.max(runningMax, val);
    adjusted[indexed[rank].idx] = round4(runningMax);
  }
  return adjusted;
}

module.exports = {
  mulberry32,
  mean,
  round4,
  pairedBootstrapCI,
  bootstrapMeanCI,
  pairedSignFlipPValue,
  holmBonferroni,
};
