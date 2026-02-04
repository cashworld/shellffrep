import { backgroundSyncService } from './backgroundSyncService';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  prompt(): Promise<void>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let swRegistration: ServiceWorkerRegistration | null = null;

export const pwaService = {
  init: async () => {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/'
        });

        swRegistration = registration;
        console.log('[PWA] Service Worker registered:', registration.scope);

        registration.onupdatefound = () => {
          const installingWorker = registration.installing;
          if (installingWorker) {
            installingWorker.onstatechange = () => {
              if (installingWorker.state === 'installed') {
                if (navigator.serviceWorker.controller) {
                  console.log('[PWA] New content available, refresh to update');
                  pwaService.notifyUpdate();
                } else {
                  console.log('[PWA] Content cached for offline use');
                }
              }
            };
          }
        };

        navigator.serviceWorker.addEventListener('message', (event) => {
          if (event.data && event.data.type === 'SYNC_OFFLINE_ACTIONS') {
            backgroundSyncService.sync();
          }
        });

        if (navigator.onLine) {
          backgroundSyncService.sync();
        }

        window.addEventListener('online', () => {
          console.log('[PWA] Back online, syncing...');
          backgroundSyncService.sync();
        });

      } catch (error) {
        console.error('[PWA] Service Worker registration failed:', error);
      }
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e as BeforeInstallPromptEvent;
      console.log('[PWA] Install prompt captured');
    });

    window.addEventListener('appinstalled', () => {
      console.log('[PWA] App installed');
      deferredPrompt = null;
    });
  },

  canInstall: (): boolean => {
    return deferredPrompt !== null;
  },

  promptInstall: async (): Promise<boolean> => {
    if (!deferredPrompt) {
      console.log('[PWA] No install prompt available');
      return false;
    }

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log('[PWA] Install prompt outcome:', outcome);
    deferredPrompt = null;
    return outcome === 'accepted';
  },

  notifyUpdate: () => {
    const event = new CustomEvent('pwa-update-available');
    window.dispatchEvent(event);
  },

  applyUpdate: () => {
    if (swRegistration?.waiting) {
      swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    }
  },

  isInstalled: (): boolean => {
    return window.matchMedia('(display-mode: standalone)').matches ||
           (window.navigator as any).standalone === true;
  },

  isOnline: (): boolean => {
    return navigator.onLine;
  }
};
