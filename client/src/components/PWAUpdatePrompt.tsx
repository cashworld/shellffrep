import { useState, useEffect } from 'react';
import { Button } from '@/components/Button';
import { pwaService } from '@/services/pwaService';
import { RefreshCw, X } from 'lucide-react';

export function PWAUpdatePrompt() {
  const [showUpdate, setShowUpdate] = useState(false);

  useEffect(() => {
    const handleUpdate = () => setShowUpdate(true);
    window.addEventListener('pwa-update-available', handleUpdate);
    return () => window.removeEventListener('pwa-update-available', handleUpdate);
  }, []);

  if (!showUpdate) return null;

  return (
    <div 
      className="fixed bottom-20 left-4 right-4 md:left-auto md:right-4 md:w-80 bg-card border rounded-lg shadow-lg p-4 z-50"
      data-testid="pwa-update-prompt"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-full bg-primary/10">
          <RefreshCw className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1">
          <h4 className="font-medium text-sm">Update Available</h4>
          <p className="text-xs text-muted-foreground mt-1">
            A new version of Shellff is available. Refresh to update.
          </p>
          <div className="flex gap-2 mt-3">
            <Button 
              size="sm"
              variant="primary"
              onClick={() => pwaService.applyUpdate()}
              data-testid="button-apply-update"
            >
              Update Now
            </Button>
            <Button 
              size="sm" 
              variant="ghost" 
              onClick={() => setShowUpdate(false)}
              data-testid="button-dismiss-update"
            >
              Later
            </Button>
          </div>
        </div>
        <button 
          onClick={() => setShowUpdate(false)}
          className="text-muted-foreground hover:text-foreground"
          data-testid="button-close-update"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
