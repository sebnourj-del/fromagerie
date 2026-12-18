import type { Etat } from '../core/etat.ts';
import { bouton, creer, creerFenetre, ecrire } from './dom.ts';
import { installation } from './installation.ts';
import { basculer, peutVibrer, preferences, ressentir, type Preferences } from './sensations.ts';
import { exporter, importer } from './stockage.ts';

interface Liens {
  lireEtat: () => Etat;
  remplacerEtat: (etat: Etat) => void;
  nouvellePartie: () => void;
  annoncer: (message: string) => void;
}

const QUESTIONS = [
  'Réinitialiser la partie',
  'Tu perdras tout. Continuer ?',
  'Dernière question : tout effacer ?',
];

/** Bouton « Sons : oui / non ». */
function interrupteur(nom: keyof Preferences, titre: string): HTMLButtonElement {
  const afficher = () => {
    ecrire(element, `${titre} : ${preferences[nom] ? 'oui' : 'non'}`);
    element.setAttribute('aria-pressed', String(preferences[nom]));
  };
  const element = bouton('simple interrupteur', () => {
    basculer(nom);
    afficher();
    ressentir('recrue');
  });
  afficher();
  return element;
}

/** Fenêtre des réglages : sons, installation, export, import et remise à zéro. */
export function creerReglages(liens: Liens): () => void {
  const fenetre = creerFenetre();
  const zone = creer('textarea');
  zone.setAttribute('aria-label', 'Texte de sauvegarde');
  zone.spellcheck = false;
  let confirmations = 0;

  const exporterPartie = async () => {
    zone.value = exporter(liens.lireEtat());
    zone.select();
    try {
      await navigator.clipboard.writeText(zone.value);
      fenetre.close();
      liens.annoncer('Sauvegarde copiée !');
    } catch {
      // La fenêtre reste ouverte : le texte sélectionné est à copier à la main.
      liens.annoncer('Copie le texte affiché pour le garder.');
    }
  };
  const importerPartie = () => {
    try {
      liens.remplacerEtat(importer(zone.value));
      fenetre.close();
      liens.annoncer('Partie importée !');
    } catch {
      erreur.hidden = false;
    }
  };
  const reinitialiser = () => {
    confirmations++;
    if (confirmations >= QUESTIONS.length) {
      liens.nouvellePartie();
      fenetre.close();
      liens.annoncer('Nouvelle partie !');
    } else ecrire(effacer, QUESTIONS[confirmations]!);
  };

  const erreur = creer('p', '', 'Ce texte n’est pas une sauvegarde valable. Ta partie n’a pas changé.');
  erreur.setAttribute('role', 'alert');
  erreur.hidden = true;
  const installer = creer('div', 'choix', bouton('simple principal', () => void installation.proposer(), 'Installer le jeu'));
  const effacer = bouton('simple danger', reinitialiser, QUESTIONS[0]!);
  fenetre.append(
    creer('h2', '', 'Réglages'),
    creer('div', 'choix', interrupteur('sons', 'Sons'), ...(peutVibrer ? [interrupteur('vibrations', 'Vibrations')] : [])),
    installer,
    creer('h3', '', 'Sauvegarde'),
    creer('p', '', 'Copie ta partie sous forme de texte, ou colle un texte ici pour la reprendre.'),
    zone, erreur,
    creer('div', 'choix', bouton('simple', exporterPartie, 'Copier ma partie'), bouton('simple', importerPartie, 'Importer ce texte')),
    creer('h3', '', 'Recommencer'),
    creer('div', 'choix', effacer),
    creer('div', 'choix', bouton('simple principal', () => fenetre.close(), 'Fermer')),
  );
  fenetre.addEventListener('close', () => {
    confirmations = 0;
    ecrire(effacer, QUESTIONS[0]!);
  });

  return () => {
    zone.value = '';
    erreur.hidden = true;
    installer.hidden = !installation.possible;
    fenetre.showModal();
  };
}
