'use client';

import { useState, type ReactNode } from 'react';
import { GameMenuOption } from '@/components/GameMenu';
import { GuideContent } from './HowToPlayModal';
import { AboutContent } from './SceneInfoModal';
import TacticalMapPanel from '@/app/one/TacticalMapPanel';
import VenusMenu from '@/app/one/VenusMenu';

const sections = ['MAP', 'PROFILE', 'GUIDE', 'ABOUT', 'SETTINGS'];
const settingCategories = ['Audio', 'Graphics', 'Accessibility'];

function MenuPanel({ id, children, className = '', hidden = false }: { id: string; children: ReactNode; className?: string; hidden?: boolean }) {
  return <section id={`unified-panel-${id}`} role="tabpanel" aria-labelledby={`unified-tab-${id}`}
    className={`unified-section ${className}`} hidden={hidden}>{children}</section>;
}

function slider(name: string, label: string, min = 0, max = 100) {
  return <label className="setting-row" key={name}>
    <span>{label}</span>
    <input type="range" name={name} min={min} max={max} defaultValue={100} />
    <output>100%</output>
  </label>;
}

function toggle(name: string, label: string) {
  return <label className="setting-row" key={name}>
    {label}<input type="checkbox" role="switch" name={name} />
  </label>;
}

export default function GameSettings({ titleOnly = false }: { titleOnly?: boolean }) {
  const [titleSection, setTitleSection] = useState<'GUIDE' | 'ABOUT'>('GUIDE');
  const initialSection = titleOnly ? titleSection : 'MAP';
  return <>
    {!titleOnly && <dialog id="simple-pause-menu" aria-labelledby="simple-pause-title">
      <div className="simple-pause-shell">
        <h2 id="simple-pause-title">PAUSED</h2>
        <div className="simple-pause-actions">
          <GameMenuOption id="resume-game" className="pause-menu-option" selected>Resume</GameMenuOption>
          <GameMenuOption id="restart-chapter" className="pause-menu-option">Restart Chapter</GameMenuOption>
          <GameMenuOption id="return-to-title" className="pause-menu-option">Back to Title</GameMenuOption>
          <GameMenuOption id="pause-about" className="pause-menu-option">About</GameMenuOption>
        </div>
      </div>
    </dialog>}
    <dialog id="scene-settings" className="unified-menu" aria-label="Game menu" data-section={initialSection}
    onCancel={titleOnly ? event => { event.preventDefault(); event.currentTarget.close(); } : undefined}>
    <div className="unified-menu-page">
      <header className="unified-menu-header">
        <span className="unified-menu-heading">THE HOME LEOPARDS</span>
        <nav className="unified-primary" role="tablist" aria-label="Game menu sections">
          {sections.filter(section => !titleOnly || section === 'GUIDE' || section === 'ABOUT').map(section => <button type="button" key={section} role="tab"
            id={`unified-tab-${section}`} data-unified-tab={section}
            aria-controls={`unified-panel-${section}`} aria-selected={section === initialSection}
            tabIndex={section === initialSection ? 0 : -1}
            onClick={titleOnly ? () => setTitleSection(section as 'GUIDE' | 'ABOUT') : undefined}
            onKeyDown={titleOnly ? event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === 'ArrowLeft' || event.key === 'Home' ? 'GUIDE' : 'ABOUT';
              setTitleSection(next);
              document.getElementById(`unified-tab-${next}`)?.focus();
            } : undefined}>{section}</button>)}
        </nav>
      </header>
      <div className="unified-menu-content">
        <MenuPanel id="MAP" className="unified-map-section" hidden={titleOnly}>
          <TacticalMapPanel />
        </MenuPanel>
        <MenuPanel id="PROFILE" hidden>
          <VenusMenu />
        </MenuPanel>
        <MenuPanel id="GUIDE" hidden={!titleOnly || titleSection !== 'GUIDE'}>
          <GuideContent embedded />
        </MenuPanel>
        <MenuPanel id="ABOUT" hidden={!titleOnly || titleSection !== 'ABOUT'}>
          <AboutContent embedded onReplay={titleOnly ? undefined : () => window.dispatchEvent(new Event('venus-replay-intro-request'))} />
        </MenuPanel>
        <MenuPanel id="SETTINGS" hidden>
          <div className="unified-settings-layout">
            <nav className="unified-secondary" role="tablist" aria-label="Settings categories" aria-orientation="vertical">
              {settingCategories.map((tab, i) => <button key={tab} type="button" role="tab" id={'tab-' + tab}
                aria-selected={i === 0} tabIndex={i ? -1 : 0} aria-controls={'panel-' + tab}>{tab}</button>)}
            </nav>
            <div id="settings-options" className="unified-settings-content">
              <section role="tabpanel" id="panel-Audio" aria-labelledby="tab-Audio">
                {slider('master', 'Master volume')}
                {slider('auctioneer', 'Restitution FM')}
                {slider('music', 'Background music')}
                {slider('effects', 'Sound effects')}
                {toggle('streetSound', 'Street sound')}
                {slider('ambience', 'Street ambience')}
                {slider('horns', 'Vehicle horns')}
                {toggle('streetActivity', 'Window lights and workshop sounds')}
              </section>
              <section role="tabpanel" id="panel-Graphics" aria-labelledby="tab-Graphics" hidden>
                <label className="setting-row">Graphics quality
                  <select name="quality">{['Low','Medium','High'].map(q => <option key={q}>{q}</option>)}</select>
                </label>
                {toggle('fullscreen', 'Full screen')}
                {toggle('shadows', 'Shadows')}
                {toggle('visuals', 'Visual effects')}
                <p role="status" />
              </section>
              <section role="tabpanel" id="panel-Accessibility" aria-labelledby="tab-Accessibility" hidden>
                {slider('sensitivity', 'Camera sensitivity', 10, 200)}
                {toggle('captions', 'Restitution FM captions')}
                {toggle('hints', 'Contextual hints')}
                {toggle('reduced', 'Reduced motion')}
                {toggle('minimap', 'Show minimap')}
              </section>
              <button type="button" id="settings-reset">Restore Defaults</button>
            </div>
          </div>
        </MenuPanel>
      </div>
      <footer className="unified-menu-footer" id="pause-actions">
        <div className="unified-footer-hints">
          <span className="unified-footer-hint"><kbd>←</kbd><kbd>→</kbd><span>Tabs</span></span>
          <span className="unified-footer-hint"><kbd>↑</kbd><kbd>↓</kbd><span>Navigate</span></span>
          <span className="unified-footer-hint"><kbd>Enter</kbd><span>Select</span></span>
          <span className="unified-footer-hint unified-footer-exit"><kbd>Esc</kbd><span>{titleOnly ? 'Close' : 'Back'}</span></span>
          <span className="unified-footer-hint unified-controller-hint"><kbd>LB</kbd><kbd>RB</kbd><span>Tabs</span></span>
          <span className="unified-footer-hint unified-controller-hint"><kbd>A</kbd><span>Select</span></span>
          {!titleOnly && <div id="tactical-map-controls" className="tactical-map-controls" aria-label="Map controls" />}
        </div>
        <div className="unified-footer-actions">
          <button type="button" id="settings-back" onClick={titleOnly ? () => (document.getElementById('scene-settings') as HTMLDialogElement)?.close() : undefined}>
            {titleOnly ? 'CLOSE' : 'BACK'}
          </button>
        </div>
      </footer>
    </div>
  </dialog>
  </>;
}
