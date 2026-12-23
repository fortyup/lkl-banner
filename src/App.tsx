import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import { TRANSLATIONS } from './data/i18n';
import { getTeamById, LKL_ASSETS, TEAMS } from './data/teams';
import {
  type BannerConfig,
  type BannerLayout,
  type BannerVariant,
  type Lang,
  ROLE_PRESETS,
} from './types';
import {
  getExportFilename,
  preloadBannerAssets,
  renderBannerToCanvas,
} from './utils/renderBanner';

const VARIANTS: BannerVariant[] = ['dark', 'club', 'light', 'noise'];
const LAYOUTS: BannerLayout[] = ['classic', 'split', 'minimal'];

const DEFAULT_CONFIG: BannerConfig = {
  teamId: 'bark',
  pseudo: '',
  showPrefix: true,
  customPrefix: '',
  subtitle: 'SUPPORTER',
  handle: '',
  variant: 'dark',
  layout: 'classic',
  customColor: null,
  showCity: true,
  showSkyline: true,
  showLeagueMark: true,
  showLogo: true,
  skylineIntensity: 78,
  logoScale: 100,
  textScale: 100,
  safeZoneOverlay: false,
};

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.62;
}

export default function App() {
  const [lang, setLang] = useState<Lang>('fr');
  const [config, setConfig] = useState<BannerConfig>(DEFAULT_CONFIG);
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'err'>('idle');
  const [downloaded, setDownloaded] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const t = TRANSLATIONS[lang];
  const activeTeam = useMemo(() => getTeamById(config.teamId), [config.teamId]);
  const canEditVisualSettings = activeTeam.id === 'lkl';
  const effectiveAccent = config.customColor || activeTeam.color;
  const accentNeedsDarkText = useMemo(() => isLightHex(effectiveAccent), [effectiveAccent]);

  const effectivePrefix = config.showPrefix
    ? (config.customPrefix || activeTeam.tag).toUpperCase()
    : '';
  const maxPseudoLen = config.showPrefix ? Math.max(10, 19 - effectivePrefix.length) : 19;

  const update = useCallback(<K extends keyof BannerConfig>(key: K, value: BannerConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Render preview canvas whenever state changes
  useEffect(() => {
    let cancelled = false;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    const run = async () => {
      await preloadBannerAssets(activeTeam);
      if (cancelled) return;
      await renderBannerToCanvas(canvas, activeTeam, config, {
        includeSafeZone: config.safeZoneOverlay,
      });
    };
    void run();

    return () => {
      cancelled = true;
    };
  }, [activeTeam, config]);

  const buildExportBlob = useCallback(async (): Promise<Blob | null> => {
    const off = document.createElement('canvas');
    await preloadBannerAssets(activeTeam);
    await renderBannerToCanvas(off, activeTeam, config, { includeSafeZone: false });
    return new Promise((resolve) => off.toBlob(resolve, 'image/png'));
  }, [activeTeam, config]);

  const handleDownload = useCallback(async () => {
    const blob = await buildExportBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = getExportFilename(activeTeam, config);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 1800);
  }, [activeTeam, buildExportBlob, config]);

  const handleCopy = useCallback(async () => {
    try {
      const blob = await buildExportBlob();
      if (!blob || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
        throw new Error('Clipboard unsupported');
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopyState('ok');
    } catch {
      setCopyState('err');
    }
    window.setTimeout(() => setCopyState('idle'), 1900);
  }, [buildExportBlob]);

  const handleSelectTeam = useCallback((teamId: string) => {
    setConfig((prev) => ({
      ...prev,
      teamId,
      customColor: null,
      customPrefix: '',
    }));
  }, []);

  const handleReset = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
  }, []);

  const shellStyle = {
    '--team-ink': effectiveAccent,
  } as React.CSSProperties;

  return (
    <div className="app-shell" style={shellStyle}>
      {/* HEADER */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <a
              className="brand-mark"
              href="https://lkl.gg/equipes"
              target="_blank"
              rel="noreferrer"
              aria-label="LKL"
            >
              <img src={LKL_ASSETS.crest} alt="" className="brand-crest" />
              <img src={LKL_ASSETS.wordmark} alt="LKL" className="brand-wordmark" />
            </a>
            <div className="brand-divider" />
            <div className="brand-titles">
              <h1 className="brand-title">BANNER EDITOR</h1>
              <p className="brand-sub">{t.subtitle}</p>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="lang-switch" role="group" aria-label="Language">
              <button
                type="button"
                className={`lang-btn ${lang === 'fr' ? 'active' : ''}`}
                onClick={() => setLang('fr')}
              >
                FR
              </button>
              <button
                type="button"
                className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
                onClick={() => setLang('en')}
              >
                EN
              </button>
            </div>
            <a
              href="https://lkl.gg/equipes"
              target="_blank"
              rel="noreferrer"
              className="site-link"
            >
              <span>lkl.gg</span>
              <ExternalLink size={13} />
            </a>
          </div>
        </div>
      </header>

      {/* MAIN STUDIO */}
      <main className="studio">
        {/* LEFT COLUMN: LIVE PREVIEW + TEAM PRESETS */}
        <section className="preview-column">
          <div className="stage-card">
            <div className="canvas-frame">
              <canvas
                ref={previewCanvasRef}
                width={3000}
                height={1000}
                className="banner-canvas"
                aria-label={
                  lang === 'fr'
                    ? `Aperçu bannière LKL ${activeTeam.name}`
                    : `LKL ${activeTeam.name} banner preview`
                }
              />
            </div>

            <div className="stage-toolbar">
              <div className="stage-meta">
                <span className="format-badge">
                  <span>{t.formatLabel}</span>
                  <strong>3000 × 1000px</strong>
                </span>
                <button
                  type="button"
                  className={`toolbar-btn ${config.safeZoneOverlay ? 'active' : ''}`}
                  onClick={() => update('safeZoneOverlay', !config.safeZoneOverlay)}
                  aria-pressed={config.safeZoneOverlay}
                  title={t.safeZoneHint}
                >
                  {config.safeZoneOverlay ? <EyeOff size={15} /> : <Eye size={15} />}
                  {t.safeZone}
                </button>
              </div>

              <div className="stage-actions">
                <button type="button" className="btn-copy" onClick={handleCopy}>
                  {copyState === 'ok' ? <Check size={16} /> : <Copy size={16} />}
                  {copyState === 'ok'
                    ? t.copied
                    : copyState === 'err'
                      ? t.copyError
                      : t.copy}
                </button>
                <button
                  type="button"
                  className={`btn-download ${accentNeedsDarkText ? 'dark-text' : ''}`}
                  onClick={handleDownload}
                >
                  {downloaded ? <Check size={16} /> : <Download size={16} />}
                  {downloaded ? t.downloaded : t.download}
                </button>
              </div>
            </div>

            {config.safeZoneOverlay && (
              <p className="safezone-hint">
                <Eye size={13} />
                {t.safeZoneHint}
              </p>
            )}
          </div>

          {/* TEAM GALLERY */}
          <div className="teams-card">
            <div className="teams-header">
              <span className="section-kicker">{t.teamsLabel}</span>
              <div className="active-club-chip">
                <span className="active-club-dot" />
                {!activeTeam.isLeague && (
                  <img
                    src={activeTeam.flag}
                    alt=""
                    className={`active-club-flag ${activeTeam.flag.endsWith('.svg') ? 'svg' : ''}`}
                  />
                )}
                <span className="active-club-name">{activeTeam.name}</span>
                <span className="active-club-meta">
                  · {activeTeam.isLeague && lang === 'en' ? 'Season 2027' : activeTeam.city}
                  {!activeTeam.isLeague ? ` · ${t.ceoLabel} ${activeTeam.ceo}` : ''}
                </span>
              </div>
            </div>

            <div className="team-grid">
              {TEAMS.map((team) => {
                const isActive = team.id === activeTeam.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    className={`team-tile ${isActive ? 'active' : ''}`}
                    style={{ '--tile-ink': team.color } as React.CSSProperties}
                    onClick={() => handleSelectTeam(team.id)}
                  >
                    <span className="team-tile-tag">{team.tag}</span>
                    <img
                      src={team.logo}
                      alt={team.name}
                      className={`team-tile-logo ${team.needsLightHalo ? 'halo' : ''} ${team.isLeague ? 'crest' : ''}`}
                    />
                    <span className="team-tile-label">
                      <span className="team-tile-name">{team.shortName}</span>
                      <span className="team-tile-city">
                        {team.isLeague && lang === 'en' ? 'Season 2027' : team.city}
                      </span>
                    </span>
                  </button>
                );
              })}

            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: EDITOR SIDEBAR */}
        <aside className="editor-panel">
          <div className="editor-head">
            <h2 className="editor-title">{t.editorTitle}</h2>
            <p className="editor-subtitle">{t.editorSubtitle}</p>
          </div>

          {/* IDENTITY */}
          <div className="editor-section">
            <span className="section-kicker">{t.sectionIdentity}</span>

            <div className="field">
              <div className="field-label-row">
                <label htmlFor="pseudo-input">{t.pseudoLabel}</label>
                <span
                  className={`char-count ${config.pseudo.length >= maxPseudoLen ? 'limit' : ''}`}
                >
                  {config.pseudo.length} / {maxPseudoLen}
                </span>
              </div>
              <input
                id="pseudo-input"
                type="text"
                className="text-input pseudo-input"
                placeholder={t.pseudoPlaceholder}
                maxLength={maxPseudoLen}
                value={config.pseudo}
                onChange={(e) => update('pseudo', e.target.value)}
              />
            </div>

            <button
              type="button"
              className={`prefix-toggle ${config.showPrefix ? 'active' : ''} ${accentNeedsDarkText ? 'dark-check' : ''}`}
              onClick={() => update('showPrefix', !config.showPrefix)}
              aria-pressed={config.showPrefix}
            >
              <span className="prefix-toggle-left">
                <span className="custom-checkbox">
                  {config.showPrefix && <Check size={12} strokeWidth={3} />}
                </span>
                <span className="prefix-text" style={{ textAlign: 'left' }}>
                  <span className="prefix-title">{t.prefixLabel}</span>
                  <span className="prefix-desc">{t.prefixHint}</span>
                </span>
              </span>
              <span className="prefix-preview-tag">{activeTeam.tag}</span>
            </button>

            <div className="field">
              <div className="field-label-row">
                <label htmlFor="subtitle-input">{t.subtitleLabel}</label>
              </div>
              <input
                id="subtitle-input"
                type="text"
                className="text-input"
                placeholder={t.subtitlePlaceholder}
                maxLength={28}
                value={config.subtitle}
                onChange={(e) => update('subtitle', e.target.value)}
              />
              <div className="role-chips">
                {ROLE_PRESETS.map((role) => (
                  <button
                    key={role}
                    type="button"
                    className={`role-chip ${config.subtitle.toUpperCase() === role ? 'active' : ''} ${accentNeedsDarkText ? 'dark-text' : ''}`}
                    onClick={() =>
                      update('subtitle', config.subtitle.toUpperCase() === role ? '' : role)
                    }
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <div className="field-label-row">
                <label htmlFor="handle-input">{t.handleLabel}</label>
              </div>
              <input
                id="handle-input"
                type="text"
                className="text-input"
                placeholder={t.handlePlaceholder}
                maxLength={24}
                value={config.handle}
                onChange={(e) => update('handle', e.target.value)}
              />
            </div>
          </div>

          {/* STYLE & LAYOUT */}
          <div className="editor-section">
            <span className="section-kicker">{t.sectionStyle}</span>

            <div className="field">
              <div className="field-label-row">
                <span>{t.variantLabel}</span>
              </div>
              <div className="segmented cols-4">
                {VARIANTS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`seg-btn ${config.variant === v ? 'active' : ''}`}
                    onClick={() => update('variant', v)}
                  >
                    {t.variants[v]}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <div className="field-label-row">
                <span>{t.layoutLabel}</span>
              </div>
              <div className="segmented cols-3">
                {LAYOUTS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={`seg-btn ${config.layout === l ? 'active' : ''}`}
                    onClick={() => update('layout', l)}
                  >
                    {t.layouts[l]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* VISUAL OPTIONS */}
          <div className="editor-section">
            <span className="section-kicker">{t.sectionOptions}</span>

            <div className="toggle-grid">
              <button
                type="button"
                className={`mini-toggle ${config.showSkyline ? 'active' : ''}`}
                aria-pressed={config.showSkyline}
                onClick={() => update('showSkyline', !config.showSkyline)}
              >
                <span>{t.showSkyline}</span>
                <span className="mini-dot" />
              </button>
              <button
                type="button"
                className={`mini-toggle ${config.showCity ? 'active' : ''}`}
                aria-pressed={config.showCity}
                onClick={() => update('showCity', !config.showCity)}
              >
                <span>{t.showCity}</span>
                <span className="mini-dot" />
              </button>
              <button
                type="button"
                className={`mini-toggle ${config.showLogo ? 'active' : ''}`}
                aria-pressed={config.showLogo}
                onClick={() => update('showLogo', !config.showLogo)}
              >
                <span>{t.showLogo}</span>
                <span className="mini-dot" />
              </button>
              <button
                type="button"
                className={`mini-toggle ${config.showLeagueMark ? 'active' : ''}`}
                aria-pressed={config.showLeagueMark}
                onClick={() => update('showLeagueMark', !config.showLeagueMark)}
              >
                <span>{t.showLeagueMark}</span>
                <span className="mini-dot" />
              </button>
            </div>

            {config.showSkyline && !activeTeam.isLeague && (
              <div className="slider-field">
                <div className="slider-row">
                  <span>{t.skylineIntensity}</span>
                  <strong>{config.skylineIntensity}%</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={config.skylineIntensity}
                  onChange={(e) => update('skylineIntensity', Number(e.target.value))}
                />
              </div>
            )}

            <div className="slider-field">
              <div className="slider-row">
                <span>{t.textScale}</span>
                <strong>{config.textScale}%</strong>
              </div>
              <input
                type="range"
                min={75}
                max={125}
                value={config.textScale}
                onChange={(e) => update('textScale', Number(e.target.value))}
              />
            </div>

            {config.showLogo && (
              <div className="slider-field">
                <div className="slider-row">
                  <span>{t.logoScale}</span>
                  <strong>{config.logoScale}%</strong>
                </div>
                <input
                  type="range"
                  min={70}
                  max={135}
                  value={config.logoScale}
                  onChange={(e) => update('logoScale', Number(e.target.value))}
                />
              </div>
            )}

            {canEditVisualSettings && (
              <div className="field">
                <div className="field-label-row">
                  <span>{t.accentColor}</span>
                </div>
                <div className="color-row">
                  <label className="color-picker-wrap">
                    <span className="color-swatch" style={{ background: effectiveAccent }} />
                    <span className="color-hex">{effectiveAccent}</span>
                    <input
                      type="color"
                      className="color-native"
                      value={effectiveAccent}
                      onChange={(e) => update('customColor', e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="reset-color-btn"
                    disabled={!config.customColor}
                    onClick={() => update('customColor', null)}
                  >
                    {t.resetColor}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="editor-footer">
            <button type="button" className="btn-reset" onClick={handleReset}>
              <RotateCcw size={15} />
              {t.reset}
            </button>
          </div>
        </aside>
      </main>

      <footer className="app-footer">
        <span className="footer-season">{t.footerSeason}</span>
        <span className="footer-credit">
          {t.footerCredit} · {t.footerAuthor}{' '}
          <a
            className="footer-author"
            href="https://x.com/fortyup_"
            target="_blank"
            rel="noopener noreferrer"
          >
            fortyup_
          </a>
        </span>
      </footer>
    </div>
  );
}
