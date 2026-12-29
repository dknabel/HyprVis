import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from '../App.jsx';

vi.mock('../Scene.jsx', () => ({ default: () => null }));

beforeEach(() => {
  const store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function switchTo(mode) {
  fireEvent.click(screen.getByRole('button', { name: `Switch to ${mode} mode` }));
}

test('starts light and restores the selected theme after remounting', () => {
  const { unmount } = render(<App />);
  expect(screen.getByRole('main')).toHaveAttribute('data-theme', 'light');
  switchTo('dark');
  expect(screen.getByLabelText('Background color')).toHaveValue('#101116');
  unmount();
  render(<App />);
  expect(screen.getByRole('main')).toHaveAttribute('data-theme', 'dark');
  switchTo('light');
  expect(screen.getByLabelText('Background color')).toHaveValue('#f5f6f8');
});

test('a custom background keeps its contrast until reset, without resetting the theme', () => {
  render(<App />);
  const background = screen.getByLabelText('Background color');
  fireEvent.change(background, { target: { value: '#f8ebb6' } });
  switchTo('dark');
  expect(background).toHaveValue('#f8ebb6');
  expect(screen.getByRole('main')).toHaveAttribute('data-canvas', 'light');
  fireEvent.click(screen.getByRole('button', { name: 'Reset controls and camera' }));
  expect(background).toHaveValue('#101116');
  expect(screen.getByRole('main')).toHaveAttribute('data-theme', 'dark');
});

test('the theme toggle works with browser storage disabled', () => {
  vi.stubGlobal('localStorage', undefined);
  render(<App />);
  switchTo('dark');
  expect(screen.getByRole('main')).toHaveAttribute('data-theme', 'dark');
});
