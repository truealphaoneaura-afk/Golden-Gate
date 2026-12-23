import { useEffect } from 'react';
import { bootMacOS } from './macos/engine';

export default function App() {
  useEffect(() => {
    const teardown = bootMacOS();
    return () => {
      teardown();
    };
  }, []);

  return (
    <>
      <div id="wallpaper" className="wp-golden" />

      <header id="menubar">
        <div className="mb-group">
          <button className="mb-btn bold" id="mb-apple" type="button">
            
          </button>
          <button className="mb-btn bold" id="mb-app-name" type="button">
            Golden Gate
          </button>
          <button className="mb-btn" id="mb-browser" type="button">
            Browser
          </button>
          <button className="mb-btn" id="mb-youtube" type="button">
            YouTube
          </button>
          <button className="mb-btn" id="mb-ai" type="button">
            AI Chat
          </button>
          <button className="mb-btn" id="mb-edu" type="button">
            EDU
          </button>
          <button className="mb-btn" id="mb-catalog" type="button">
            Catalog
          </button>
          <button className="mb-btn" id="mb-astral" type="button" title="Control Astral 1.0 alpha (⌘J)">
            Astral
          </button>
        </div>
        <div className="mb-group">
          <button
            className="mb-btn"
            id="mb-input-mode"
            type="button"
            title="Touch & Apple Pencil Settings"
            style={{ display: 'none' }}
          />
          <button
            className="mb-btn bold"
            id="mb-save"
            type="button"
            title="Save / Resume Code"
            style={{
              background: 'rgba(10,132,255,0.22)',
              border: '0.5px solid rgba(10,132,255,0.45)',
            }}
          >
            💾 Save Code
          </button>
          <button className="mb-btn" id="mb-spotlight" type="button" title="Spotlight Search (⌘K)">
            🔍
          </button>
          <button className="mb-btn" id="mb-cc" type="button" title="Control Center">
            🎛️
          </button>
          <button className="mb-btn" id="mb-clock" type="button">
            --:--
          </button>
        </div>
      </header>

      <div id="apple-menu" className="dropdown-panel" style={{ left: '8px' }}>
        <button className="dd-item" id="am-about" type="button">
          About This Mac
        </button>
        <div className="dd-sep" />
        <button className="dd-item" id="am-settings" type="button">
          System Settings…
        </button>
        <button className="dd-item" id="am-ai-settings" type="button">
          AI &amp; Model Settings…
        </button>
        <button className="dd-item" id="am-save" type="button">
          💾 Save / Resume Code…
        </button>
        <div className="dd-sep" />
        <button className="dd-item" id="am-astral" type="button">
          Control Astral 1.0 alpha
        </button>
        <button className="dd-item" id="am-appstore" type="button">
          App Store…
        </button>
        <button className="dd-item" id="am-miniai" type="button">
          Mini AI Turbo 2.0
        </button>
        <button className="dd-item" id="am-edu" type="button">
          EDU Essay Studio
        </button>
        <button className="dd-item" id="am-youtube" type="button">
          YouTube &amp; 5B Shorts
        </button>
        <button className="dd-item" id="am-breakout" type="button">
          Play Breakout
        </button>
      </div>

      <div id="cc-panel" className="dropdown-panel">
        <div className="cc-grid">
          <button className="cc-toggle" id="cc-theme-btn" type="button">
            ◐ Theme
          </button>
          <button className="cc-toggle" id="cc-wid-btn" type="button">
            ⊞ Widgets
          </button>
          <button className="cc-toggle" id="cc-touch-btn" type="button">
            👆 Touch: Auto
          </button>
          <button className="cc-toggle" id="cc-pencil-btn" type="button">
            ✏️ Touch+Pen
          </button>
        </div>
        <div className="cc-card">
          <div style={{ fontSize: '11px', fontWeight: 700, opacity: 0.78 }}>Glass Blur</div>
          <input type="range" className="glass-slider" id="cc-blur" min={6} max={46} defaultValue={24} />
          <div style={{ fontSize: '11px', fontWeight: 700, opacity: 0.78 }}>Dock Size</div>
          <input type="range" className="glass-slider" id="cc-dock" min={38} max={68} defaultValue={50} />
        </div>
        <button className="btn btn-accent" id="cc-ai-btn" type="button" style={{ width: '100%' }}>
          ⚙️ AI &amp; Model Settings
        </button>
        <button className="btn" id="cc-save-btn" type="button" style={{ width: '100%' }}>
          💾 Save / Resume Code
        </button>
      </div>

      <main id="desktop">
        <div id="widgets">
          <div className="widget-card" id="w-clock-card">
            <div className="w-clock-time" id="w-time">
              --:--
            </div>
            <div className="w-clock-date" id="w-date">
              Loading…
            </div>
          </div>
          <div className="widget-card" id="w-wx-card">
            <div className="w-wx-row">
              <div>
                <div style={{ fontSize: '11.5px', fontWeight: 700, opacity: 0.78 }}>Sunset Hills, MO</div>
                <div className="w-wx-temp" id="w-wx-temp">
                  --°
                </div>
                <div style={{ fontSize: '11px', opacity: 0.76 }} id="w-wx-desc">
                  Live forecast
                </div>
              </div>
              <div style={{ fontSize: '34px' }} id="w-wx-ic">
                ⛅
              </div>
            </div>
          </div>
        </div>
        <div id="desktop-icons" />
        <div id="windows-layer" />
      </main>

      <div id="miniai-pill">
        ✨ Mini AI <span id="mai-pill-ms" style={{ opacity: 0.75 }}>0ms</span>
      </div>

      <div id="dock-wrap">
        <nav id="dock" />
      </div>

      <div id="spotlight-bg">
        <div id="spotlight-box">
          <input id="spotlight-in" placeholder="Search apps, ask AI, run math, or type a URL…" autoComplete="off" />
          <div id="spotlight-results" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }} />
        </div>
      </div>

      <div id="toast-layer" />
    </>
  );
}
