export type Palette = {
  bg: string;
  card: string;
  ink: string;
  mute: string;
  line: string;
  acc: string;
  accInk: string;
  steel: string;
  steelInk: string;
  err: string;
  ok: string;
  overlay: string;
};

export const light: Palette = {
  bg: '#f1f2ee',
  card: '#ffffff',
  ink: '#16252c',
  mute: '#5a6a72',
  line: '#cfd5d3',
  acc: '#d9480f',
  accInk: '#ffffff',
  steel: '#1f3a45',
  steelInk: '#eef3f2',
  err: '#b42318',
  ok: '#1f7a4d',
  overlay: 'rgba(0,0,0,0.6)',
};

export const dark: Palette = {
  bg: '#101a1f',
  card: '#18262d',
  ink: '#e8eeee',
  mute: '#9db0b6',
  line: '#2c3f47',
  acc: '#ff7a3d',
  accInk: '#1a0c04',
  steel: '#0b1317',
  steelInk: '#e8eeee',
  err: '#ff9a8a',
  ok: '#6fd3a0',
  overlay: 'rgba(0,0,0,0.75)',
};

export const fonts = {
  head: 'BarlowCondensed_700Bold',
  headSemi: 'BarlowCondensed_600SemiBold',
  body: 'IBMPlexSans_400Regular',
  medium: 'IBMPlexSans_500Medium',
  semi: 'IBMPlexSans_600SemiBold',
};

export const RADIUS = 4;
