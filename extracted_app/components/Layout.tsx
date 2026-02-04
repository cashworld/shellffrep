
import React, { useState, useEffect, useRef } from 'react';
import { Home, Compass, Wallet, UploadCloud, Settings, LogOut, Bell, Shield, Download, WifiOff, Library, RefreshCw, Repeat, User as UserIcon, Megaphone, ChevronLeft, ChevronRight, Menu, ShoppingBag, X, Ticket, Bot, Zap, Activity, Briefcase, ChevronUp, Check } from 'lucide-react';
import { ViewState, User, Notification, FeatureFlags } from '../types';
import { Button } from './Button';
import { MOCK_NOTIFICATIONS } from '../constants';
import { NotificationDrawer } from './NotificationDrawer'; 
import { notificationService } from '../services/notificationService';
import { CortexChat } from './CortexChat';
import { CortexLogo } from './CortexLogo';

interface LayoutProps {
  children: React.ReactNode;
  currentView: ViewState;
  onNavigate: (view: ViewState) => void;
  user: User;
  isOnline?: boolean;
  installPrompt?: any;
  onInstall?: () => void;
  onLogout?: () => void;
  isSyncing?: boolean;
  onSwitchContext?: (role: 'listener' | 'creator' | 'shop') => void;
  onUpgradeToCreator?: () => void;
  featureFlags?: FeatureFlags;
}

