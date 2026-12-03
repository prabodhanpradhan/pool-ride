// Colours and spacing taken from the web app's design tokens so both apps look like one product.
export const colors = {
  primary: '#00aff5',
  primaryPressed: '#009bd9',
  primarySoft: '#e5f7fe',
  ink: '#054752',
  inkSoft: '#5f7f84',
  inkFaint: '#a6b8bb',
  line: '#dddddd',
  lineSoft: '#ededed',
  bg: '#ffffff',
  bgSoft: '#f5f5f5',
  success: '#23944a',
  successSoft: '#e5f5ea',
  danger: '#e0313f',
  dangerSoft: '#fdecee',
  warning: '#c47f00',
  warningSoft: '#fff4d9',
  info: '#0081b8',
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const font = {
  body: 15,
  small: 13,
  title: 24,
  heading: 18,
} as const;
