import { type Game } from './types';

export interface GameIndex {
  teams: string[][];
  games: Array<Array<string | number>>;
}

const COMPETITIONS: Record<string, string> = { E: 'EuroLeague', U: 'EuroCup' };
const DAY = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function readIndex({ teams, games }: GameIndex): Game[] {
  const side = (team: string | number, score: string | number) => {
    const [code, name] = teams[Number(team)];
    return { code, name, score: Number(score) };
  };
  return games.map(([id, date, home, homeScore, away, awayScore]) => ({
    id: String(id),
    date: String(date),
    home: side(home, homeScore),
    away: side(away, awayScore),
  }));
}

export function seasonsAfter(games: Game[], now: Date): string[] {
  const lastListed = Math.max(...games.map(({ id }) => Number(id.slice(1, 5))));
  const current = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const years = Array.from({ length: Math.max(0, current - lastListed) }, (_, index) => lastListed + 1 + index);
  return years.flatMap((year) => Object.keys(COMPETITIONS).map((competition) => `${competition}${year}`));
}

export function scoreLine({ home, away }: Game): string {
  return `${home.name} ${home.score}-${away.score} ${away.name}`;
}

export function gameDetails({ id, date }: Game): string {
  return `${DAY.format(new Date(date))}, ${COMPETITIONS[id[0]]}`;
}

export function hasTeam({ home, away }: Game, code: string): boolean {
  return home.code === code || away.code === code;
}

export function matchesSearch(game: Game, search: string): boolean {
  const text = `${scoreLine(game)} ${gameDetails(game)}`.toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