export const Layout: React.FC<LayoutProps> = ({ 
  children, 
  currentView, 
  onNavigate, 
  user,
  isOnline = true,
  installPrompt,
  onInstall,
  onLogout,
  isSyncing = false,
  onSwitchContext,
  onUpgradeToCreator,
  featureFlags
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showCortex, setShowCortex] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>(MOCK_NOTIFICATIONS);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // Context Menu State
  const [showContextMenu, setShowContextMenu] = useState(false);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
          if (contextMenuRef.current && !contextMenuRef.current.contains(event.target as Node)) {
              setShowContextMenu(false);
          }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  useEffect(() => {
      const unsubscribe = notificationService.subscribe((newNotification) => {
          setNotifications(prev => [newNotification, ...prev]);
      });
      return () => unsubscribe();
  }, []);

  let navItems: { id: string; label: string; icon: any }[] = [];
  const role = user?.role || 'listener';

  // --- STRICT ISOLATION FOR MANAGER ---
  if (role === 'manager') {
      navItems = [
          { id: 'manager_console', label: 'Console', icon: Briefcase }
      ];
  } else if (role === 'creator') {
      navItems = [
          { id: 'upload', label: 'Studio', icon: UploadCloud },
          { id: 'ad_manager', label: 'Ad Studio', icon: Megaphone },
          { id: 'wallet', label: 'Wallet', icon: Wallet },
      ];
      
      if (featureFlags?.feed) {
          navItems.push({ id: 'feed', label: 'Feed', icon: Activity });
      }

      navItems.push({ id: 'settings', label: 'Settings', icon: Settings });
  } else if (role === 'shop') {
      // Shop Context
      navItems = [
          { id: 'shop', label: 'Shop Portal', icon: ShoppingBag },
          { id: 'ad_manager', label: 'Ad Studio', icon: Megaphone },
          { id: 'wallet', label: 'Wallet', icon: Wallet },
          { id: 'settings', label: 'Settings', icon: Settings },
      ];
  } else {
      // Listener Context
      navItems = [
          { id: 'dashboard', label: 'Dashboard', icon: Home },
          { id: 'discover', label: 'Discover', icon: Compass },
      ];
      
      // Move My Shellff (Library) here, before Feed
      navItems.push({ id: 'library', label: 'My Shellff', icon: Library });

      if (featureFlags?.feed) {
          navItems.push({ id: 'feed', label: 'Feed', icon: Activity });
      }
      
      if (featureFlags?.market) {
          navItems.push({ id: 'market', label: 'Market', icon: Zap });
      }
      
      if (featureFlags === undefined || featureFlags.events) {
          navItems.push({ id: 'events', label: 'Live Arena', icon: Ticket });
      }

      navItems.push({ id: 'wallet', label: 'Wallet', icon: Wallet });
      navItems.push({ id: 'settings', label: 'Settings', icon: Settings });

      if (role === 'admin') {
          navItems.push({ id: 'admin', label: 'Admin', icon: Shield });
      }
  }

  const unreadCount = notifications.filter(n => !n.read).length;
  const handleMarkAllRead = () => setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  
  // Role Switching Logic
  const availableRoles = user?.availableRoles || ['listener'];
  const showSwitchOption = availableRoles.length > 1;
  const canUpgrade = !availableRoles.includes('creator') && role !== 'manager' && role !== 'admin';

  return (
    <div className="flex h-screen bg-shellff-dark overflow-hidden">
      <div className={`fixed inset-0 z-[100] transform transition-transform duration-300 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} md:hidden`}>
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)}></div>
          <div className="relative bg-shellff-dark w-64 h-full shadow-2xl flex flex-col border-r border-shellff-gray">
              <div className="p-6 flex justify-between items-center border-b border-shellff-gray">
                  <h1 className="text-xl font-display font-bold text-white">Shellff</h1>
                  <button onClick={() => setIsMobileMenuOpen(false)} className="text-shellff-neutral hover:text-white focus:outline-none"><X size={24} /></button>
              </div>
              <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
                  {navItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentView === item.id;
                      return (
                          <button key={item.id} onClick={() => { onNavigate(item.id as ViewState); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm focus:outline-none ${isActive ? 'bg-shellff-purple/10 text-shellff-purple border border-shellff-purple/20' : 'text-shellff-neutral hover:bg-shellff-surface hover:text-white'}`}>
                              <Icon size={20} /><span>{item.label}</span>
                          </button>
                      );
                  })}
              </nav>
              <div className="p-4 border-t border-shellff-gray">
                  <button onClick={onLogout} className="flex items-center gap-2 text-red-500 hover:text-white transition-colors focus:outline-none"><LogOut size={18} /> Log Out</button>
              </div>
          </div>
      </div>

      <aside className={`bg-shellff-dark border-r border-shellff-gray flex flex-col hidden md:flex pb-28 transition-all duration-300 ease-in-out relative ${isSidebarCollapsed ? 'w-20' : 'w-64'}`}>
        <button onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)} className="absolute -right-3 top-8 bg-shellff-gray text-shellff-neutral rounded-full p-1 border border-shellff-dark hover:text-white transition-colors z-20 hidden md:flex shadow-lg focus:outline-none">{isSidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}</button>
        <div className={`p-6 flex items-center ${isSidebarCollapsed ? 'justify-center' : ''}`}>
            {isSidebarCollapsed ? <div className="w-8 h-8 rounded bg-gradient-to-br from-shellff-purple to-shellff-teal flex items-center justify-center font-bold text-black text-xs">SH</div> : <div><h1 className="text-2xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-shellff-purple to-shellff-teal">Shellff</h1><p className="text-xs text-shellff-neutral tracking-widest mt-1">DECENTRALIZED</p></div>}
        </div>
        
        <nav className="flex-1 px-3 py-4 space-y-2 overflow-y-auto custom-scrollbar">
            {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentView === item.id;
                return (
                    <button key={item.id} onClick={() => onNavigate(item.id as ViewState)} className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all font-medium text-sm group relative focus:outline-none ${isActive ? 'bg-shellff-purple/10 text-shellff-purple border border-shellff-purple/20' : 'text-shellff-neutral hover:bg-shellff-surface hover:text-white'} ${isSidebarCollapsed ? 'justify-center' : ''}`} title={isSidebarCollapsed ? item.label : ''}>
                        <Icon size={20} className="shrink-0" />{!isSidebarCollapsed && <span>{item.label}</span>}{isSidebarCollapsed && isActive && <div className="absolute left-0 top-2 bottom-2 w-1 bg-shellff-purple rounded-r-full"></div>}
                    </button>
                );
            })}
        </nav>

        {/* Unified User Context Switcher */}
        <div className="p-4 border-t border-shellff-gray mt-auto bg-shellff-dark relative" ref={contextMenuRef}>
             {/* Context Menu Popup */}
             {showContextMenu && !isSidebarCollapsed && (
                 <div className="absolute bottom-full left-4 right-4 mb-2 bg-shellff-surface border border-shellff-gray rounded-xl shadow-2xl overflow-hidden animate-slide-up z-50">
                     <div className="p-2 border-b border-shellff-gray bg-shellff-dark">
                         <p className="text-[10px] text-shellff-neutral uppercase font-bold px-2">Switch Context</p>
                     </div>
                     {availableRoles.map(r => (
                         <button 
                            key={r} 
                            onClick={() => { onSwitchContext?.(r as any); setShowContextMenu(false); }}
                            className={`w-full text-left px-4 py-3 text-sm flex items-center gap-2 hover:bg-white/5 transition-colors ${role === r ? 'text-shellff-teal font-bold' : 'text-white'}`}
                         >
                             {r === 'creator' ? <UploadCloud size={16}/> : r === 'shop' ? <ShoppingBag size={16}/> : <Home size={16}/>}
                             {r.charAt(0).toUpperCase() + r.slice(1)} Mode
                             {role === r && <Check size={14} className="ml-auto"/>}
                         </button>
                     ))}
                     {canUpgrade && (
                         <button 
                            onClick={() => { onUpgradeToCreator?.(); setShowContextMenu(false); }}
                            className="w-full text-left px-4 py-3 text-sm text-shellff-purple hover:bg-shellff-purple/10 transition-colors border-t border-shellff-gray flex items-center gap-2 font-bold"
                         >
                             <UploadCloud size={16}/> Become a Creator
                         </button>
                     )}
                 </div>
             )}

             <div 
                className={`bg-shellff-surface p-2 rounded-xl flex items-center cursor-pointer hover:bg-white/5 transition-colors group relative ${isSidebarCollapsed ? 'justify-center' : 'gap-3 px-3'}`} 
                onClick={() => {
                    if (isSidebarCollapsed) role !== 'manager' && onNavigate('settings');
                    else setShowContextMenu(!showContextMenu);
                }}
             >
                 <img src={user?.avatar || 'https://ui-avatars.com/api/?name=User'} alt="User" className="h-8 w-8 rounded-full border border-shellff-purple shrink-0" />
                 {!isSidebarCollapsed && (
                     <div className="flex-1 min-w-0">
                         <p className="text-sm font-medium text-white truncate group-hover:text-shellff-teal transition-colors">{user?.name || 'Guest'}</p>
                         <p className="text-xs text-shellff-neutral truncate capitalize flex items-center gap-1">
                             {role} {availableRoles.length > 1 && <ChevronUp size={10}/>}
                         </p>
                     </div>
                 )}
             </div>
             
             {/* Logout is separate now to avoid cluttering context menu, or inside settings for cleanliness. Keeping simple button here for ease. */}
             {!isSidebarCollapsed && (
                  <button onClick={(e) => { e.stopPropagation(); onLogout && onLogout(); }} className="w-full flex items-center justify-center gap-2 mt-2 px-3 py-2 text-xs text-red-500 hover:text-white transition-colors focus:outline-none">
                      <LogOut size={12} /> Log Out
                  </button>
             )}
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-full relative overflow-hidden">
        <header className="h-16 border-b border-shellff-gray flex items-center justify-between px-4 md:px-8 bg-shellff-dark/95 backdrop-blur z-40 transition-colors relative">
             <div className="flex items-center gap-4"><button className="md:hidden text-shellff-neutral hover:text-white focus:outline-none" onClick={() => setIsMobileMenuOpen(true)}><Menu size={24} /></button><div className="md:hidden font-display font-bold text-shellff-purple text-lg">Shellff</div></div>
             <div className="flex-1 md:block hidden ml-4">{!isOnline ? <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-red-500/10 border border-red-500 rounded-full"><WifiOff size={16} className="text-red-500" /><span className="text-sm font-bold text-red-500">Offline Mode</span></div> : isSyncing ? <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-shellff-teal/10 border border-shellff-teal rounded-full animate-pulse"><RefreshCw size={16} className="text-shellff-teal animate-spin" /><span className="text-sm font-bold text-shellff-teal">Syncing...</span></div> : null}</div>
             <div className="flex items-center gap-3">
                 <button onClick={() => setShowCortex(!showCortex)} className={`p-2 transition-all rounded-full border focus:outline-none ${showCortex ? 'bg-shellff-purple border-shellff-purple text-white shadow-glow-purple scale-110' : 'bg-shellff-surface border-shellff-gray text-shellff-neutral hover:text-white hover:border-shellff-purple'}`} title="Shellff Cortex">
                    <CortexLogo size={20}/>
                 </button>
                 
                 <div className="relative">
                    <button onClick={() => setShowNotifications(true)} className={`relative p-2 transition-colors focus:outline-none ${showNotifications ? 'text-white' : 'text-shellff-neutral hover:text-white'} ${unreadCount > 0 ? 'animate-bounce-subtle' : ''}`}>
                        <Bell size={20} />
                        {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 h-2 w-2 bg-[#00F5D4] rounded-full shadow-glow-teal"></span>}
                    </button>
                 </div>
                 
                 <div className="md:hidden" onClick={() => role !== 'manager' && onNavigate('settings')}><img src={user?.avatar || 'https://ui-avatars.com/api/?name=User'} className="h-8 w-8 rounded-full border border-shellff-purple" /></div>
             </div>
        </header>

        <div id="main-content" className="flex-1 overflow-y-auto overflow-x-hidden pb-28 custom-scrollbar p-4 md:p-8">{children}</div>
        
        <CortexChat isOpen={showCortex} onClose={() => setShowCortex(false)} />
        
        <NotificationDrawer 
            isOpen={showNotifications} 
            onClose={() => setShowNotifications(false)} 
            notifications={notifications}
            onMarkAllRead={handleMarkAllRead}
            onNavigate={(view, params) => onNavigate(view, params)}
        />
      </main>
    </div>
  );
};
