import { useTheme } from '../components/ThemeProvider';

export const font = { regular: 'InstrumentSans', bold: 'InstrumentSans-Bold' };
export const type = { small: 12, label: 14, body: 17, title: 22, display: 34 };
export const space = { xs: 4, s: 8, m: 12, l: 20, xl: 32 };
export const radius = 8;

/** Materials of the device. The accent is reserved for what is pressed or should be pressed. */
const light = {
  body: '#F3F1EB',
  panel: '#FBFAF7',
  well: '#D3CEC2',
  line: '#D8D3C8',
  ink: '#141518',
  sub: '#5E606A',
  key: '#FCFBF8',
  keyEdge: '#B9B3A6',
  knob: '#FCFBF8',
  flap: '#1E2027',
  flapLower: '#24262E',
  flapInk: '#F3F1EB',
  hinge: '#08090C',
  danger: '#B93A2B',
};

const dark: typeof light = {
  body: '#0F1015',
  panel: '#1A1C23',
  well: '#050608',
  line: '#2F323D',
  ink: '#F3F1EB',
  sub: '#A3A7B3',
  key: '#2C2F39',
  keyEdge: '#15161C',
  knob: '#A3A7B3',
  flap: '#23252D',
  flapLower: '#2A2D36',
  flapInk: '#F3F1EB',
  hinge: '#08090C',
  danger: '#EF7565',
};

export const useDesign = () => {
  const { colors, isDarkMode } = useTheme();
  return { ...(isDarkMode ? dark : light), accent: colors.primary, onAccent: '#FFFFFF', isDarkMode };
};
