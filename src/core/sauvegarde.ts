import { ATELIERS } from '../config/ateliers.ts';
import { CAVE } from '../config/affinage.ts';
import { AMELIORATIONS } from '../config/prestige.ts';
import { DEFIS, TYPES_DEFIS } from '../config/defis.ts';
import { OBJECTIFS_ACTIFS } from '../config/objectifs.ts';
import { REGIONS, type IdRegion } from '../config/regions.ts';
import type { Metier } from '../config/managers.ts';
import { nouvelAffinage, nouvelleCollection, nouveauPrestige, nouveauxBonus, nouvellesRegles, VERSION, type Etape, type Etat, type Navette, type Partie, type Phase, type Recrue } from './etat.ts';
import { PLACES, valeurDefi } from './defis.ts';
import { configManager } from './managers.ts';
import { ETAPES_TUTORIEL } from './tutoriel.ts';
import { Decimal } from './nombres.ts';

type Brut = Record<string, unknown>;

/** Une fonction par ancienne version : MIGRATIONS[1] transforme une sauvegarde v1 en v2. */
export const MIGRATIONS: Record<number, (brut: Brut) => Brut> = {
  1: versManagers,
  /** v2 → v3 : lingots, boosts et objectifs partent de zéro. */
  2: (brut) => ({ ...brut, ...nouveauxBonus() }),
  3: versPrestige,
  4: versRegions,
  /** v5 → v6 : le tutoriel n'est montré qu'à ceux qui n'ont encore rien vendu. */
  5: (brut) => ({ ...brut, tutoriel: brut.gainsPartie === '0' && brut.prestiges === 0 ? 0 : ETAPES_TUTORIEL }),
  /** v6 → v7 : chaque région a sa règle. Une étoile du Vallon rapporte 4 % au lieu de 10 % : on en donne 2,5 fois plus. */
  6: (brut) => {
    const ailleurs = objet(brut.ailleurs);
    const convertir = (p: Brut): Brut => ({ ...p, etoiles: new Decimal(String(p.etoiles)).mul(2.5).ceil().toString() });
    const converti = brut.region === 'vallon' ? convertir(brut)
      : { ...brut, ailleurs: ailleurs.vallon ? { ...ailleurs, vallon: convertir(objet(ailleurs.vallon)) } : ailleurs };
    return { ...converti, ...nouvellesRegles() };
  },
  /** v7 → v8 : aucun affinage encore. */
  7: (brut) => ({ ...brut, ...JSON.parse(JSON.stringify(nouvelAffinage())) }),
  /** v8 → v9 : les étiquettes des ateliers déjà assez hauts sont rangées au premier tick. */
  8: (brut) => ({ ...brut, ...nouvelleCollection() }),
};

/** Place de l'objectif « deuxième région », inséré dans la liste en v5. */
const OBJECTIF_INSERE = 26;

/** v4 → v5 : la fromagerie est au Vallon, et les objectifs d'après l'insertion reculent d'une place. */
function versRegions(brut: Brut): Brut {
  const decaler = (n: unknown) => (typeof n === 'number' && n >= OBJECTIF_INSERE ? n + 1 : n);
  return {
    ...brut, region: 'vallon', ailleurs: {}, prochainObjectif: decaler(brut.prochainObjectif),
    objectifs: Array.isArray(brut.objectifs) ? brut.objectifs.map(decaler) : brut.objectifs,
  };
}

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

/** Niveaux d'une boutique d'améliorations, dans l'ordre de sa configuration. */
function niveaux<Id extends string>(v: unknown, articles: readonly { id: Id; max: number }[]): Record<Id, number> {
  const brut = objet(v);
  return Object.fromEntries(articles.map(({ id, max }) => {
    const niveau = entier(brut[id] ?? 0, 0);
    if (niveau > max) throw new Error('Amélioration invalide');
    return [id, niveau];
  })) as Record<Id, number>;
}

