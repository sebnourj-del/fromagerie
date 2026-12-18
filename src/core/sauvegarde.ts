import { ATELIERS } from '../config/ateliers.ts';
import { VERSION, type Etat, type Navette, type Phase } from './etat.ts';
import { Decimal } from './nombres.ts';

type Brut = Record<string, unknown>;

/** Une fonction par ancienne version : MIGRATIONS[1] transforme une sauvegarde v1 en v2. */
export const MIGRATIONS: Record<number, (brut: Brut) => Brut> = {};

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

function etape(brut: Brut) {
  const niveau = nombre(brut.niveau, 1);
  if (!Number.isInteger(niveau)) throw new Error('Niveau invalide');
  return { niveau, automatique: brut.automatique === true, enMarche: brut.enMarche === true };
}

function navette(v: unknown): Navette {
  const brut = objet(v);
  const phases: Phase[] = ['repos', 'aller', 'chargement', 'retour'];
  const phase = phases.find((p) => p === brut.phase);
  if (!phase) throw new Error('Phase invalide');
  return {
    ...etape(brut), phase, reste: nombre(brut.reste, 0), duree: nombre(brut.duree, 0),
    charge: grandNombre(brut.charge),
  };
}

function ateliers(v: unknown): Etat['ateliers'] {
  if (!Array.isArray(v) || v.length < 1 || v.length > ATELIERS.length) throw new Error('Ateliers invalides');
  return v.map((a) => {
    const brut = objet(a);
    return { ...etape(brut), stock: grandNombre(brut.stock), progression: nombre(brut.progression, 0) };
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
  const etage = nombre(objet(brut.transport).etage, 1);
  if (!Number.isInteger(etage) || etage > ouverts.length) throw new Error('Étage invalide');
  return {
    version: VERSION,
    pieces: grandNombre(brut.pieces),
    gainsPartie: grandNombre(brut.gainsPartie),
    ateliers: ouverts,
    transport: { ...navette(brut.transport), etage },
    quai: grandNombre(brut.quai),
    vente: navette(brut.vente),
    tempsJeu: nombre(brut.tempsJeu, 0),
  };
}
