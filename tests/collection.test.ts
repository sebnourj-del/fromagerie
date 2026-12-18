import { describe, expect, it } from 'vitest';
import { ATELIERS } from '../src/config/ateliers.ts';
import { COLLECTION } from '../src/config/collection.ts';
import { DEFIS, TYPES_DEFIS } from '../src/config/defis.ts';
import { REGIONS } from '../src/config/regions.ts';
import { acheter } from '../src/core/actions.ts';
import { affiner } from '../src/core/affinage.ts';
import { bonusCollection, ETIQUETTES_MAX, fromagesComplets, nombreEtiquettes, recolterEtiquettes } from '../src/core/collection.ts';
import { defiReussi, noter, recupererDefi, renouvelerDefis, valeurDefi } from '../src/core/defis.ts';
import { nouvelEtat, nouvelleCollection, type Etat } from '../src/core/etat.ts';
import { debits } from '../src/core/formules.ts';
import { Decimal } from '../src/core/nombres.ts';
import { vendreFromagerie } from '../src/core/prestige.ts';
import { voyager } from '../src/core/regions.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { tick } from '../src/core/tick.ts';
import { etatAutomatique } from './aides.ts';

describe('collection', () => {
  it('un atelier au bon niveau donne son étiquette une seule fois', () => {
    const etat = etatAutomatique();
    etat.ateliers[0]!.niveau = COLLECTION.niveau - 1;
    expect(tick(etat, 0.1)).toEqual([]);
    etat.ateliers[0]!.niveau++;
    const { lingots } = etat;
    expect(tick(etat, 0.1)).toEqual([{ type: 'etiquette', atelier: 0 }]);
    expect(tick(etat, 0.1)).toEqual([]);
    expect(etat.collection.vallon).toEqual([0]);
    expect(etat.lingots).toBe(lingots + COLLECTION.lingots);
  });

  it('chaque étiquette et chaque fromage complet augmentent les revenus', () => {
    const etat = etatAutomatique();
    const avant = debits(etat).revenu;
    for (const { id } of REGIONS) etat.collection[id] = [2];
    etat.collection.vallon = [0, 2];
    const attendu = 1 + 6 * COLLECTION.bonusParEtiquette + COLLECTION.bonusComplet;
    expect(fromagesComplets(etat.collection)).toBe(1);
    expect(bonusCollection(etat.collection)).toBeCloseTo(attendu, 10);
    expect(debits(etat).revenu.div(avant).toNumber()).toBeCloseTo(attendu, 10);
  });

  it('la même recette se collectionne dans chaque région, et tout survit à la vente et à l’affinage', () => {
    const etat = Object.assign(etatAutomatique(), { prestiges: 1, etoiles: new Decimal(1e5), gainsPartie: new Decimal(1e9) });
    etat.ateliers[0]!.niveau = COLLECTION.niveau;
    recolterEtiquettes(etat);
    voyager(etat, 'mer', 1);
    expect(recolterEtiquettes(etat)).toEqual([]);
    etat.ateliers[0]!.niveau = COLLECTION.niveau;
    expect(recolterEtiquettes(etat)).toEqual([0]);
    voyager(etat, 'vallon', 2);
    vendreFromagerie(etat);
    affiner(etat);
    expect(etat.affinages).toBe(1);
    expect(nombreEtiquettes(etat.collection)).toBe(2);
  });

  it('compte toutes les étiquettes possibles', () => {
    const { collection } = nouvelleCollection();
    for (const { id } of REGIONS) collection[id] = ATELIERS.map((_, i) => i);
    expect(nombreEtiquettes(collection)).toBe(ETIQUETTES_MAX);
    expect(fromagesComplets(collection)).toBe(ATELIERS.length);
  });

  it('une sauvegarde v8 est reprise, et une collection impossible refusée', () => {
    const { collection: _c, defis: _d, ...v8 } = etatAutomatique();
    v8.ateliers[0]!.niveau = COLLECTION.niveau;
    const repris = deserialiser(JSON.stringify({ ...v8, version: 8 }));
    expect(repris).toMatchObject({ version: 9, collection: { vallon: [] }, defis: { tampons: 0, liste: [] } });
    expect(tick(repris, 0.1)).toEqual([{ type: 'etiquette', atelier: 0 }]);
    for (const vallon of [[0, 0], [3, 1], [99], [-1]]) {
      const faux = nouvelEtat();
      faux.collection.vallon = vallon;
      expect(() => deserialiser(serialiser(faux))).toThrow();
    }
  });
});

