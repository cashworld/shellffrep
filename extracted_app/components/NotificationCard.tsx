import React from 'react';
import { Bell, CheckCircle, AlertTriangle, Info } from 'lucide-react';
import { Notification } from '../types';

interface NotificationCardProps {
  notification: Notification;
  onClick?: () => void;
}

export const NotificationCard: React.FC<NotificationCardProps> = ({ notification, onClick }) => {
  const icons = {
    info: <Info size={18} className="text-shellff-teal" />,
    success: <CheckCircle size={18} className="text-green-400" />,
    warning: <AlertTriangle size={18} className="text-yellow-400" />,
    alert: <Bell size={18} className="text-shellff-purple" />,
  };

  return (
    <div 
      onClick={onClick}
      className={`p-4 rounded-xl border mb-3 transition-all cursor-pointer relative overflow-hidden group
        ${notification.read ? 'bg-shellff-surface border-transparent opacity-70' : 'bg-shellff-surface border-shellff-purple/30 shadow-glow-purple'}
        hover:opacity-100 hover:bg-shellff-gray
      `}
    >
      <div className="flex gap-3">
        <div className={`mt-0.5 shrink-0 ${notification.read ? 'opacity-50' : 'opacity-100'}`}>
          {icons[notification.type]}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start">
            <h4 className={`text-sm font-medium font-display ${notification.read ? 'text-shellff-neutral' : 'text-white'}`}>
              {notification.title}
            </h4>
            <span className="text-xs text-shellff-neutral/60 ml-2 whitespace-nowrap">{notification.timestamp}</span>
          </div>
          <p className="text-xs text-shellff-neutral mt-1 leading-relaxed">
            {notification.message}
          </p>
        </div>
      </div>
      {!notification.read && (
        <div className="absolute top-4 right-4 h-2 w-2 bg-shellff-purple rounded-full shadow-glow-purple"></div>
      )}
    </div>
  );
};