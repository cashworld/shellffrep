import React from 'react';
import { Search } from 'lucide-react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: 'search';
}

export const Input: React.FC<InputProps> = ({ label, icon, className = '', ...props }) => {
  return (
    <div className="w-full">
      {label && <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">{label}</label>}
      <div className="relative">
        {icon === 'search' && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-shellff-neutral">
            <Search size={18} />
          </div>
        )}
        <input 
          className={`w-full bg-shellff-surface border border-shellff-gray text-white rounded-xl 
            ${icon === 'search' ? 'pl-10 pr-4' : 'px-4'} py-3 
            focus:outline-none focus:border-shellff-teal focus:shadow-glow-teal transition-all placeholder-shellff-neutral/50 text-sm ${className}`}
          {...props}
        />
      </div>
    </div>
  );
};