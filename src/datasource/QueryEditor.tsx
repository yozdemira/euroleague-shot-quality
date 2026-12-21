import React, { useEffect, useMemo, useState } from 'react';
import { type QueryEditorProps } from '@grafana/data';
import { getTemplateSrv } from '@grafana/runtime';
import { Alert, Combobox, InlineField, InlineFieldRow, Input, MultiCombobox, RadioButtonGroup } from '@grafana/ui';
import { type GameList } from './api';
import { type EuroLeagueDataSource } from './datasource';
import { gameDetails, hasTeam, scoreLine } from './games';
import { DEFAULT_QUERY, type EuroLeagueQuery, type Format } from './types';

type Props = QueryEditorProps<EuroLeagueDataSource, EuroLeagueQuery>;

const FORMATS: Array<{ label: string; value: Format }> = [
  { label: 'Shots', value: 'shots' },
  { label: 'Score by minute', value: 'scoreByMinute' },
  { label: 'Score over time', value: 'score' },
];

const LABEL_WIDTH = 10;
const MAX_LATEST = 60;

export function QueryEditor({ datasource, query: saved, onChange, onRunQuery }: Props) {
  const query = { ...DEFAULT_QUERY, ...saved };
  const [{ games, error }, setList] = useState<GameList>({ games: [] });

  useEffect(() => {
    let active = true;
    datasource.api.games().then((list) => active && setList(list));
    return () => {
      active = false;
    };
  }, [datasource]);

  const teamOptions = useMemo(() => {
    const names = new Map([...games].reverse().flatMap(({ home, away }) => [home, away].map((t) => [t.code, t.name])));
    return [...names].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [games]);

  const gameOptions = useMemo(() => {
    const variables = getTemplateSrv()
      .getVariables()
      .map(({ name }) => ({ value: `$${name}`, label: `$${name}`, description: 'Dashboard variable' }));
    const choices = games
      .filter((game) => !query.team || hasTeam(game, query.team))
      .map((game) => ({ value: game.id, label: scoreLine(game), description: gameDetails(game) }));
    return [...variables, ...choices];
  }, [games, query.team]);

  const update = (changes: Partial<EuroLeagueQuery>) => {
    onChange({ ...query, ...changes });
    onRunQuery();
  };

  return (
    <>
      {error && <Alert severity="warning" title={`This season's games are missing. ${error.message}`} />}
      <InlineFieldRow>
        <InlineField label="Games" labelWidth={LABEL_WIDTH} grow>
          <MultiCombobox
            aria-label="Games"
            placeholder="Search by team or score, or leave empty for the latest games"
            options={gameOptions}
            value={query.games}
            onChange={(options) => update({ games: options.map(({ value }) => value) })}
          />
        </InlineField>
      </InlineFieldRow>
      <InlineFieldRow>
        <InlineField label="Team" labelWidth={LABEL_WIDTH}>
          <Combobox
            aria-label="Team"
            width={36}
            isClearable
            placeholder="All teams"
            options={teamOptions}
            value={query.team || null}
            onChange={(option) => update({ team: option?.value ?? '' })}
          />
        </InlineField>
        {query.games.length === 0 && (
          <InlineField label="Latest" labelWidth={LABEL_WIDTH} tooltip="How many recent games to load">
            <Input
              aria-label="Latest"
              type="number"
              min={1}
              max={MAX_LATEST}
              width={10}
              key={query.latest}
              defaultValue={query.latest}
              onBlur={({ currentTarget }) =>
                update({ latest: Math.min(MAX_LATEST, Math.max(1, Math.round(Number(currentTarget.value)) || 1)) })
              }
            />
          </InlineField>
        )}
      </InlineFieldRow>
      <InlineFieldRow>
        <InlineField label="Show" labelWidth={LABEL_WIDTH}>
          <RadioButtonGroup options={FORMATS} value={query.format} onChange={(format) => update({ format })} />
        </InlineField>
        {query.format === 'shots' && (
          <InlineField label="Player" labelWidth={LABEL_WIDTH}>
            <Input
              aria-label="Player"
              width={36}
              placeholder="Any player, for example Larkin"
              key={query.player}
              defaultValue={query.player}
              onBlur={({ currentTarget }) => update({ player: currentTarget.value })}
            />
          </InlineField>
        )}
      </InlineFieldRow>
    </>
  );
}
