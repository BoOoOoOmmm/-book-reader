export type HighlightTokens = {
  yellow: string;
  green: string;
  blue: string;
  pink: string;
  purple: string;
};

export type ThemeColors = {
  bg: string;
  fg: string;
  accent: string;
  muted: string;
  chrome: string;
  highlight: HighlightTokens;
};

export type ThemeTypography = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  paragraphSpacing: number;
  firstLineIndent: number;
  justify: boolean;
  hyphenate: boolean;
  weight: number;
};

export type ThemeLayout = {
  marginH: number;
  marginV: number;
  maxColumnWidth: number;
  mode: 'paged' | 'scrolled';
  spread: boolean;
};

export type TapZoneAction =
  | 'prev' | 'next' | 'chrome' | 'none'
  | 'toc' | 'annotations' | 'settings' | 'bookmark';

export type ThemeBehavior = {
  turnAnimation: 'slide' | 'curl' | 'fade' | 'none';
  turnDuration: number;
  tapZones: { left: TapZoneAction; center: TapZoneAction; right: TapZoneAction };
  volumeKeysTurn: boolean;
  brightnessSwipe: boolean;
  keepScreenOn: boolean;
  autoScrollSpeed: number;
};

export type ThemeHud = {
  header: string[];
  footer: string[];
  showStatusBar: boolean;
};

export type ThemeTokens = {
  colors: ThemeColors;
  typography: ThemeTypography;
  layout: ThemeLayout;
  behavior: ThemeBehavior;
  hud: ThemeHud;
};

export type Theme = ThemeTokens & {
  id: string;
  name: string;
  isDark: boolean;
};

export type ResolvedTheme = ThemeTokens & {
  themeId: string;
  isDark: boolean;
};

export const WARM_PAPER: Theme = {
  id: 'warm-paper',
  name: 'Warm Paper',
  isDark: false,
  colors: {
    bg: '#F7F3E9',
    fg: '#2B2A26',
    accent: '#B4633A',
    muted: '#8A8578',
    chrome: '#EFE9DA',
    highlight: {
      yellow: '#F2D06B',
      green: '#A8C686',
      blue: '#8FB8D4',
      pink: '#E5A0A0',
      purple: '#B9A0D4',
    },
  },
  typography: {
    fontFamily: 'Literata',
    fontSize: 19,
    lineHeight: 1.62,
    letterSpacing: 0,
    paragraphSpacing: 8,
    firstLineIndent: 1.2,
    justify: true,
    hyphenate: true,
    weight: 400,
  },
  layout: {
    marginH: 24,
    marginV: 20,
    maxColumnWidth: 680,
    mode: 'paged',
    spread: false,
  },
  behavior: {
    turnAnimation: 'slide',
    turnDuration: 220,
    tapZones: { left: 'prev', center: 'chrome', right: 'next' },
    volumeKeysTurn: true,
    brightnessSwipe: true,
    keepScreenOn: true,
    autoScrollSpeed: 40,
  },
  hud: {
    header: ['chapterTitle'],
    footer: ['progressPercent', 'timeLeftInChapter', 'clock'],
    showStatusBar: false,
  },
};

export const MIDNIGHT: Theme = {
  ...WARM_PAPER,
  id: 'midnight',
  name: 'Midnight',
  isDark: true,
  colors: {
    bg: '#101418',
    fg: '#D6D3CB',
    accent: '#C98A5E',
    muted: '#6E7580',
    chrome: '#171C22',
    highlight: {
      yellow: '#8A6D1F',
      green: '#4F6B3A',
      blue: '#3E6484',
      pink: '#8C4A4A',
      purple: '#6B568C',
    },
  },
};
