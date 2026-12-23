export type Lang = 'fr' | 'en';

export type BannerVariant = 'dark' | 'club' | 'light' | 'noise';

export type BannerLayout = 'classic' | 'split' | 'minimal';

export interface Team {
  id: string;
  name: string;
  shortName: string;
  tag: string;
  slug: string;
  color: string;
  city: string;
  country: string;
  ceo: string;
  cityIndex: number; // -1 for neutral LKL preset
  logo: string;
  flag: string;
  needsLightHalo?: boolean;
  isLeague?: boolean;
}

export interface BannerConfig {
  teamId: string;
  pseudo: string;
  showPrefix: boolean;
  customPrefix: string;
  subtitle: string;
  handle: string;
  variant: BannerVariant;
  layout: BannerLayout;
  customColor: string | null;
  showCity: boolean;
  showSkyline: boolean;
  showLeagueMark: boolean;
  showLogo: boolean;
  skylineIntensity: number; // 0 to 100
  logoScale: number; // 70 to 135
  textScale: number; // 75 to 125
  safeZoneOverlay: boolean;
}

export const ROLE_PRESETS = [
  'SUPPORTER',
  'TOP',
  'JUNGLE',
  'MID',
  'ADC',
  'SUPPORT',
  'COACH',
  'STAFF',
  'CEO',
] as const;
