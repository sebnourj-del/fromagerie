import { defineConfig } from 'vite';
import { jeuHorsLigne } from './scripts/horsLigne.ts';

// Chemins relatifs : le jeu marche aussi dans un sous-dossier (GitHub Pages).
export default defineConfig({ base: './', plugins: [jeuHorsLigne()] });
