'use client';

import { useState } from 'react';
import GameButton from '@/components/GameButton';
import { GuideContent } from './HowToPlayModal';
import { AboutContent } from './SceneInfoModal';
import TacticalMapPanel from '@/app/one/TacticalMapPanel';
import VenusMenu from '@/app/one/VenusMenu';

const sections = ['MAP', 'PROFILE', 'GUIDE', 'ABOUT', 'SETTINGS'];
const settingCategories = ['Audio', 'Graphics', 'Accessibility', 'Developer'];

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
  return <dialog id="scene-settings" className="unified-menu" aria-label="Game menu"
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
        <GameButton size="icon" type="button" id="settings-back" aria-label={titleOnly ? 'Close menu' : 'Resume game'}
          onClick={titleOnly ? () => (document.getElementById('scene-settings') as HTMLDialogElement)?.close() : undefined}>×</GameButton>
      </header>
      <div className="unified-menu-content">
        <section id="unified-panel-MAP" role="tabpanel" aria-labelledby="unified-tab-MAP" className="unified-section unified-map-section" hidden={titleOnly}>
          <TacticalMapPanel />
        </section>
        <section id="unified-panel-PROFILE" role="tabpanel" aria-labelledby="unified-tab-PROFILE" className="unified-section" hidden>
          <VenusMenu />
        </section>
        <section id="unified-panel-GUIDE" role="tabpanel" aria-labelledby="unified-tab-GUIDE" className="unified-section" hidden={!titleOnly || titleSection !== 'GUIDE'}>
          <GuideContent embedded />
        </section>
        <section id="unified-panel-ABOUT" role="tabpanel" aria-labelledby="unified-tab-ABOUT" className="unified-section" hidden={!titleOnly || titleSection !== 'ABOUT'}>
          <AboutContent embedded onReplay={titleOnly ? undefined : () => window.dispatchEvent(new Event('venus-replay-intro-request'))} />
        </section>
        <section id="unified-panel-SETTINGS" role="tabpanel" aria-labelledby="unified-tab-SETTINGS" className="unified-section" hidden>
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
              <section role="tabpanel" id="panel-Developer" aria-labelledby="tab-Developer" hidden>
                <p>Gameplay camera occlusion</p>
                <label className="setting-row">Camera mode
                  <select name="occlusionMode"><option>Transparency</option><option>Dynamic Camera</option><option>Hybrid</option></select>
                </label>
                {slider('cameraResponsiveness', 'Response speed', 10, 100)}
                {slider('cameraMinimumDistance', 'Minimum distance', 45, 95)}
                {slider('cameraSmoothing', 'Camera smoothing', 0, 90)}
                {slider('cameraObstructionTolerance', 'Obstruction tolerance', 2, 30)}
                {slider('cameraRecoverySpeed', 'Recovery speed', 10, 100)}
              </section>
              <GameButton type="button" id="settings-reset">Restore Defaults</GameButton>
            </div>
          </div>
        </section>
      </div>
      {!titleOnly && <footer className="unified-menu-footer" id="pause-actions">
        <button type="button" id="resume-game">RESUME</button>
        <button type="button" id="restart-chapter">RESTART CHAPTER</button>
        <button type="button" id="return-to-title">RETURN TO TITLE</button>
      </footer>}
    </div>
  </dialog>;
}
