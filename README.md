# EuroLeague Shot Quality

A Grafana plugin that draws every shot of a EuroLeague or EuroCup game on a court and estimates how likely each shot was to go in.

Developed by Ali Ege Yözdemir for MIS 233.01 Advanced Web Development, Boğaziçi University. Individual project.

![The dashboard with Fenerbahçe against Efes, 29 January 2026](docs/03-dashboard.png)

## Run it

You need Node.js 24, Docker and an internet connection.

```bash
npm install
npm run build
docker compose up --build
```

Open http://localhost:3000/d/shot-quality and pick a game in the **Game** box. You can search by team, score or date. The box lists games from 2022-23 onwards, including the current season.

## Parts

| Part                   | What it does                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| EuroLeague data source | Loads games and shots from EuroLeague's public web addresses through Grafana's proxy          |
| Shot Map panel         | Draws the shots on a FIBA half court, with a heat map and filters for team, player and period |
| Shot Quality panel     | Trains a small neural network in the browser and rates the shots of the chosen game           |

The dashboard is in `provisioning/dashboards/shot-quality.json`.

## How the model works

The Shot Quality panel learns from the 40 latest games (query B) and rates the chosen game (query A). If the chosen game is among the 40, it is removed before training.

The network has 8 hidden neurons and is written in TypeScript without a machine learning library (`src/core/model.ts`). It uses distance, angle, shot type, game clock and score.

Click a shot to see its chance of going in, and how much the clock and the score moved that chance. Click an empty spot to see what a shot from there would be worth. The table compares each player's points with the points the model expected from the same shots.

The panel holds back a quarter of the past games and tests the network on them. It compares the result with a simple rule: the shooting percentage of each zone. With 40 games the network sometimes loses to that rule, and the panel says so.

With more games the network wins. The test below used 582 EuroLeague games, all of 2025-26 and 2026-27 until 20 December 2026, with 70,899 shots. It is a 5-fold test, and no game is in both the training and the test data.

| Method              | Log loss (lower is better) |
| ------------------- | -------------------------- |
| Overall percentage  | 0.692                      |
| Zone percentage     | 0.646                      |
| Logistic regression | 0.639                      |
| Neural network      | 0.637                      |

The 95% interval for the difference between the network and zone percentages is -0.010 to -0.007. Most of the gain comes from using distance and angle directly. The network improves on logistic regression only a little.

Defender distance is not in the data, so an open shot and a contested shot from the same spot get the same chance.

## Checking the data

A game is shown only if its points add up to the official score. A shot is left out when its location is missing, it contradicts the three-point line by more than 25 cm, it is a duplicate, or its score does not fit the game clock. In the 582 games this removed 4,552 of 75,451 shots (6%). The removed shots went in 42.0% of the time and the rest 47.6%, so the cleaning raises the average a little.

The model does not use the fast break, second chance and points off turnover fields. They are filled only for made shots, so they would give the answer away.

The game list starts in 2022-23 to keep it short. Seasons 2009 to 2014 could not be used in any case: in a sample of games from those seasons many missed shots are absent, for example 65 recorded shots in a game with 120.

## Bonuses claimed

| Category         | Where to look                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Datasource add   | `src/datasource`: a new data source for a REST API                                                                                                   |
| Datasource ops   | Game, team, player and format options; table and time series output; dashboard variable; browser cache; messages for rate limits and unreachable API |
| Panel ops        | `src/panels/shot-map`: heat map, filters, hover, click, keyboard use, options, responsive layout                                                     |
| Additional panel | `src/panels/shot-quality`                                                                                                                            |
| AI               | `src/core/model.ts` and `src/panels/shot-quality/learn.ts`: trained in the browser with data from Grafana                                            |
| Good code        | TypeScript, ESLint and Prettier; the model and the data checks are separate from the panels                                                          |
| Test             | 46 unit tests                                                                                                                                        |
| Documentation    | This file                                                                                                                                            |
| GitHub           | https://github.com/yozdemira/euroleague-shot-quality                                                                                                 |

## Check it

```bash
npm run typecheck
npm run lint
npm run test:ci
```
