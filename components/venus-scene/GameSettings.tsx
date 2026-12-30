'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GameMenuOption } from '@/components/GameMenu';
import { GuideContent } from './HowToPlayModal';
import { AboutContent } from './SceneInfoModal';
import TacticalMapPanel from '@/app/one/TacticalMapPanel';
import VenusMenu from '@/app/one/VenusMenu';

const sections = ['MAP', 'PROFILE', 'GUIDE', 'ABOUT', 'SETTINGS'];
const settingCategories = ['Audio', 'Graphics', 'Accessibility'];

function MenuPanel({ id, children, prefix = '', className = '', hidden = false }: { id: string; children: ReactNode; prefix?: string; className?: string; hidden?: boolean }) {
  return <section id={`${prefix}unified-panel-${id}`} role="tabpanel" aria-labelledby={`${prefix}unified-tab-${id}`}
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const initialSection = titleOnly ? titleSection : 'MAP';
  const prefix = titleOnly ? 'title-' : '';
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.dataset.inputMode = 'keyboard';
    const keyboard = () => { dialog.dataset.inputMode = 'keyboard'; };
    const pointer = (event: PointerEvent) => { dialog.dataset.inputMode = event.pointerType === 'touch' ? 'touch' : 'keyboard'; };
    dialog.addEventListener('keydown', keyboard, true);
    dialog.addEventListener('pointerdown', pointer, true);
    let lastLeft = false, lastRight = false, lastSelect = false, lastBack = false;
    const interval = window.setInterval(() => {
      if (!dialog.open || typeof navigator.getGamepads !== 'function') return;
      const pad = [...navigator.getGamepads()].find(item => item?.connected);
      if (!pad) return;
      const left = Boolean(pad.buttons[4]?.pressed || pad.buttons[14]?.pressed);
      const right = Boolean(pad.buttons[5]?.pressed || pad.buttons[15]?.pressed);
      const select = Boolean(pad.buttons[0]?.pressed);
      const back = Boolean(pad.buttons[1]?.pressed);
      if (left || right || select || back || pad.axes.some(axis => Math.abs(axis) > .5)) dialog.dataset.inputMode = 'gamepad';
      if (titleOnly) {
        const tabs = [...dialog.querySelectorAll<HTMLButtonElement>('.unified-primary [role="tab"]')];
        const active = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
        if (left && !lastLeft) tabs[(active - 1 + tabs.length) % tabs.length]?.click();
        if (right && !lastRight) tabs[(active + 1) % tabs.length]?.click();
        if (select && !lastSelect) tabs[active]?.focus();
        if (back && !lastBack) dialog.close();
      }
      lastLeft = left; lastRight = right; lastSelect = select; lastBack = back;
    }, 80);
    return () => { window.clearInterval(interval); dialog.removeEventListener('keydown', keyboard, true); dialog.removeEventListener('pointerdown', pointer, true); };
  }, [titleOnly]);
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
    <dialog ref={dialogRef} id={titleOnly ? 'title-scene-settings' : 'scene-settings'} className="unified-menu" aria-label="Game menu" data-section={initialSection}
    onCancel={titleOnly ? event => { event.preventDefault(); event.currentTarget.close(); } : undefined}>
    <div className="unified-menu-page">
      <header className="unified-menu-header">
        <span className="unified-menu-heading">THE HOME LEOPARDS</span>
        <button type="button" id={titleOnly ? 'title-settings-back' : 'settings-back'} className="unified-close" aria-label={titleOnly ? 'Close menu' : 'Back'}
          onClick={titleOnly ? () => dialogRef.current?.close() : undefined}>×</button>
      </header>
      <nav className="unified-primary" role="tablist" aria-label="Game menu sections">
          {sections.filter(section => !titleOnly || section === 'GUIDE' || section === 'ABOUT').map(section => <button type="button" key={section} role="tab"
            id={`${prefix}unified-tab-${section}`} data-unified-tab={section}
            aria-controls={`${prefix}unified-panel-${section}`} aria-selected={section === initialSection}
            tabIndex={section === initialSection ? 0 : -1}
            onClick={titleOnly ? () => setTitleSection(section as 'GUIDE' | 'ABOUT') : undefined}
            onKeyDown={titleOnly ? event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === 'ArrowLeft' || event.key === 'Home' ? 'GUIDE' : 'ABOUT';
              setTitleSection(next);
              dialogRef.current?.querySelector<HTMLButtonElement>(`#${prefix}unified-tab-${next}`)?.focus();
            } : undefined}>{section}</button>)}
      </nav>
      <div className="unified-menu-content">
        {!titleOnly && <MenuPanel id="MAP" prefix={prefix} className="unified-map-section">
          <TacticalMapPanel />
        </MenuPanel>}
        {!titleOnly && <MenuPanel id="PROFILE" prefix={prefix} hidden>
          <VenusMenu />
        </MenuPanel>}
        <MenuPanel id="GUIDE" prefix={prefix} hidden={!titleOnly || titleSection !== 'GUIDE'}>
          <GuideContent embedded idPrefix={titleOnly ? 'title-guide' : undefined} />
        </MenuPanel>
        <MenuPanel id="ABOUT" prefix={prefix} hidden={!titleOnly || titleSection !== 'ABOUT'}>
          <AboutContent embedded idPrefix={titleOnly ? 'title-about' : undefined} onReplay={titleOnly ? undefined : () => window.dispatchEvent(new Event('venus-replay-intro-request'))} />
        </MenuPanel>
        {!titleOnly && <MenuPanel id="SETTINGS" prefix={prefix} hidden>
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
        </MenuPanel>}
      </div>
      <footer className="unified-menu-footer" id={titleOnly ? 'title-menu-footer' : 'pause-actions'}>
        <div className="unified-footer-hints">
          <span className="unified-footer-hint" data-hint-device="keyboard"><kbd>←</kbd><kbd>→</kbd><span>Tabs</span></span>
          <span className="unified-footer-hint" data-hint-device="keyboard"><kbd>↑</kbd><kbd>↓</kbd><span>Navigate</span></span>
          <span className="unified-footer-hint" data-hint-device="keyboard"><kbd>Enter</kbd><span>Select</span></span>
          <span className="unified-footer-hint unified-footer-exit" data-hint-device="keyboard"><kbd>Esc</kbd><span>{titleOnly ? 'Close' : 'Back'}</span></span>
          <span className="unified-footer-hint" data-hint-device="gamepad"><kbd>LB</kbd><kbd>RB</kbd><span>Tabs</span></span>
          <span className="unified-footer-hint" data-hint-device="gamepad"><kbd>D-pad</kbd><span>Navigate</span></span>
          <span className="unified-footer-hint" data-hint-device="gamepad"><kbd>A</kbd><span>Select</span></span>
          <span className="unified-footer-hint" data-hint-device="gamepad"><kbd>B</kbd><span>{titleOnly ? 'Close' : 'Back'}</span></span>
          <span className="unified-footer-hint" data-hint-device="touch"><span>Tap to select · Swipe to scroll</span></span>
          {!titleOnly && <div id="tactical-map-controls" className="tactical-map-controls" aria-label="Map controls" />}
        </div>
      </footer>
    </div>
  </dialog>
  </>;
}
