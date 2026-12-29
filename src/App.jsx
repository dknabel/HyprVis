import { useRef, useState } from 'react';
import Scene from './Scene.jsx';
import ControlPanel from './ControlPanel.jsx';
import { presets } from './presets.js';

const defaults = {
  rotationSpeed: 0.5, animIntensity: 1, opacity: 1, viewMode: 'solid',
  finish: 'Iridescent',
};

const backgrounds = { light: '#f5f6f8', dark: '#101116' };
const themeKey = 'hyprvis.theme';

function initialTheme() {
  try {
    return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export default function App() {
  const viewer = useRef(null);
  const [theme, setTheme] = useState(initialTheme);
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [settings, setSettings] = useState(defaults);
  const [playing, setPlaying] = useState(!reducedMotion);
  const [focus, setFocus] = useState(false);
  const preset = presets[activeIndex];
  const color = settings.color ?? preset.color;
  const bgColor = settings.bgColor ?? backgrounds[theme];
  const [r, g, b] = bgColor.slice(1).match(/../g).map(channel => parseInt(channel, 16));
  const darkCanvas = r * 0.299 + g * 0.587 + b * 0.114 < 135;
  const update = patch => setSettings(current => ({ ...current, ...patch }));

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    try {
      localStorage.setItem(themeKey, next);
    } catch {
      // The theme still works for this session when storage is blocked.
    }
  }

  function reset() {
    setSettings(defaults);
    setPlaying(!reducedMotion);
    viewer.current?.reset();
  }

  return (
    <main className={focus ? 'studio focused' : 'studio'}
      data-theme={theme} data-canvas={darkCanvas ? 'dark' : 'light'} style={{ backgroundColor: bgColor }}>
      <Scene viewerRef={viewer} preset={preset} {...settings} bgColor={bgColor} color={color} playing={playing} reducedMotion={reducedMotion} />
      <ControlPanel
        presets={presets} activeIndex={activeIndex} onPresetChange={setActiveIndex}
        {...settings} bgColor={bgColor} color={color} update={update} playing={playing} onPlay={() => setPlaying(p => !p)}
        theme={theme} onToggleTheme={toggleTheme}
        focus={focus} onFocus={() => setFocus(f => !f)}
        onReset={reset} onDownload={() => viewer.current?.download()}
      />
    </main>
  );
}
