/** Installation sur l'écran d'accueil et jeu hors ligne. Actif seulement dans la version publiée, en HTTPS. */

/** Événement propre à Chrome et à Samsung Internet, absent des types standard. */
interface InvitationInstallation extends Event {
  prompt: () => Promise<unknown>;
}

let invitation: InvitationInstallation | null = null;

export const installation = {
  get possible(): boolean { return invitation !== null; },
  /** Ouvre la fenêtre d'installation du navigateur. Elle ne peut servir qu'une fois. */
  async proposer(): Promise<void> {
    const courante = invitation;
    invitation = null;
    await courante?.prompt();
  },
};

export function preparerInstallation(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    invitation = e as InvitationInstallation;
  });
  window.addEventListener('appinstalled', () => { invitation = null; });
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').catch(() => { /* sans lui, le jeu marche en ligne */ });
  // Demande au navigateur de ne pas effacer la sauvegarde quand la place manque.
  void navigator.storage?.persist?.().catch(() => false);
}
