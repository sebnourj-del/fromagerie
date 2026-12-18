import type { Etat } from '../core/etat.ts';
import { doubler, type Retour } from '../core/horsLigne.ts';
import { formater, formaterDuree, formaterTemps } from '../core/nombres.ts';
import { activer, bouton, creer, creerFenetre, ecrire, icone, PIECE } from './dom.ts';
import { ressentir } from './sensations.ts';

/** Fenêtre « Pendant ton absence ». Les gains sont déjà versés : fermer ne fait rien perdre. */
export function creerRetour(lireEtat: () => Etat, apresAction: () => void): (retour: Retour) => void {
  const fenetre = creerFenetre();
  const gains = creer('div', 'gains');
  const details = creer('p', 'aide');
  const note = creer('p', 'aide');
  let courant: Retour | null = null;

  const bonus = bouton('simple principal', () => {
    if (!courant || !doubler(lireEtat(), courant)) return;
    ressentir('lingots');
    ecrire(gains, `+${formater(courant.gains.mul(2))} pièces`);
    activer(bonus, false);
    ecrire(bonus, 'Gains doublés !');
    apresAction();
  });
  fenetre.classList.add('retour');
  fenetre.append(
    creer('h2', '', 'Pendant ton absence'), creer('span', 'visage', icone(PIECE)), gains, details, note,
    creer('div', 'choix', bonus, bouton('simple', () => fenetre.close(), 'Continuer')),
  );

  return (retour) => {
    courant = retour;
    const { rechargeDoubler } = lireEtat();
    const plafonne = retour.comptees < retour.absence;
    ecrire(gains, `+${formater(retour.gains)} pièces`);
    ecrire(details, `Durée : ${formaterTemps(retour.absence)}.${plafonne ? ` Les souris travaillent seules ${formaterTemps(retour.comptees)} au maximum.` : ''}`);
    ecrire(note, retour.equipeComplete ? '' : 'Une étape sans manager n’a rien produit. Recrute pour gagner plus !');
    ecrire(bonus, rechargeDoubler > 0 ? `Doubler dans ${formaterDuree(rechargeDoubler)}` : 'Doubler gratuitement');
    activer(bonus, rechargeDoubler <= 0);
    if (!fenetre.open) fenetre.showModal();
  };
}
