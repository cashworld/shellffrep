
import React, { useState } from 'react';
import { User } from '../types';
import { ListenerSettings } from './settings/ListenerSettings';
import { StudioSettings } from './settings/StudioSettings';
import { ShopSettings } from './settings/ShopSettings';

interface SettingsProps {
  user: User;
  onUpdateUser: (user: User) => void;
  onLogout: () => void;
  onUpgradeToCreator?: () => void;
  onNavigate?: (view: any, params?: any) => void;
}

export const Settings: React.FC<SettingsProps> = ({ user, onUpdateUser, onLogout, onUpgradeToCreator, onNavigate }) => {
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  // Render based on current role context
  const renderContent = () => {
      if (user.role === 'creator') {
          return <StudioSettings user={user} onUpdateUser={onUpdateUser} onLogout={onLogout} showToast={showToast} />;
      }
      if (user.role === 'shop') {
          return <ShopSettings user={user} onUpdateUser={onUpdateUser} showToast={showToast} />;
      }
      // Default Listener
      return <ListenerSettings user={user} onUpdateUser={onUpdateUser} onLogout={onLogout} onUpgrade={onUpgradeToCreator || (() => {})} onNavigate={onNavigate} />;
  };

  return (
      <>
        {renderContent()}
        {message && (
            <div className={`fixed bottom-8 left-1/2 transform -translate-x-1/2 px-6 py-3 rounded-full shadow-2xl backdrop-blur-md border font-medium text-sm animate-slide-up z-50 ${message.type === 'success' ? 'bg-green-500/20 border-green-500 text-green-400' : 'bg-red-500/20 border-red-500 text-red-400'}`}>
                {message.text}
            </div>
        )}
      </>
  );
};
