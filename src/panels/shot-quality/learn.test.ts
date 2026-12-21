import { type MapShot } from '../shot-map/types';
import { explain, learn, playerLines, shotFrom } from './learn';

function game(id: number): MapShot[] {
  return Array.from({ length: 60 }, (_, index) => {
    const close = index % 2 === 0;
    return {
      x: 0,
      y: close ? 60 : 720,
      zone: close ? 'C' : 'G',
      value: close ? 2 : 3,
      made: close ? index % 10 !== 0 : index % 5 === 0,
      team: 'Efes',
      player: 'LARKIN, SHANE',
      game: '',
      gameId: `E2025_${id}`,
      secondsLeft: 10 * index,
      scoreDiff: (index % 7) - 3,
    };
  });
}

const history = Array.from({ length: 12 }, (_, id) => game(id)).flat();

describe('learn', () => {
  it('keeps the rated game and the test games out of training', () => {
    const learned = learn(history, new Set(['E2025_0']))!;
    expect(learned.report).toMatchObject({ trainGames: 8, testGames: 3, trainShots: 480 });
  });

  it('learns that close shots go in more often', () => {
    const { model } = learn(history, new Set())!;
    expect(model.predict(shotFrom(0, 60))).toBeGreaterThan(0.6);
    expect(model.predict(shotFrom(0, 720))).toBeLessThan(0.4);
  });

  it('asks for more games instead of training on too few', () => {
    expect(learn(game(1), new Set())).toBeUndefined();
  });

  it('knows which spots are worth three', () => {
    expect(shotFrom(0, 700).value).toBe(3);
    expect(shotFrom(670, 0).value).toBe(3);
    expect(shotFrom(0, 600).value).toBe(2);
  });
});

describe('with a fixed model', () => {
  const model = {
    predict: ({ secondsLeft, scoreDiff }: { secondsLeft: number; scoreDiff: number }) =>
      0.5 - (secondsLeft < 5 ? 0.1 : 0) + scoreDiff / 100,
  };

  it('splits a chance into clock and score', () => {
    const [clock, score] = explain(model, { ...shotFrom(0, 100), secondsLeft: 2, scoreDiff: 3 });
    expect(clock.points).toBeCloseTo(-10);
    expect(score.points).toBeCloseTo(3);
  });

  it('compares points with expected points', () => {
    const shots = game(1)
      .slice(0, 2)
      .map((shot) => ({ ...shot, made: true, secondsLeft: 100, scoreDiff: 0 }));
    expect(playerLines(shots, model)[0]).toMatchObject({ attempts: 2, points: 5, expected: 2.5 });
  });
});
