import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Après `vite build`, écrit `sw.js` : le petit programme qui garde tout le jeu dans le téléphone.
 * La liste des fichiers et leur empreinte changent à chaque version, ce qui déclenche la mise à jour.
 */
export function jeuHorsLigne(): Plugin {
  let dossier = '';
  return {
    name: 'fromagerie-hors-ligne',
    apply: 'build',
    configResolved(config) { dossier = join(config.root, config.build.outDir); },
    closeBundle() {
      const fichiers = readdirSync(dossier, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== 'sw.js')
        .map((f) => join(f.parentPath, f.name).slice(dossier.length + 1).replaceAll('\\', '/'))
        .sort();
      const empreinte = createHash('sha256');
      for (const fichier of fichiers) empreinte.update(fichier).update(readFileSync(join(dossier, fichier)));
      writeFileSync(join(dossier, 'sw.js'), programme(empreinte.digest('hex').slice(0, 12), fichiers));
    },
  };
}

function programme(version: string, fichiers: string[]): string {
  return `const PREFIXE = 'fromagerie-';
const CACHE = PREFIXE + '${version}';
const FICHIERS = ${JSON.stringify(['./', ...fichiers])};

self.addEventListener('install', (e) => {
  // 'reload' : jamais une ancienne copie gardée par le navigateur.
  const demandes = FICHIERS.map((f) => new Request(f, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(demandes)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Le préfixe évite de toucher aux autres sites hébergés à la même adresse.
  e.waitUntil(caches.keys()
    .then((noms) => Promise.all(noms.filter((n) => n.startsWith(PREFIXE) && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const cle = request.mode === 'navigate' ? './' : request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(cle, { ignoreSearch: true })).then((garde) => garde ?? fetch(request)));
});
`;
}
