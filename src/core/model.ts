import type { Shot } from './shots';

export type ModelShot = Pick<Shot, 'x' | 'y' | 'zone' | 'value' | 'made' | 'secondsLeft' | 'scoreDiff'>;

export const FEATURE_NAMES = [
  'distance',
  'beyond 1.5 m',
  'beyond 3 m',
  'beyond 6 m',
  'beyond 8 m',
  'angle',
  'three-pointer',
  'clock',
  'last seconds',
  'lead',
] as const;

export function features(shot: ModelShot): number[] {
  const distance = Math.hypot(shot.x, shot.y) / 100;
  const hinge = (from: number) => Math.max(0, distance - from);
  return [
    distance,
    hinge(1.5),
    hinge(3),
    hinge(6),
    hinge(8),
    Math.abs(Math.atan2(shot.x, Math.max(shot.y, 0))),
    shot.value === 3 ? 1 : 0,
    shot.secondsLeft / 600,
    shot.secondsLeft <= 3 ? 1 : 0,
    Math.max(-20, Math.min(20, shot.scoreDiff)) / 20,
  ];
}

export interface TrainOptions {
  hidden: number;
  epochs: number;
  learningRate: number;
  l2: number;
  seed: number;
}

export interface ShotModel {
  predict(shot: ModelShot): number;
}

export function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

export function train(shots: ModelShot[], options: TrainOptions): ShotModel {
  if (shots.length === 0) {
    throw new Error('Cannot train on an empty set of shots');
  }
  const { hidden: H, epochs, learningRate, l2, seed } = options;
  const raw = shots.map(features);
  const D = raw[0].length;
  const mean = Array.from({ length: D }, (_, j) => raw.reduce((sum, row) => sum + row[j], 0) / raw.length);
  const scale = mean.map((m, j) => Math.sqrt(raw.reduce((sum, row) => sum + (row[j] - m) ** 2, 0) / raw.length) || 1);
  const normalize = (row: number[]) => row.map((value, j) => (value - mean[j]) / scale[j]);
  const X = raw.map(normalize);
  const rng = random(seed);

  const inputs = H || D;
  const outAt = H ? H * D + H : 0;
  const weights = new Float64Array(outAt + inputs + 1);
  if (H) {
    for (let i = 0; i < weights.length; i++) {
      weights[i] = (rng() * 2 - 1) / Math.sqrt(i < outAt ? D : H);
    }
  }
  const biasAt = weights.length - 1;
  const madeRate = Math.min(0.99, Math.max(0.01, shots.filter((s) => s.made).length / shots.length));
  weights[biasAt] = Math.log(madeRate / (1 - madeRate));

  const activation = new Float64Array(H);
  const forward = (x: number[]) => {
    for (let h = 0; h < H; h++) {
      let sum = weights[H * D + h];
      for (let j = 0; j < D; j++) {
        sum += weights[h * D + j] * x[j];
      }
      activation[h] = Math.tanh(sum);
    }
    const layer = H ? activation : x;
    let z = weights[biasAt];
    for (let k = 0; k < inputs; k++) {
      z += weights[outAt + k] * layer[k];
    }
    return sigmoid(z);
  };

  const gradient = new Float64Array(weights.length);
  const m1 = new Float64Array(weights.length);
  const m2 = new Float64Array(weights.length);
  const order = X.map((_, i) => i);
  const batch = 64;
  let step = 0;
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let start = 0; start < order.length; start += batch) {
      const end = Math.min(start + batch, order.length);
      gradient.fill(0);
      for (let b = start; b < end; b++) {
        const x = X[order[b]];
        const error = forward(x) - (shots[order[b]].made ? 1 : 0);
        for (let k = 0; k < inputs; k++) {
          gradient[outAt + k] += error * (H ? activation[k] : x[k]);
        }
        gradient[biasAt] += error;
        for (let h = 0; h < H; h++) {
          const back = error * weights[outAt + h] * (1 - activation[h] ** 2);
          gradient[H * D + h] += back;
          for (let j = 0; j < D; j++) {
            gradient[h * D + j] += back * x[j];
          }
        }
      }
      step++;
      for (let i = 0; i < weights.length; i++) {
        const g = gradient[i] / (end - start) + (i === biasAt ? 0 : l2 * weights[i]);
        m1[i] = 0.9 * m1[i] + 0.1 * g;
        m2[i] = 0.999 * m2[i] + 0.001 * g * g;
        weights[i] -= (learningRate * (m1[i] / (1 - 0.9 ** step))) / (Math.sqrt(m2[i] / (1 - 0.999 ** step)) + 1e-8);
      }
    }
  }
  return { predict: (shot) => forward(normalize(features(shot))) };
}

export function zoneBaseline(shots: ModelShot[], prior = 20): ShotModel {
  const key = (shot: ModelShot) => `${shot.value}${shot.zone}`;
  const overall = shots.filter((s) => s.made).length / shots.length;
  const zones = new Map<string, { made: number; total: number }>();
  for (const shot of shots) {
    const zone = zones.get(key(shot)) ?? { made: 0, total: 0 };
    zone.total++;
    zone.made += shot.made ? 1 : 0;
    zones.set(key(shot), zone);
  }
  return {
    predict: (shot) => {
      const zone = zones.get(key(shot)) ?? { made: 0, total: 0 };
      return (zone.made + prior * overall) / (zone.total + prior);
    },
  };
}
