import { useColorScheme } from 'react-native';

export const palettes = {
  light: {
    background: '#EDF2EC',
    surface: '#FFFFFF',
    ink: '#12241C',
    muted: '#4A5D53',
    primary: '#1F4D3A',
    onPrimary: '#FFFFFF',
    selected: '#D5E6D3',
    outline: '#6B7F74',
    notice: '#F6E7B4',
    onNotice: '#3F3410',
    track: '#CBD8CD',
  },
  dark: {
    background: '#0E1A15',
    surface: '#18281F',
    ink: '#E9F1EB',
    muted: '#A9BBB0',
    primary: '#A5D6B4',
    onPrimary: '#0E1A15',
    selected: '#27443A',
    outline: '#7F9689',
    notice: '#3A331A',
    onNotice: '#F4E6B5',
    track: '#2C4136',
  },
};

export type Palette = typeof palettes.light;

export const fonts = {
  regular: 'HankenGrotesk_400Regular',
  medium: 'HankenGrotesk_600SemiBold',
  bold: 'HankenGrotesk_700Bold',
};

export const usePalette = (): Palette => palettes[useColorScheme() === 'dark' ? 'dark' : 'light'];
