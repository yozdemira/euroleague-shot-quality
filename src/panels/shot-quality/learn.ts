import { random, train, zoneBaseline, type ModelShot, type ShotModel } from '../../core/model';
import { centimetresPastLine } from '../../core/quality';
import { type MapShot } from '../shot-map/types';

export const FEWEST_GAMES = 10;

const TEST_SHARE = 0.25;
const NEUTRAL = { secondsLeft: 300, scoreDiff: 0 };
const TRAINING = { hidden: 8, epochs: 20, learningRate: 0.003, l2: 0.001, seed: 1 };

export interface Report {
  trainGames: number;
  testGames: number;
  trainShots: number;
  modelError: number;
  zoneError: number;
}

export interface Learned {
  model: ShotModel;
  report: Report;
}

export interface Reason {
  label: string;
  points: number;
}

export interface PlayerLine {
  player: string;
  team: string;
  attempts: number;
  points: number;
  expected: number;
}

export function toModelShot(shot: MapShot): ModelShot {
  return {
    x: shot.x,
    y: shot.y,
    zone: shot.zone,
    value: shot.value === 3 ? 3 : 2,
    made: shot.made,
    secondsLeft: shot.secondsLeft ?? NEUTRAL.secondsLeft,
    scoreDiff: shot.scoreDiff ?? NEUTRAL.scoreDiff,
  };
}

export function learn(history: MapShot[], watched: Set<string>): Learned | undefined {
  const games = [...new Set(history.map(({ gameId }) => gameId))].filter((id) => !watched.has(id)).sort();
  if (games.length < FEWEST_GAMES) {
    return undefined;
  }
  const next = random(TRAINING.seed);
  const shuffled = games.map((id) => ({ id, order: next() })).sort((a, b) => a.order - b.order);
  const held = new Set(shuffled.slice(0, Math.round(games.length * TEST_SHARE)).map(({ id }) => id));
  const used = history.filter(({ gameId }) => !watched.has(gameId));
  const trainShots = used.filter(({ gameId }) => !held.has(gameId)).map(toModelShot);
  const testShots = used.filter(({ gameId }) => held.has(gameId)).map(toModelShot);
  const model = train(trainShots, TRAINING);

  return {
    model,
    report: {
      trainGames: games.length - held.size,
      testGames: held.size,
      trainShots: trainShots.length,
      modelError: logLoss(model, testShots),
      zoneError: logLoss(zoneBaseline(trainShots), testShots),
    },
  };
}

export function logLoss(model: ShotModel, shots: ModelShot[]): number {
  const total = shots.reduce((sum, shot) => {
    const chance = Math.min(0.999, Math.max(0.001, model.predict(shot)));
    return sum - Math.log(shot.made ? chance : 1 - chance);
  }, 0);
  return total / shots.length;
}

export function shotFrom(x: number, y: number): ModelShot {
  return { x, y, zone: '', value: centimetresPastLine(x, y) > 0 ? 3 : 2, made: false, ...NEUTRAL };
}

export function explain(model: ShotModel, shot: ModelShot): Reason[] {
  const place = model.predict({ ...shot, ...NEUTRAL });
  const withClock = model.predict({ ...shot, scoreDiff: NEUTRAL.scoreDiff });
  const all = model.predict(shot);
  return [
    { label: 'Game clock', points: 100 * (withClock - place) },
    { label: 'Score', points: 100 * (all - withClock) },
  ];
}

export function playerLines(shots: MapShot[], model: ShotModel): PlayerLine[] {
  const lines = new Map<string, PlayerLine>();
  for (const shot of shots) {
    const key = `${shot.team}|${shot.player}`;
    const line = lines.get(key) ?? { player: shot.player, team: shot.team, attempts: 0, points: 0, expected: 0 };
    line.attempts++;
    line.points += shot.made ? shot.value : 0;
    line.expected += model.predict(toModelShot(shot)) * shot.value;
    lines.set(key, line);
  }
  return [...lines.values()].sort((a, b) => b.points - b.expected - (a.points - a.expected));
}
