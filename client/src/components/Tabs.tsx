
import React from 'react';

interface TabItem {
  id: string;
  label: string;
}

interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className = '' }) => {
  return (
    <div className={`flex items-center border-b border-shellff-gray/50 overflow-x-auto whitespace-nowrap ${className}`}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`
              relative px-6 py-3 text-sm font-medium transition-colors shrink-0
              ${isActive ? 'text-shellff-purple' : 'text-shellff-neutral hover:text-white'}
            `}
          >
            {tab.label}
            {isActive && (
              <span className="absolute bottom-0 left-0 w-full h-0.5 bg-shellff-purple shadow-glow-purple rounded-t-full"></span>
            )}
          </button>
        );
      })}
    </div>
  );
};
