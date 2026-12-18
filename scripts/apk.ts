/**
 * Construit l'APK Android à partir de `dist/`, avec les seuls outils du SDK Android (sans Gradle).
 * Usage : npm run apk
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

const SDK = process.env.ANDROID_HOME ?? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk');
const PLATEFORME = join(SDK, 'platforms', 'android-35', 'android.jar');
const OUTILS = join(SDK, 'build-tools', '35.0.0');
/** Clé de test d'Android, propre à cet ordinateur. Une mise à jour doit être signée avec la même. */
const CLE = join(homedir(), '.android', 'debug.keystore');
const TRAVAIL = 'android/build';
const exe = process.platform === 'win32' ? '.exe' : '';

const lancer = (programme: string, ...options: string[]) => execFileSync(programme, options, { stdio: 'inherit' });
const java = (jar: string, ...options: string[]) => lancer('java', '-cp', join(OUTILS, 'lib', jar), ...options);

for (const fichier of [PLATEFORME, OUTILS, CLE, 'dist/index.html']) {
  if (!existsSync(fichier)) throw new Error(`Introuvable : ${fichier}`);
}
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const [majeur = 0, mineur = 0, correctif = 0] = version.split('.').map(Number);
const apk = `apk/fromagerie-${version}.apk`;

rmSync(TRAVAIL, { recursive: true, force: true });
for (const dossier of ['assets/jeu', 'res', 'classes', 'dex']) mkdirSync(join(TRAVAIL, dossier), { recursive: true });
mkdirSync('apk', { recursive: true });
// Le programme hors-ligne du site ne sert à rien ici : tout est déjà dans l'APK.
cpSync('dist', join(TRAVAIL, 'assets/jeu'), { recursive: true, filter: (f) => !f.endsWith('sw.js') });
cpSync('android/res', join(TRAVAIL, 'res'), { recursive: true });
cpSync('public/icones/pleine-512.png', join(TRAVAIL, 'res/drawable-nodpi/icone_pleine.png'));

lancer(join(OUTILS, `aapt2${exe}`), 'compile', '--dir', join(TRAVAIL, 'res'), '-o', join(TRAVAIL, 'res.zip'));
lancer(join(OUTILS, `aapt2${exe}`), 'link', '-I', PLATEFORME, '--manifest', 'android/AndroidManifest.xml',
  '--min-sdk-version', '28', '--target-sdk-version', '35',
  '--version-code', String(majeur * 10000 + mineur * 100 + correctif), '--version-name', version,
  '-o', join(TRAVAIL, 'brut.apk'), join(TRAVAIL, 'res.zip'));
lancer('javac', '-Xlint:-options', '-encoding', 'UTF-8', '--release', '11', '-cp', [PLATEFORME].join(delimiter),
  '-d', join(TRAVAIL, 'classes'), 'android/java/fr/fromagerie/jeu/JeuActivity.java');
const classes = join(TRAVAIL, 'classes/fr/fromagerie/jeu');
java('d8.jar', 'com.android.tools.r8.D8', '--release', '--min-api', '28', '--lib', PLATEFORME,
  '--output', join(TRAVAIL, 'dex'), ...readdirSync(classes).map((f) => join(classes, f)));
// Les fichiers du jeu passent par `jar` : sous Windows, aapt2 les rangerait avec des « \\ » illisibles pour Android.
lancer('jar', '--update', '--file', join(TRAVAIL, 'brut.apk'), '-C', join(TRAVAIL, 'dex'), 'classes.dex', '-C', TRAVAIL, 'assets');
const contenu = execFileSync('jar', ['--list', '--file', join(TRAVAIL, 'brut.apk')], { encoding: 'utf8' }).split(/\r?\n/);
if (!contenu.includes('assets/jeu/index.html')) throw new Error('Le jeu manque dans l’APK');
lancer(join(OUTILS, `zipalign${exe}`), '-f', '-P', '16', '4', join(TRAVAIL, 'brut.apk'), apk);
java('apksigner.jar', 'com.android.apksigner.ApkSignerTool', 'sign', '--ks', CLE, '--ks-pass', 'pass:android', apk);
java('apksigner.jar', 'com.android.apksigner.ApkSignerTool', 'verify', '--print-certs', apk);
console.log(`APK prêt : ${apk}`);
