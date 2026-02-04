import { useState, useEffect } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      setTimeout(() => setShowReconnected(false), 3000);
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline && !showReconnected) return null;

  return (
    <div 
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full shadow-lg flex items-center gap-2 text-sm font-medium transition-all ${
        isOnline 
          ? 'bg-green-500/90 text-white' 
          : 'bg-yellow-500/90 text-black'
      }`}
      data-testid="offline-indicator"
    >
      {isOnline ? (
        <>
          <Wifi className="h-4 w-4" />
          <span>Back Online</span>
        </>
      ) : (
        <>
          <WifiOff className="h-4 w-4" />
          <span>You're Offline</span>
        </>
      )}
    </div>
  );
}
