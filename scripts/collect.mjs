import { mkdir, readFile, writeFile } from 'node:fs/promises';

const SCHEDULE = 'https://api-live.euroleague.net/v2/competitions';
const LIVE = 'https://live.euroleague.net/api';
const INDEX_FILE = 'src/datasource/gameIndex.json';
const RAW_FOLDER = 'work/raw';
const FIRST_SEASON = 2022;
const PAUSE_MS = 600;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) }).catch(() => undefined);
    if (response?.ok) {
      const text = await response.text();
      if (!text.startsWith('<')) {
        return JSON.parse(text);
      }
    }
    const seconds = Number(response?.headers.get('retry-after')) || 10;
    console.log(`Waiting ${seconds} s after status ${response?.status ?? 'none'}`);
    await pause(seconds * 1000);
  }
  throw new Error(`No answer from ${url}`);
}

async function playedGames(competition, year) {
  const { data } = await getJson(`${SCHEDULE}/${competition}/seasons/${competition}${year}/games`);
  return data.filter((game) => game.played);
}

async function collectIndex(lastSeason) {
  const teams = [];
  const teamNumber = ({ code, name }) => {
    const known = teams.findIndex((team) => team[0] === code && team[1] === name);
    return known >= 0 ? known : teams.push([code, name]) - 1;
  };
  const games = [];
  for (let year = FIRST_SEASON; year <= lastSeason; year++) {
    for (const competition of ['E', 'U']) {
      for (const { identifier, utcDate, local, road } of await playedGames(competition, year)) {
        games.push([identifier, utcDate, teamNumber(local.club), local.score, teamNumber(road.club), road.score]);
      }
      console.log(competition, year, games.length);
    }
  }
  await writeFile(INDEX_FILE, JSON.stringify({ teams, games }));
}

async function collectShots(seasons) {
  await mkdir(RAW_FOLDER, { recursive: true });
  for (const season of seasons) {
    const games = await playedGames(season[0], season.slice(1));
    let added = 0;
    for (const { identifier, gameCode, local, road } of games) {
      const file = `${RAW_FOLDER}/${identifier}.json`;
      if (await readFile(file).catch(() => undefined)) {
        continue;
      }
      const query = `gamecode=${gameCode}&seasoncode=${season}`;
      const points = await getJson(`${LIVE}/Points?${query}`);
      await pause(PAUSE_MS);
      const box = await getJson(`${LIVE}/Boxscore?${query}`);
      await pause(PAUSE_MS);
      const attempts = (box?.Stats ?? []).reduce(
        (total, { totr }) => total + totr.FieldGoalsAttempted2 + totr.FieldGoalsAttempted3,
        0
      );
      const official = { [local.club.code]: local.score, [road.club.code]: road.score, attempts };
      await writeFile(file, JSON.stringify({ official, rows: points?.Rows ?? [] }));
      added++;
      if (added % 50 === 0) {
        console.log(season, added, 'of', games.length);
      }
    }
    console.log(season, 'finished with', games.length, 'games');
  }
}

const [task, ...values] = process.argv.slice(2);
if (task === 'index') {
  await collectIndex(Number(values[0]));
} else if (task === 'shots') {
  await collectShots(values);
} else {
  console.log('Use: node scripts/collect.mjs index 2025, or node scripts/collect.mjs shots E2025 E2026');
}
