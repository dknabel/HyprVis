import { useEffect, useRef, useState } from 'react';
import {
  Activity, ArrowLeft, ArrowRight, Box, Check, ChevronDown, Download,
  Grid2X2, Layers, Maximize, Minimize, Moon, Mouse, Pause, Play, RotateCcw,
  Search, Shuffle, SlidersHorizontal, Sun, X,
} from 'lucide-react';
import { finishes } from './material.js';

const swatches = ['#485bff', '#9955fa', '#f263ab', '#ff7043', '#14b8a6', '#272934'];
const modes = [['solid', 'Solid'], ['wire', 'Wire'], ['overlay', 'Overlay']];

function IconButton({ label, children, className = '', ...props }) {
  return <button className={`icon ${className}`} aria-label={label} title={label} {...props}>{children}</button>;
}

function Slider({ label, value, max, step, onChange }) {
  return (
    <label className="slider">
      <span>{label}</span>
      <span className="value">{max === 1 ? `${Math.round(value * 100)}%` : `${value.toFixed(value * 10 % 1 ? 2 : 1)}×`}</span>
      <input type="range" aria-label={label} min={0} max={max} step={step}
        value={value} style={{ '--filled': `${value / max * 100}%` }}
        onChange={e => onChange(e.target.valueAsNumber)} />
    </label>
  );
}

