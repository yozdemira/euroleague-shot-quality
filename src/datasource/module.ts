import { DataSourcePlugin } from '@grafana/data';
import { ConfigEditor } from './ConfigEditor';
import { EuroLeagueDataSource } from './datasource';
import { QueryEditor } from './QueryEditor';
import { type EuroLeagueQuery } from './types';

export const plugin = new DataSourcePlugin<EuroLeagueDataSource, EuroLeagueQuery>(EuroLeagueDataSource)
  .setConfigEditor(ConfigEditor)
  .setQueryEditor(QueryEditor);
