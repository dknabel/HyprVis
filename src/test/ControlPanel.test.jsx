import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, test, expect, vi } from 'vitest';
import ControlPanel from '../ControlPanel.jsx';

function setup(overrides = {}) {
  const props = {
    presets: [{ name: 'Torus' }, { name: 'Enneper' }, { name: 'Spring' }],
    activeIndex: 0, rotationSpeed: 0.5, viewMode: 'wire', finish: 'Chrome',
    color: '#6366f1', bgColor: '#050505', opacity: 1, animIntensity: 1, playing: true,
    onPresetChange: vi.fn(), update: vi.fn(), onReset: vi.fn(), onPlay: vi.fn(),
    onFocus: vi.fn(), onDownload: vi.fn(), ...overrides,
  };
  render(<ControlPanel {...props} />);
  return props;
}

const click = name => fireEvent.click(screen.getByRole('button', { name }));
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Surface navigation', () => {
  test('the heading and selected thumbnail follow the current preset', () => {
    setup({ activeIndex: 1 });
    expect(screen.getByRole('heading', { name: 'Enneper' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enneper' })).toHaveAttribute('aria-pressed', 'true');
  });

  test.each([[0, 'Previous preset', 2], [2, 'Next preset', 0], [0, 'Enneper', 1]])(
    'from %i clicking %s selects %i', (activeIndex, name, expected) => {
      const { onPresetChange } = setup({ activeIndex });
      click(name);
      expect(onPresetChange).toHaveBeenCalledWith(expected);
    }
  );

  test('shuffle selects a different surface', () => {
    const { onPresetChange } = setup();
    click('Shuffle surfaces');
    expect([1, 2]).toContain(onPresetChange.mock.calls[0][0]);
  });

  test('library search filters results without changing preset indices', () => {
    const { onPresetChange } = setup();
    click('Browse all surfaces');
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByRole('searchbox'), { target: { value: 'spr' } });
    expect(dialog.queryByText('Torus')).toBeNull();
    fireEvent.click(dialog.getByText('Spring'));
    expect(onPresetChange).toHaveBeenCalledWith(2);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('arrow keys navigate and space toggles playback outside form controls', () => {
    const { onPresetChange, onPlay } = setup();
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(onPresetChange).toHaveBeenCalledWith(2);
    fireEvent.keyDown(screen.getByLabelText('Rotation speed'), { key: 'ArrowRight' });
    expect(onPresetChange).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.body, { code: 'Space' });
    expect(onPlay).toHaveBeenCalledOnce();
  });
});

describe('Surface controls', () => {
  test('selects a view and material', () => {
    const { update } = setup();
    expect(screen.getByRole('button', { name: 'Wire' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Overlay' })).toHaveAttribute('aria-pressed', 'false');
    click('Solid');
    expect(update).toHaveBeenCalledWith({ viewMode: 'solid' });
    change('Material', 'Clay');
    expect(update).toHaveBeenCalledWith({ finish: 'Clay' });
  });

  test.each([
    ['Custom surface color', 'color', '#123456'], ['Background color', 'bgColor', '#ffffff'],
    ['Opacity', 'opacity', 0.75], ['Rotation speed', 'rotationSpeed', 1.25],
    ['Animation intensity', 'animIntensity', 2.1],
  ])('%s reflects the current value and emits the correct change', (label, key, value) => {
    const props = setup();
    expect(screen.getByLabelText(label)).toHaveValue(String(props[key]));
    change(label, value);
    expect(props.update).toHaveBeenCalledWith({ [key]: value });
  });

  test('the mobile drawer exposes the same settings and closes on Escape or toggle', () => {
    const { update } = setup();
    expect(screen.queryByLabelText('Settings drawer')).toBeNull();
    click('Open settings');
    const panel = within(screen.getByLabelText('Settings drawer'));
    expect(panel.getAllByRole('slider')).toHaveLength(3);
    fireEvent.click(panel.getByText('Overlay'));
    expect(update).toHaveBeenCalledWith({ viewMode: 'overlay' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByLabelText('Settings drawer')).toBeNull();
    click('Open settings');
    click('Close settings');
    expect(screen.queryByLabelText('Settings drawer')).toBeNull();
  });

  test.each([
    ['Pause motion', 'onPlay'], ['Reset controls and camera', 'onReset'],
    ['Focus mode', 'onFocus'], ['Export PNG', 'onDownload'],
  ])('%s triggers its action', (name, action) => {
    const props = setup();
    click(name);
    expect(props[action]).toHaveBeenCalledOnce();
  });
});
