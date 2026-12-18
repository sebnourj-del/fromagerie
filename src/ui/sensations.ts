/** Sons et vibrations. Les sons sont fabriqués à la volée : aucun fichier audio à charger. */

export type Sensation =
  | 'clic' | 'touche' | 'piece' | 'achat' | 'palier' | 'recrue' | 'capacite' | 'lingots' | 'ouverture' | 'voyage' | 'fanfare';

export interface Preferences {
  sons: boolean;
  vibrations: boolean;
}

/** Une note : hauteur en Hz, départ et durée en secondes, volume de 0 à 1, puis hauteur finale si elle glisse. */
type Note = [hz: number, depart: number, duree: number, volume: number, arrivee?: number];

interface Recette {
  onde: OscillatorType;
  notes: readonly Note[];
  /** Durées en millisecondes : vibration, pause, vibration… */
  vibration?: number | number[];
}

const RECETTES: Record<Sensation, Recette> = {
  clic: { onde: 'sine', notes: [[520, 0, 0.05, 0.1, 420]] },
  touche: { onde: 'sine', notes: [[300, 0, 0.09, 0.3, 460]], vibration: 8 },
  piece: { onde: 'triangle', notes: [[988, 0, 0.07, 0.22], [1319, 0.06, 0.16, 0.22]] },
  achat: { onde: 'triangle', notes: [[440, 0, 0.07, 0.32, 620], [740, 0.05, 0.1, 0.25]], vibration: 10 },
  palier: { onde: 'triangle', notes: [[523, 0, 0.12, 0.32], [659, 0.08, 0.12, 0.32], [784, 0.16, 0.12, 0.32], [1047, 0.24, 0.3, 0.32]], vibration: [15, 40, 25] },
  recrue: { onde: 'triangle', notes: [[392, 0, 0.12, 0.3], [587, 0.1, 0.12, 0.3], [784, 0.2, 0.22, 0.3]], vibration: 20 },
  capacite: { onde: 'sine', notes: [[260, 0, 0.3, 0.32, 1040], [1047, 0.24, 0.22, 0.22]], vibration: 20 },
  lingots: { onde: 'triangle', notes: [[1175, 0, 0.1, 0.22], [1568, 0.08, 0.1, 0.22], [2093, 0.16, 0.26, 0.2]], vibration: 15 },
  ouverture: { onde: 'triangle', notes: [[330, 0, 0.14, 0.3], [440, 0.1, 0.14, 0.3], [554, 0.2, 0.14, 0.3], [659, 0.3, 0.34, 0.32]], vibration: [20, 50, 20] },
  voyage: { onde: 'sine', notes: [[220, 0, 0.45, 0.3, 880], [880, 0.35, 0.3, 0.2, 660]], vibration: 15 },
  fanfare: {
    onde: 'triangle',
    notes: [[392, 0, 0.16, 0.34], [523, 0.14, 0.16, 0.34], [659, 0.28, 0.16, 0.34], [784, 0.42, 0.5, 0.34], [523, 0.42, 0.5, 0.2], [1047, 0.62, 0.5, 0.26]],
    vibration: [30, 60, 30, 60, 60],
  },
};

const CLE = 'fromagerie.preferences';
const VOLUME = 0.5;
/** Après ce silence, la sortie audio est mise en veille pour économiser la batterie. */
const VEILLE_MS = 5000;

/** Réglages de l'appareil : ils ne font pas partie de la sauvegarde. */
export const preferences: Preferences = lirePreferences();
export const peutVibrer = typeof navigator.vibrate === 'function';

function lirePreferences(): Preferences {
  try {
    const lues = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Partial<Preferences> | null;
    return { sons: lues?.sons !== false, vibrations: lues?.vibrations !== false };
  } catch {
    return { sons: true, vibrations: true };
  }
}

export function basculer(nom: keyof Preferences): void {
  preferences[nom] = !preferences[nom];
  try { localStorage.setItem(CLE, JSON.stringify(preferences)); } catch { /* gardé pour cette visite seulement */ }
}

let contexte: AudioContext | null = null;
let veille = 0;

/** Le navigateur n'autorise le son qu'après un premier geste du joueur. */
function obtenirContexte(): AudioContext | null {
  if (!contexte) {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
    contexte = new AudioContext();
  }
  if (contexte.state !== 'running') void contexte.resume();
  clearTimeout(veille);
  veille = window.setTimeout(() => void contexte?.suspend(), VEILLE_MS);
  return contexte;
}

function jouerNote(audio: AudioContext, onde: OscillatorType, [hz, depart, duree, volume, arrivee = hz]: Note): void {
  const debut = audio.currentTime + depart;
  const fin = debut + duree;
  const source = audio.createOscillator();
  const gain = audio.createGain();
  source.type = onde;
  source.frequency.setValueAtTime(hz, debut);
  source.frequency.exponentialRampToValueAtTime(arrivee, fin);
  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.exponentialRampToValueAtTime(volume * VOLUME, debut + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, fin);
  source.connect(gain).connect(audio.destination);
  source.start(debut);
  source.stop(fin + 0.02);
}

/** Joue le son et la vibration d'une action, selon les réglages. Ne doit jamais bloquer le jeu. */
export function ressentir(sensation: Sensation): void {
  const { onde, notes, vibration } = RECETTES[sensation];
  if (preferences.vibrations && peutVibrer && vibration) navigator.vibrate(vibration);
  if (!preferences.sons) return;
  try {
    const audio = obtenirContexte();
    if (audio) for (const note of notes) jouerNote(audio, onde, note);
  } catch { /* appareil sans audio */ }
}
