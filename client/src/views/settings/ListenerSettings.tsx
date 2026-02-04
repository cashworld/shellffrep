
import React, { useState, useEffect } from 'react';
import { User, PatronConfig } from '../../types';
import { Button } from '../../components/Button';
import { apiClient } from '../../services/api';
import { User as UserIcon, Lock, CreditCard, Sliders, Camera, Copy, Check, UploadCloud, Award, Ghost, ChevronRight } from 'lucide-react';

// Sub-components
import { ProfileTab } from './ProfileTab';
import { PreferencesTab } from './PreferencesTab';
import { AccountTab } from './AccountTab';
import { PayoutsTab } from './PayoutsTab';
import { PatronageTab } from './PatronageTab';
import { IdentitiesTab } from './IdentitiesTab';

interface ListenerSettingsProps {
  user: User;
  onUpdateUser: (user: User) => void;
  onLogout: () => void;
  onUpgrade: () => void;
  onNavigate?: (view: string) => void;
}

export const ListenerSettings: React.FC<ListenerSettingsProps> = ({ user, onUpdateUser, onLogout, onUpgrade, onNavigate }) => {
  const [activeTab, setActiveTab] = useState('profile');
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  
  const [patronConfig, setPatronConfig] = useState<PatronConfig | null>(null);
  
  useEffect(() => {
    loadSettingsData();
  }, [user.id]);

  const loadSettingsData = async () => {
    try {
        const pConfig = await apiClient.get<PatronConfig>('/patronage/config').catch(() => null);
        setPatronConfig(pConfig || {
            enabled: true,
            pointThreshold: 3,
            cycleDurationDays: 30,
            gracePeriodHours: 24,
            pointWeights: { single: 1, album: 2, audiobook: 2, movie: 3 },
            adShieldTiers: [{ points: 3, skips: 10 }],
            ticketCashbackPercent: 10,
            earningModePenalty: 'ALL_REWARDS',
            globalDayPassPrice: 0.50,
            adGateEnabled: false,
            adGateDurationMinutes: 60
        });
    } catch (e) {
        console.error("Failed to load settings config", e);
    }
  };

  const showToast = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleCopySci = () => {
      if (user.sci) {
          navigator.clipboard.writeText(user.sci);
          showToast('success', 'SCI copied to clipboard');
      }
  };

  const canBecomeCreator = !user.availableRoles.includes('creator') && user.role !== 'admin' && user.role !== 'manager';
  
  // Ghost tab enabled for patrons
  const showGhostTab = user.patronage?.isActivePatron;

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in pb-20">
      
      {/* Identity Header Pattern */}
      <div className="bg-shellff-surface rounded-2xl p-6 md:p-8 border border-shellff-gray relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
              <UserIcon size={120} className="text-white"/>
          </div>
          
          <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-6">
              <div className="relative shrink-0 group cursor-pointer">
                  <div className="w-24 h-24 rounded-full border-2 border-shellff-gray p-1">
                      <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
                  </div>
                  <button className="absolute bottom-0 right-0 bg-shellff-dark p-2 rounded-full border border-shellff-gray text-shellff-neutral hover:text-white hover:border-shellff-purple transition-all shadow-lg">
                      <Camera size={16} />
                  </button>
              </div>
              
              <div className="flex-1 text-center md:text-left space-y-2">
                  <h2 className="text-3xl font-display font-bold text-white tracking-tight">{user.name}</h2>
                  
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-shellff-dark border border-shellff-gray text-shellff-neutral">
                          {user.role} Account
                      </span>
                      {user.kycStatus === 'verified' && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-green-500/10 border border-green-500/20 text-green-500 flex items-center gap-1">
                              <Check size={10} /> Verified
                          </span>
                      )}
                      {user.sci && (
                          <button 
                            onClick={handleCopySci}
                            className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-shellff-purple/10 border border-shellff-purple/20 text-shellff-purple hover:bg-shellff-purple/20 flex items-center gap-1 transition-colors"
                          >
                              {user.sci} <Copy size={10} />
                          </button>
                      )}
                  </div>
              </div>

              {/* Contextual Action */}
              {canBecomeCreator && (
                  <div className="shrink-0">
                      <Button onClick={onUpgrade} className="shadow-glow-purple bg-gradient-to-r from-shellff-purple to-indigo-600 border-none">
                          <UploadCloud size={16} className="mr-2"/> Activate Studio
                      </Button>
                  </div>
              )}
          </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex border-b border-shellff-gray overflow-x-auto scrollbar-hide">
          {[
              { id: 'profile', label: 'Profile', icon: UserIcon },
              { id: 'patronage', label: 'Rewards', icon: Award },
              ...(showGhostTab ? [{ id: 'identities', label: 'Identities', icon: Ghost }] : []),
              { id: 'preferences', label: 'Preferences', icon: Sliders },
              { id: 'account', label: 'Security', icon: Lock },
              { id: 'payouts', label: 'Payouts', icon: CreditCard },
          ].map(tab => (
              <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-colors border-b-2 whitespace-nowrap outline-none
                      ${activeTab === tab.id ? 'border-shellff-purple text-shellff-purple' : 'border-transparent text-shellff-neutral hover:text-white'}
                  `}
              >
                  <tab.icon size={16} />
                  {tab.label}
              </button>
          ))}
      </div>

      {/* Content Area */}
      <div className="min-h-[400px]">
          {activeTab === 'profile' && <ProfileTab user={user} onUpdateUser={onUpdateUser} showToast={showToast} />}
          {activeTab === 'patronage' && <PatronageTab user={user} config={patronConfig} onUpdateUser={onUpdateUser} showToast={showToast} onNavigate={onNavigate} />}
          {activeTab === 'identities' && <IdentitiesTab user={user} showToast={showToast} />}
          {activeTab === 'preferences' && <PreferencesTab user={user} onUpdateUser={onUpdateUser} showToast={showToast} />}
          {activeTab === 'account' && <AccountTab user={user} onUpdateUser={onUpdateUser} onLogout={onLogout} showToast={showToast} />}
          {activeTab === 'payouts' && <PayoutsTab user={user} showToast={showToast} />}
      </div>
      
      {message && (
        <div className={`fixed bottom-8 left-1/2 transform -translate-x-1/2 px-6 py-3 rounded-full shadow-2xl backdrop-blur-md border font-medium text-sm animate-slide-up z-50 ${message.type === 'success' ? 'bg-green-500/20 border-green-500 text-green-400' : 'bg-red-500/20 border-red-500 text-red-400'}`}>
            {message.text}
        </div>
      )}
    </div>
  );
};
