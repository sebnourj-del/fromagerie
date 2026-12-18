# Idle Fromagerie Tycoon

Petit jeu de fromagerie en solo, sans compte, sans pub et sans achat. La partie est enregistrée dans le navigateur de l'appareil.

## Commandes

| Commande | Rôle |
|---|---|
| `npm install` | Installer les outils (une fois) |
| `npm run dev` | Jouer sur l'ordinateur |
| `npm run dev -- --host` | Jouer aussi depuis un téléphone sur le même Wi-Fi |
| `npm test` | Tester les formules |
| `npm run simulate` | Mesurer la durée des parties |
| `npm run simulate -- campagne` | Simuler une partie complète, affinages compris |
| `npm run simulate -- tranquille` | La même, par un joueur moyen qui garde ses lingots |
| `npm run build` | Construire la version finale dans `dist/` |
| `npm run preview` | Essayer cette version finale |
| `npm run apk` | Construire l'application Android dans `apk/` |

## Jouer sur le téléphone, en Wi-Fi

1. Lance `npm run dev -- --host` et laisse la fenêtre ouverte.
2. Si Windows le demande, autorise Node.js sur les réseaux privés.
3. Ouvre dans le téléphone l'adresse « Network » affichée, du type `http://192.168.1.20:5173/`.

Dans ce mode, ni installation ni hors-ligne : les navigateurs les réservent aux adresses HTTPS.

## Publier sur GitHub Pages

1. Crée un dépôt vide sur github.com. Avec un compte gratuit, Pages demande un dépôt public : le code sera visible de tous.
2. Dans le dépôt : Settings → Pages → Source → **GitHub Actions**.
3. Dans ce dossier, avec ton nom de compte et de dépôt :
   `git remote add origin https://github.com/COMPTE/DEPOT.git`, puis `git push -u origin main`.
4. Suis la publication dans l'onglet Actions. Le jeu sera à l'adresse `https://COMPTE.github.io/DEPOT/`.

Chaque `git push` suivant teste le jeu puis le met à jour. Le joueur reçoit la nouvelle version à l'ouverture suivante.

## Installer sur l'écran d'accueil

- **Android** (Chrome ou Samsung Internet) : Réglages du jeu → « Installer le jeu », ou menu du navigateur → « Ajouter à l'écran d'accueil ».
- **iPhone** (Safari) : Partager → « Sur l'écran d'accueil ».

Le jeu marche ensuite sans connexion. Pour passer d'une adresse à une autre, copie ta partie dans les réglages : chaque adresse a sa propre sauvegarde.

## Application Android (APK)

`npm run apk` demande Java 17 et le SDK Android (plateforme 35, build-tools 35.0.0). Tout le jeu est dans le fichier, qui ne demande pas l'accès à Internet.

- Avant une nouvelle version, augmente `version` dans `package.json`.
- L'APK est signé avec la clé de test `.android/debug.keystore` de ton dossier utilisateur. Garde une copie de cette clé : sans elle, une mise à jour ne s'installe pas par-dessus l'ancienne version.
- Cette clé ne convient pas au Play Store.

## Où changer quoi

- `src/config/` : tous les chiffres du jeu
- `src/core/` : les règles, sans affichage
- `src/ui/` : l'affichage, les dessins et les sons
- `android/` : l'enveloppe de l'application Android
