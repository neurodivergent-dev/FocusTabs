import { Bell, CloudRain, Headphones, Trees, VolumeX, Waves } from 'lucide-react-native';

/** name is the key of the text under themeSettings. */
export const AMBIENT_SOUNDS = [
  { id: 'none', name: 'soundNone', Icon: VolumeX },
  { id: 'river', name: 'soundRiver', Icon: Waves },
  { id: 'forest', name: 'soundForest', Icon: Trees },
  { id: 'rain', name: 'soundRain', Icon: CloudRain },
  { id: 'lofi', name: 'soundLofi', Icon: Headphones },
  { id: 'zen', name: 'soundZen', Icon: Bell },
] as const;
