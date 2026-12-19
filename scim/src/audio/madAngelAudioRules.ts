import { MAD_ANGEL_REBOUND_SOUND } from '../encounters/madAngel/assets';
import type { SoundRules } from './EventAudioPlayer';

// The cached animation sequences already play the boss's other sounds.
export const madAngelAudioRules: SoundRules = { mad_angel_rebound: { resolve: MAD_ANGEL_REBOUND_SOUND } };
