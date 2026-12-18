import { ATELIERS } from '../config/ateliers.ts';
import { AMELIORATIONS } from '../config/prestige.ts';
import { OBJECTIFS_ACTIFS } from '../config/objectifs.ts';
import type { Metier } from '../config/managers.ts';
import { nouveauPrestige, nouveauxBonus, VERSION, type Etape, type Etat, type Navette, type Phase, type Recrue } from './etat.ts';
import { configManager } from './managers.ts';
import { Decimal } from './nombres.ts';

type Brut = Record<string, unknown>;

/** Une fonction par ancienne version : MIGRATIONS[1] transforme une sauvegarde v1 en v2. */
export const MIGRATIONS: Record<number, (brut: Brut) => Brut> = {
  1: versManagers,
  /** v2 → v3 : lingots, boosts et objectifs partent de zéro. */
  2: (brut) => ({ ...brut, ...nouveauxBonus() }),
  3: versPrestige,
};

/** v3 → v4 : aucune étoile, mais les recrutements déjà faits comptent. */
function versPrestige(brut: Brut): Brut {
  if (!Array.isArray(brut.ateliers)) throw new Error('Ateliers invalides');
  const etapes = [...brut.ateliers, brut.transport, brut.vente].map(objet);
  const recrutementsTotal = etapes.reduce((total, e) => total + entier(e.recrutements, 0), 0);
  return { ...brut, ...JSON.parse(JSON.stringify(nouveauPrestige())), recrutementsTotal };
}

/** v1 → v2 : tout tournait seul, donc chaque étape ouverte reçoit son manager commun. */
function versManagers(brut: Brut): Brut {
  const equiper = (v: unknown, id: string): Brut => ({
    ...objet(v), recrues: [{ id, niveau: 1, effet: 0, recharge: 0 }], enPoste: id, recrutements: 1,
  });
  if (!Array.isArray(brut.ateliers)) throw new Error('Ateliers invalides');
  return {
    ...brut,
    ateliers: brut.ateliers.map((a) => equiper(a, 'caillette')),
    transport: equiper(brut.transport, 'poulie'),
    vente: equiper(brut.vente, 'cageot'),
    derniereVisite: 0,
    rechargeDoubler: 0,
  };
}

export function serialiser(etat: Etat): string {
  return JSON.stringify(etat);
}

function objet(v: unknown): Brut {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('Objet attendu');
  return v as Brut;
}

function nombre(v: unknown, min: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min) throw new Error('Nombre invalide');
  return v;
}

function grandNombre(v: unknown): Decimal {
  if (typeof v !== 'string' || !/^\d+(\.\d+)?(e[+-]?\d+)?$/i.test(v)) throw new Error('Grand nombre invalide');
  return new Decimal(v);
}

function entier(v: unknown, min: number): number {
  const n = nombre(v, min);
  if (!Number.isInteger(n)) throw new Error('Entier attendu');
  return n;
}

function recrues(v: unknown, metier: Metier): Recrue[] {
  if (!Array.isArray(v)) throw new Error('Managers invalides');
  const liste = v.map((r) => {
    const brut = objet(r);
    const { id } = brut;
    if (typeof id !== 'string' || configManager(id).metier !== metier) throw new Error('Manager invalide');
    return { id, niveau: entier(brut.niveau, 1), effet: nombre(brut.effet, 0), recharge: nombre(brut.recharge, 0) };
  });
  if (new Set(liste.map((r) => r.id)).size !== liste.length) throw new Error('Manager en double');
  return liste;
}

function ameliorations(v: unknown): Etat['ameliorations'] {
  const brut = objet(v);
  const niveaux = nouveauPrestige().ameliorations;
  for (const { id, max } of AMELIORATIONS) {
    niveaux[id] = entier(brut[id] ?? 0, 0);
    if (niveaux[id] > max) throw new Error('Amélioration invalide');
  }
  return niveaux;
}

/** Les objectifs affichés : trois numéros différents, tous déjà distribués. */
function objectifs(v: unknown, prochain: number): number[] {
  if (!Array.isArray(v) || v.length !== OBJECTIFS_ACTIFS) throw new Error('Objectifs invalides');
  const numeros = v.map((n) => entier(n, 0));
  if (new Set(numeros).size !== numeros.length || numeros.some((n) => n >= prochain)) throw new Error('Objectifs invalides');
  return numeros;
}

function etape(brut: Brut, metier: Metier): Etape {
  const equipe = recrues(brut.recrues, metier);
  const enPoste = equipe.find((r) => r.id === brut.enPoste)?.id ?? null;
  if (brut.enPoste !== enPoste) throw new Error('Manager en poste invalide');
  return {
    niveau: entier(brut.niveau, 1), enMarche: brut.enMarche === true,
    recrues: equipe, enPoste, recrutements: entier(brut.recrutements, 0),
  };
}

function navette(v: unknown, metier: Metier): Navette {
  const brut = objet(v);
  const phases: Phase[] = ['repos', 'aller', 'chargement', 'retour'];
  const phase = phases.find((p) => p === brut.phase);
  if (!phase) throw new Error('Phase invalide');
  return {
    ...etape(brut, metier), phase, reste: nombre(brut.reste, 0), duree: nombre(brut.duree, 0),
    charge: grandNombre(brut.charge),
  };
}

function ateliers(v: unknown): Etat['ateliers'] {
  if (!Array.isArray(v) || v.length < 1 || v.length > ATELIERS.length) throw new Error('Ateliers invalides');
  return v.map((a) => {
    const brut = objet(a);
    return { ...etape(brut, 'ateliers'), stock: grandNombre(brut.stock), progression: nombre(brut.progression, 0) };
  });
}

function migrer(brut: Brut): Brut {
  let version = nombre(brut.version, 1);
  if (version > VERSION) throw new Error('Sauvegarde plus récente que le jeu');
  while (version < VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) throw new Error(`Migration ${version} absente`);
    brut = migration(brut);
    version++;
  }
  return brut;
}

/** Relit une sauvegarde et la vérifie champ par champ. Lève une erreur si elle est abîmée. */
export function deserialiser(texte: string): Etat {
  const brut = migrer(objet(JSON.parse(texte)));
  const ouverts = ateliers(brut.ateliers);
  const etage = entier(objet(brut.transport).etage, 1);
  if (etage > ouverts.length) throw new Error('Étage invalide');
  const prochainObjectif = entier(brut.prochainObjectif, OBJECTIFS_ACTIFS);
  return {
    version: VERSION,
    pieces: grandNombre(brut.pieces),
    gainsPartie: grandNombre(brut.gainsPartie),
    ateliers: ouverts,
    transport: { ...navette(brut.transport, 'transport'), etage },
    quai: grandNombre(brut.quai),
    vente: navette(brut.vente, 'vente'),
    tempsJeu: nombre(brut.tempsJeu, 0),
    derniereVisite: nombre(brut.derniereVisite, 0),
    rechargeDoubler: nombre(brut.rechargeDoubler, 0),
    lingots: entier(brut.lingots, 0),
    boost: nombre(brut.boost, 0),
    rechargeBoost: nombre(brut.rechargeBoost, 0),
    capacitesLancees: entier(brut.capacitesLancees, 0),
    objectifs: objectifs(brut.objectifs, prochainObjectif),
    prochainObjectif,
    recrutementsTotal: entier(brut.recrutementsTotal, 0),
    etoiles: grandNombre(brut.etoiles),
    etoilesDepensees: grandNombre(brut.etoilesDepensees),
    prestiges: entier(brut.prestiges, 0),
    ameliorations: ameliorations(brut.ameliorations),
  };
}
