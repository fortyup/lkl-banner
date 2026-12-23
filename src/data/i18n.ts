import type { BannerLayout, BannerVariant, Lang } from '../types';

export interface Translations {
  subtitle: string;
  editorTitle: string;
  editorSubtitle: string;
  formatLabel: string;
  download: string;
  downloaded: string;
  copy: string;
  copied: string;
  copyError: string;
  safeZone: string;
  safeZoneHint: string;
  sectionIdentity: string;
  pseudoLabel: string;
  pseudoPlaceholder: string;
  prefixLabel: string;
  prefixHint: string;
  subtitleLabel: string;
  subtitlePlaceholder: string;
  handleLabel: string;
  handlePlaceholder: string;
  sectionStyle: string;
  variantLabel: string;
  layoutLabel: string;
  variants: Record<BannerVariant, string>;
  layouts: Record<BannerLayout, string>;
  sectionOptions: string;
  showSkyline: string;
  showCity: string;
  showLogo: string;
  showLeagueMark: string;
  skylineIntensity: string;
  logoScale: string;
  textScale: string;
  accentColor: string;
  resetColor: string;
  reset: string;
  teamsLabel: string;
  ceoLabel: string;
  footerCredit: string;
  footerAuthor: string;
  footerSeason: string;
  avatarLabel: string;
  safeAreaLabel: string;
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  fr: {
    subtitle: 'Crée ta bannière Twitter / X — Saison 2027',
    editorTitle: 'Éditeur',
    editorSubtitle: 'Personnalise ton identité',
    formatLabel: 'FORMAT',
    download: 'Télécharger',
    downloaded: 'Téléchargée',
    copy: 'Copier',
    copied: 'Copiée !',
    copyError: 'Copie impossible',
    safeZone: 'Zone X',
    safeZoneHint: 'Aperçu de la zone photo de profil Twitter/X (masqué à l’export)',
    sectionIdentity: 'Identité',
    pseudoLabel: 'PSEUDO',
    pseudoPlaceholder: 'TON PSEUDO',
    prefixLabel: 'Préfixe d’équipe',
    prefixHint: 'Ajoute le tag du club devant ton pseudo',
    subtitleLabel: 'Rôle / Sous-titre',
    subtitlePlaceholder: 'Ex: SUPPORTER, MID, COACH…',
    handleLabel: 'Handle @X (optionnel)',
    handlePlaceholder: '@tonpseudo',
    sectionStyle: 'Style & Composition',
    variantLabel: 'Thème visuel',
    layoutLabel: 'Disposition',
    variants: {
      dark: 'Sombre',
      club: 'Club',
      light: 'Clair',
      noise: 'Texture',
    },
    layouts: {
      classic: 'Classique',
      split: 'Split Pro',
      minimal: 'Minimal',
    },
    sectionOptions: 'Réglages visuels',
    showSkyline: 'Fond ville',
    showCity: 'Badge ville',
    showLogo: 'Logo club',
    showLeagueMark: 'Marque LKL',
    skylineIntensity: 'Intensité ville',
    logoScale: 'Taille du logo',
    textScale: 'Taille du pseudo',
    accentColor: 'Couleur d’accent',
    resetColor: 'Club',
    reset: 'Réinitialiser',
    teamsLabel: 'ÉQUIPES LKL · SAISON 2027',
    ceoLabel: 'CEO',
    footerCredit: 'Outil fan non officiel · Basé sur l’identité de lkl.gg',
    footerAuthor: 'Fait par',
    footerSeason: 'LKL · SAISON 2027',
    avatarLabel: 'PHOTO X',
    safeAreaLabel: 'ZONE PROTÉGÉE',
  },
  en: {
    subtitle: 'Create your Twitter / X banner — Season 2027',
    editorTitle: 'Editor',
    editorSubtitle: 'Customize your identity',
    formatLabel: 'FORMAT',
    download: 'Download',
    downloaded: 'Downloaded',
    copy: 'Copy',
    copied: 'Copied!',
    copyError: 'Copy failed',
    safeZone: 'X Guide',
    safeZoneHint: 'Twitter/X profile avatar safe-zone overlay (hidden on export)',
    sectionIdentity: 'Identity',
    pseudoLabel: 'USERNAME',
    pseudoPlaceholder: 'YOUR NAME',
    prefixLabel: 'Team tag prefix',
    prefixHint: 'Prepends the club tag before your username',
    subtitleLabel: 'Role / Subtitle',
    subtitlePlaceholder: 'e.g. SUPPORTER, MID, COACH…',
    handleLabel: '@X Handle (optional)',
    handlePlaceholder: '@yourhandle',
    sectionStyle: 'Style & Layout',
    variantLabel: 'Visual theme',
    layoutLabel: 'Layout preset',
    variants: {
      dark: 'Dark',
      club: 'Club',
      light: 'Light',
      noise: 'Textured',
    },
    layouts: {
      classic: 'Classic',
      split: 'Pro Split',
      minimal: 'Minimal',
    },
    sectionOptions: 'Visual options',
    showSkyline: 'City skyline',
    showCity: 'City badge',
    showLogo: 'Club logo',
    showLeagueMark: 'LKL mark',
    skylineIntensity: 'City intensity',
    logoScale: 'Logo size',
    textScale: 'Name size',
    accentColor: 'Accent color',
    resetColor: 'Club',
    reset: 'Reset',
    teamsLabel: 'LKL TEAMS · SEASON 2027',
    ceoLabel: 'CEO',
    footerCredit: 'Unofficial fan tool · Inspired by lkl.gg branding',
    footerAuthor: 'Made by',
    footerSeason: 'LKL · SEASON 2027',
    avatarLabel: 'X AVATAR',
    safeAreaLabel: 'SAFE ZONE',
  },
};