/** Les objectifs affichés : trois numéros différents, tous déjà distribués. */
function objectifs(v: unknown, prochain: number): number[] {
  if (!Array.isArray(v) || v.length !== OBJECTIFS_ACTIFS) throw new Error('Objectifs invalides');
  const numeros = v.map((n) => entier(n, 0));
  if (new Set(numeros).size !== numeros.length || numeros.some((n) => n >= prochain)) throw new Error('Objectifs invalides');
  return numeros;
}

function collection(v: unknown): Etat['collection'] {
  const brut = objet(v);
  return Object.fromEntries(REGIONS.map(({ id }) => {
    const liste = brut[id];
    if (!Array.isArray(liste)) throw new Error('Collection invalide');
    const numeros = liste.map((n) => entier(n, 0));
    if (numeros.some((n, i) => n >= ATELIERS.length || (i > 0 && n <= numeros[i - 1]!))) throw new Error('Collection invalide');
    return [id, numeros];
  })) as unknown as Etat['collection'];
}

function defis(v: unknown): Etat['defis'] {
  const brut = objet(v);
  if (!Array.isArray(brut.liste) || ![0, PLACES].includes(brut.liste.length)) throw new Error('Défis invalides');
  const liste = brut.liste.map((d, place) => {
    const defi = objet(d);
    const type = TYPES_DEFIS.find((t) => t.type === defi.type)?.type;
    const fait = entier(defi.fait, 0);
    if (!type || fait > valeurDefi(type, place)) throw new Error('Défi invalide');
    return { type, fait, recupere: defi.recupere === true };
  });
  const tampons = entier(brut.tampons, 0);
  if (tampons >= DEFIS.tampons) throw new Error('Tampons invalides');
  return { jour: entier(brut.jour, 0), liste, tampons };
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

/** La fromagerie d'une région. */
function partie(brut: Brut): Partie {
  const ouverts = ateliers(brut.ateliers);
  const etage = entier(objet(brut.transport).etage, 1);
  if (etage > ouverts.length) throw new Error('Étage invalide');
  return {
    pieces: grandNombre(brut.pieces),
    gainsPartie: grandNombre(brut.gainsPartie),
    ateliers: ouverts,
    transport: { ...navette(brut.transport, 'transport'), etage },
    quai: grandNombre(brut.quai),
    vente: navette(brut.vente, 'vente'),
    etoiles: grandNombre(brut.etoiles),
  };
}

function idRegion(v: unknown): IdRegion {
  const region = REGIONS.find((r) => r.id === v);
  if (!region) throw new Error('Région inconnue');
  return region.id;
}

function ailleurs(v: unknown, affichee: IdRegion): Etat['ailleurs'] {
  const parties: Etat['ailleurs'] = {};
  for (const [cle, valeur] of Object.entries(objet(v))) {
    const id = idRegion(cle);
    if (id === affichee) throw new Error('Région en double');
    const brut = objet(valeur);
    parties[id] = { ...partie(brut), depuis: nombre(brut.depuis, 0) };
  }
  return parties;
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
  const region = idRegion(brut.region);
  const prochainObjectif = entier(brut.prochainObjectif, OBJECTIFS_ACTIFS);
  const tutoriel = entier(brut.tutoriel, 0);
  if (tutoriel > ETAPES_TUTORIEL) throw new Error('Tutoriel invalide');
  return {
    version: VERSION,
    region,
    ailleurs: ailleurs(brut.ailleurs, region),
    ...partie(brut),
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
    etoilesDepensees: grandNombre(brut.etoilesDepensees),
    prestiges: entier(brut.prestiges, 0),
    tutoriel,
    ameliorations: niveaux(brut.ameliorations, AMELIORATIONS),
    neige: entier(brut.neige, 0),
    eruption: nombre(brut.eruption, 0),
    rechargeEruption: nombre(brut.rechargeEruption, 0),
    affinages: entier(brut.affinages, 0),
    meules: grandNombre(brut.meules),
    meulesDepensees: grandNombre(brut.meulesDepensees),
    cave: niveaux(brut.cave, CAVE),
    collection: collection(brut.collection),
    defis: defis(brut.defis),
  };
}
