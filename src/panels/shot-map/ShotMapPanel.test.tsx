import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { type PanelProps, toDataFrame } from '@grafana/data';
import { ShotMapPanel } from './ShotMapPanel';
import { type ShotMapOptions } from './types';

const options: ShotMapOptions = { view: 'shots', floor: 'maple', markerSize: 14, showFilters: false };

const made = { x: 0, y: 100, value: 2, made: true, team: 'IST', player: 'LARKIN, SHANE' };
const shots = [
  { ...made, minute: 3, secondsLeft: 425, scoreDiff: -2 },
  {
    x: 0,
    y: 700,
    value: 3,
    made: false,
    team: 'TEL',
    player: 'HOARD, JAYLEN',
    minute: 4,
    secondsLeft: 360,
    scoreDiff: 0,
  },
];

function renderPanel(rows: object[]) {
  const props = { data: { series: [toDataFrame(rows)] }, width: 800, height: 500, options };
  render(<ShotMapPanel {...(props as unknown as PanelProps<ShotMapOptions>)} />);
}

describe('ShotMapPanel', () => {
  it('shows the author', () => {
    renderPanel(shots);
    expect(screen.getByText('Developed by Ali Ege Yözdemir')).toBeInTheDocument();
  });

  it('sums up the shooting', () => {
    renderPanel(shots);
    expect(screen.getByRole('row', { name: 'Total 1/2 50%' })).toBeInTheDocument();
  });

  it('describes a shot reached with the keyboard', () => {
    renderPanel(shots);
    fireEvent.keyDown(screen.getByRole('application'), { key: 'ArrowRight' });
    expect(screen.getByText('Made two from 1.0 m')).toBeInTheDocument();
    expect(screen.getByText('Shane Larkin, IST')).toBeInTheDocument();
    expect(screen.getByText('Quarter 1, 7:05 left, down by 2')).toBeInTheDocument();
  });

  it('says which columns are missing', () => {
    renderPanel([{ x: 1, y: 2 }]);
    expect(screen.getByText(/needs the columns value, made/)).toBeInTheDocument();
  });
});