/** Réussit et récupère les trois défis du jour. */
function toutReussir(etat: Etat): number {
  return etat.defis.liste.reduce((total, { type }, place) => {
    noter(etat, type, 1e6);
    return total + recupererDefi(etat, place)!.lingots;
  }, 0);
}

describe('défis du jour', () => {
  it('trois défis différents, les mêmes toute la journée, faisables par un débutant', () => {
    const vus = new Set<string>();
    for (let jour = 1; jour < 200; jour++) {
      const etat = nouvelEtat();
      renouvelerDefis(etat, jour);
      const types = etat.defis.liste.map((d) => d.type);
      expect(new Set(types).size).toBe(3);
      expect(types).not.toContain('ventes');
      expect(types).not.toContain('voyages');
      types.forEach((type, place) => expect(TYPES_DEFIS.find((t) => t.type === type)!.valeurs[place]).not.toBeNull());
      types.forEach((type) => vus.add(type));
      const copie = nouvelEtat();
      renouvelerDefis(copie, jour);
      expect(copie.defis).toEqual(etat.defis);
    }
    expect(vus.size).toBe(5);
  });

  it('tous les types sortent une fois les régions ouvertes', () => {
    const etat = Object.assign(nouvelEtat(), { prestiges: 3, etoiles: new Decimal(50) });
    voyager(etat, 'montagne', 1);
    const vus = new Set<string>();
    for (let jour = 1; jour < 100; jour++) {
      renouvelerDefis(etat, jour);
      etat.defis.liste.forEach((d) => vus.add(d.type));
    }
    expect(vus.size).toBe(TYPES_DEFIS.length);
  });

  it('les actions du joueur font avancer le bon défi', () => {
    const etat = nouvelEtat();
    etat.defis = { jour: 1, tampons: 0, liste: [
      { type: 'niveaux', fait: 0, recupere: false }, { type: 'livraisons', fait: 0, recupere: false }, { type: 'capacites', fait: 0, recupere: false }] };
    etat.pieces = new Decimal(1e9);
    expect(recupererDefi(etat, 0)).toBeNull();
    acheter(etat, 0, 10);
    expect(etat.defis.liste.map((d) => d.fait)).toEqual([10, 0, 0]);
    acheter(etat, 'vente', 100);
    expect(etat.defis.liste[0]!.fait).toBe(valeurDefi('niveaux', 0));
    expect(defiReussi(etat, 0)).toBe(true);
    expect(recupererDefi(etat, 0)).toEqual({ lingots: DEFIS.lingots[0], carte: false });
    expect(recupererDefi(etat, 0)).toBeNull();
  });

  it('une carte pleine paie son bonus, puis repart de zéro', () => {
    const etat = nouvelEtat();
    const journee = DEFIS.lingots.reduce((a, b) => a + b, 0);
    for (let jour = 1; jour <= DEFIS.tampons; jour++) {
      renouvelerDefis(etat, jour);
      expect(toutReussir(etat)).toBe(journee + (jour === DEFIS.tampons ? DEFIS.lingotsCarte : 0));
    }
    expect(etat.defis.tampons).toBe(0);
  });

  it('un défi réussi mais oublié est versé le lendemain, et une horloge bizarre ne bloque rien', () => {
    const etat = nouvelEtat();
    renouvelerDefis(etat, 10);
    noter(etat, etat.defis.liste[1]!.type, 1e6);
    expect(renouvelerDefis(etat, 10)).toBe(0);
    expect(renouvelerDefis(etat, 9)).toBe(0);
    expect(etat.defis.jour).toBe(10);
    expect(renouvelerDefis(etat, 11)).toBe(DEFIS.lingots[1]);
    renouvelerDefis(etat, 500);
    renouvelerDefis(etat, 12);
    expect(etat.defis.jour).toBe(12);
  });
});
