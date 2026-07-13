export interface ThemeColors {
  name: string;
  emoji: string;
  primary: string;
  primaryLight: string;
  bg: string;
  surface: string;
  surfaceHover: string;
  border: string;
  text: string;
  textMuted: string;
  ringBg: string;
  shadow: string;
}

export const themes: ThemeColors[] = [
  {
    name: '陶土',
    emoji: '',
    primary: '#C2886A',
    primaryLight: '#F5EAE4',
    bg: '#FDFBF7',
    surface: '#FFFFFF',
    surfaceHover: '#F8F6F2',
    border: '#EAEAEA',
    text: '#1A1A1A',
    textMuted: '#787774',
    ringBg: '#F0EDE8',
    shadow: 'rgba(0,0,0,0.04)',
  },
  {
    name: '霧灰',
    emoji: '',
    primary: '#8B8D8F',
    primaryLight: '#EEEEEE',
    bg: '#FAFAFA',
    surface: '#FFFFFF',
    surfaceHover: '#F5F5F5',
    border: '#E5E5E5',
    text: '#1A1A1A',
    textMuted: '#8B8D8F',
    ringBg: '#ECECEC',
    shadow: 'rgba(0,0,0,0.04)',
  },
  {
    name: '鼠尾草',
    emoji: '',
    primary: '#8B9D83',
    primaryLight: '#ECF0E8',
    bg: '#F9FAF7',
    surface: '#FFFFFF',
    surfaceHover: '#F4F6F1',
    border: '#E4E8DF',
    text: '#1C201A',
    textMuted: '#808978',
    ringBg: '#ECF0E8',
    shadow: 'rgba(0,0,0,0.04)',
  },
  {
    name: '暖沙',
    emoji: '',
    primary: '#C4A882',
    primaryLight: '#F2ECE2',
    bg: '#FCFAF6',
    surface: '#FFFFFF',
    surfaceHover: '#F7F4EE',
    border: '#EBE4D6',
    text: '#1F1B16',
    textMuted: '#8E8476',
    ringBg: '#F2ECE2',
    shadow: 'rgba(0,0,0,0.04)',
  },
  {
    name: '暮藍',
    emoji: '',
    primary: '#7B8FA1',
    primaryLight: '#E8EDF2',
    bg: '#F8FAFB',
    surface: '#FFFFFF',
    surfaceHover: '#F2F5F8',
    border: '#E2E7EC',
    text: '#181C1F',
    textMuted: '#7C848C',
    ringBg: '#E8EDF2',
    shadow: 'rgba(0,0,0,0.04)',
  },
];