function Settings({ viewMode, color, finish, bgColor, rotationSpeed, animIntensity, opacity, update, onReset, playing, onPlay }) {
  return (
    <>
      <div className="section-head">
        <SlidersHorizontal /><h2>Controls</h2>
        <IconButton label="Reset controls and camera" onClick={onReset}><RotateCcw /></IconButton>
      </div>
      <div className="group">
        <div>
          <p className="field-title">View mode</p>
          <div className="modes" role="group" aria-label="View mode">
            {modes.map(([mode, label]) => (
              <button key={mode} aria-pressed={viewMode === mode} onClick={() => update({ viewMode: mode })}>
                {mode === 'solid' ? <Box /> : mode === 'overlay' ? <Layers /> : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round">
                    <path d="M12 2 21 7V17L12 22 3 17V7ZM3 7 12 12 21 7M12 12V22M7.5 4.5 16.5 9.5V19.5M16.5 4.5 7.5 9.5V19.5M3 12 12 17 21 12"/>
                  </svg>
                )}
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="row">Material
          <span className="select">
            <span className={`sample ${finish}`} />
            <select aria-label="Material" value={finish} onChange={e => update({ finish: e.target.value })}>
              {finishes.map(name => <option key={name}>{name}</option>)}
            </select>
            <ChevronDown />
          </span>
        </label>
        <div>
          <p className="field-title">Surface color</p>
          <div className="swatches">
            {swatches.map(hex => (
              <button key={hex} aria-label={`Set surface color to ${hex}`} aria-pressed={color === hex}
                style={{ '--swatch': hex }} onClick={() => update({ color: hex })}>
                {color === hex && <Check />}
              </button>
            ))}
            <label className="wheel" style={{ '--swatch': color }}>
              <input type="color" aria-label="Custom surface color" value={color} onChange={e => update({ color: e.target.value })} />
            </label>
          </div>
        </div>
        <Slider label="Opacity" max={1} step={0.01} value={opacity} onChange={opacity => update({ opacity })} />
        <label className="row">Background
          <span className="background-value">
            <span style={{ background: bgColor }} />{bgColor.toUpperCase()}
            <input type="color" aria-label="Background color" value={bgColor} onChange={e => update({ bgColor: e.target.value })} />
          </span>
        </label>
      </div>
      <div className="section-head">
        <Activity /><h2>Motion</h2>
        <IconButton label={playing ? 'Pause motion' : 'Play motion'} className="play" onClick={onPlay}>
          {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </IconButton>
      </div>
      <div className="group motion">
        <Slider label="Rotation speed" max={2} step={0.05} value={rotationSpeed} onChange={rotationSpeed => update({ rotationSpeed })} />
        <Slider label="Animation intensity" max={3} step={0.1} value={animIntensity} onChange={animIntensity => update({ animIntensity })} />
      </div>
    </>
  );
}

function Library({ presets, activeIndex, onPresetChange, onClose }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState('');
  useEffect(() => { dialog.current.showModal(); }, []);
  return (
    <dialog ref={dialog} aria-labelledby="library-title" onClose={onClose}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="library">
        <div className="section-head">
          <Grid2X2 /><h2 id="library-title">All surfaces</h2>
          <IconButton label="Close library" onClick={onClose}><X /></IconButton>
        </div>
        <label className="search">
          <Search />
          <input type="search" placeholder="Search surfaces" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <div className="library-grid">
          {presets.map(({ name }, i) => name.toLowerCase().includes(query.toLowerCase().trim()) && (
            <button key={name} aria-pressed={i === activeIndex} onClick={() => { onPresetChange(i); onClose(); }}>
              <img src={`/shapes/${i}.webp`} alt="" />{name}
            </button>
          ))}
          <p>No surfaces found</p>
        </div>
      </div>
    </dialog>
  );
}

export default function ControlPanel({ presets, activeIndex, onPresetChange, focus, onFocus, onDownload, theme, onToggleTheme, ...settings }) {
  const [drawer, setDrawer] = useState(false);
  const [library, setLibrary] = useState(false);
  const strip = useRef(null);
  const count = presets.length;
  const go = offset => onPresetChange((activeIndex + offset + count) % count);

  useEffect(() => {
    const list = strip.current;
    const button = list.children[activeIndex];
    if (button.offsetLeft < list.scrollLeft || button.offsetLeft + button.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = button.offsetLeft - (list.clientWidth - button.offsetWidth) / 2;
    }
  }, [activeIndex, focus]);

  useEffect(() => {
    function keydown(e) {
      if (library || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (drawer) setDrawer(false);
        else if (focus) onFocus();
      }
      if (e.target.matches('input,select')) return;
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
      if (e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); settings.onPlay(); }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  return (
    <>
      <header>
        <div className="brand"><img src="/favicon.svg" alt="" />Hyprvis</div>
        <span className="descriptor">Surface Explorer</span>
        <div className="actions">
          <IconButton label="Shuffle surfaces" className="action" onClick={() => go(1 + Math.floor(Math.random() * (count - 1)))}>
            <Shuffle /><span>Shuffle</span>
          </IconButton>
          <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="action theme" onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun /> : <Moon />}
          </IconButton>
          <IconButton label={focus ? 'Exit focus mode' : 'Focus mode'} className="action focus" onClick={onFocus}>
            {focus ? <Minimize /> : <Maximize />}
          </IconButton>
          <IconButton label="Export PNG" className="action export" onClick={onDownload}>
            <Download /><span>Export PNG</span>
          </IconButton>
        </div>
      </header>
      <div className="identity">
        <p>Surface <b>{String(activeIndex + 1).padStart(2, '0')}</b><span>/</span>{count}</p>
        <h1 aria-live="polite">{presets[activeIndex].name}</h1>
        <div className="arrows">
          <IconButton label="Previous preset" onClick={() => go(-1)}><ArrowLeft /></IconButton>
          <IconButton label="Next preset" onClick={() => go(1)}><ArrowRight /></IconButton>
        </div>
      </div>
      <div className="dock">
        <div className="strip" ref={strip}>
          {presets.map(({ name }, i) => (
            <button key={name} aria-label={name} title={name} aria-pressed={i === activeIndex} onClick={() => onPresetChange(i)}>
              <img draggable="false" src={`/shapes/${i}.webp`} alt="" />
            </button>
          ))}
        </div>
        <IconButton label="Browse all surfaces" className="browse" onClick={() => setLibrary(true)}><Grid2X2 /></IconButton>
      </div>
      <div className="hint"><Mouse />Drag to orbit<span />Scroll to zoom</div>
      {drawer && <div className="backdrop mobile" onClick={() => setDrawer(false)} />}
      <aside className={drawer ? 'panel open' : 'panel'} aria-label={drawer ? 'Settings drawer' : 'Controls'}>
        <Settings {...settings} />
      </aside>
      <IconButton className="mobile settings-toggle" label={drawer ? 'Close settings' : 'Open settings'} onClick={() => setDrawer(d => !d)}>
        {drawer ? <X /> : <SlidersHorizontal />}
      </IconButton>
      {library && <Library presets={presets} activeIndex={activeIndex} onPresetChange={onPresetChange} onClose={() => setLibrary(false)} />}
    </>
  );
}
