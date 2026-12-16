import { useState } from 'react';
import type { ThemeMode } from '../types';
import { SongbirdFigurine } from './SongbirdFigurine';

interface WelcomeScreenProps {
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onEnterWorkspace: () => void;
}

export function WelcomeScreen({
  themeMode,
  onToggleTheme,
  onEnterWorkspace,
}: WelcomeScreenProps) {
  const [exiting, setExiting] = useState(false);
  const [birdTrigger, setBirdTrigger] = useState(0);
  const isDark = themeMode === 'dark';

  const handleEnter = () => {
    setBirdTrigger((n) => n + 1);
    setExiting(true);
    window.setTimeout(() => {
      onEnterWorkspace();
    }, 260);
  };

  return (
    <div
      className={`min-h-screen flex flex-col justify-between bg-background px-page-margin py-gutter-xl transition-opacity duration-300 ease-out font-display ${
        exiting ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Brand Header with Theme Toggle */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between pt-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <div className="w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center shrink-0 transition-colors duration-state-change ease-state-change">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              event_note
            </span>
          </div>
          <span className="font-display text-headline-md text-on-surface">Tally</span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle dark mode"
          aria-pressed={isDark}
          className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {isDark ? 'light_mode' : 'dark_mode'}
          </span>
          <span className="font-display text-label-md">{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </header>

      {/* Asymmetrical Two-Column Welcome Stage */}
      <main className="flex-1 flex items-center py-section">
        <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] items-center gap-section">
          {/* Left Column */}
          <div className="flex flex-col items-start text-left gap-gutter-xl">
            <div className="flex flex-col items-start gap-gutter-lg">
              <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-on-surface text-balance">
                Welcome to Tally
              </h1>
              <p className="font-display text-body-lg text-on-surface-variant max-w-lg text-pretty">
                A calm space to see your day, track what matters, and keep a steady rhythm.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={handleEnter}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded bg-primary text-on-primary font-display hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-colors duration-state-change ease-state-change"
              >
                <span className="text-title-md">Open your calendar</span>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>

          {/* Right Column: Interactive 3D Songbird */}
          <div className="flex items-center justify-center lg:justify-end">
            <SongbirdFigurine reactTrigger={birdTrigger} />
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="w-full max-w-5xl mx-auto text-left pb-gutter-sm">
        <span className="font-display text-body-sm text-on-surface-variant">
          Personal task workspace · Local mode
        </span>
      </footer>
    </div>
  );
}
