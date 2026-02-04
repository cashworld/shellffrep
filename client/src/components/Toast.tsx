
import React, { useEffect, useState } from 'react';
import { X, CheckCircle, AlertTriangle, Info, Bell } from 'lucide-react';
import { Notification } from '../types';

interface ToastProps {
  notification: Notification;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ notification, onClose }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Slight delay to allow enter animation
    setTimeout(() => setVisible(true), 10);
    
    // Auto close
    const timer = setTimeout(() => {
        setVisible(false);
        setTimeout(onClose, 300); // Wait for exit animation
    }, 5000);

    return () => clearTimeout(timer);
  }, [onClose]);

  const icons = {
    info: <Info size={20} className="text-shellff-teal" />,
    success: <CheckCircle size={20} className="text-green-400" />,
    warning: <AlertTriangle size={20} className="text-yellow-400" />,
    alert: <Bell size={20} className="text-shellff-purple" />,
  };

  const bgColors = {
    info: 'bg-shellff-surface border-shellff-teal/30 shadow-glow-teal',
    success: 'bg-shellff-surface border-green-500/30',
    warning: 'bg-shellff-surface border-yellow-500/30',
    alert: 'bg-shellff-surface border-shellff-purple/30 shadow-glow-purple',
  };

  return (
    <div 
      className={`fixed top-20 right-4 md:right-8 z-50 max-w-sm w-full transition-all duration-300 transform 
        ${visible ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0'}
      `}
    >
        <div className={`p-4 rounded-xl border shadow-2xl flex gap-3 backdrop-blur-md ${bgColors[notification.type]}`}>
            <div className="shrink-0 pt-0.5">{icons[notification.type]}</div>
            <div className="flex-1 min-w-0">
                <h4 className="text-sm font-bold text-white">{notification.title}</h4>
                <p className="text-xs text-shellff-neutral mt-1 leading-relaxed">{notification.message}</p>
            </div>
            <button 
                onClick={() => { setVisible(false); setTimeout(onClose, 300); }}
                className="shrink-0 text-shellff-neutral hover:text-white transition-colors self-start"
            >
                <X size={16} />
            </button>
        </div>
    </div>
  );
};
