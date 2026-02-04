import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  glow?: 'purple' | 'teal' | 'none';
}

export const Card: React.FC<CardProps> = ({ children, className = '', glow = 'none', ...props }) => {
  const glowStyles = {
    purple: 'hover:shadow-glow-purple border-shellff-purple/30',
    teal: 'hover:shadow-glow-teal border-shellff-teal/30',
    none: 'border-shellff-gray'
  };

  return (
    <div className={`bg-shellff-surface border rounded-2xl p-6 transition-all duration-300 ${glowStyles[glow]} ${className}`} {...props}>
      {children}
    </div>
  );
};

export const BalanceCard: React.FC<{ type: 'S2E' | 'Purchase'; amount: string; currency: string; subAmount?: string }> = ({ type, amount, currency, subAmount }) => (
  <Card glow={type === 'S2E' ? 'teal' : 'purple'} className="relative overflow-hidden">
    <div className="absolute top-0 right-0 p-4 opacity-10">
      {type === 'S2E' ? (
        <svg width="64" height="64" viewBox="0 0 24 24" fill="currentColor" className="text-shellff-teal"><path d="M12 2L2 7l10 5 10-5-10-5zm0 9l2.5-1.25L12 8.5l-2.5 1.25L12 11zm0 2.5l-5-2.5-5 2.5L12 22l10-8.5-5-2.5-5 2.5z"/></svg>
      ) : (
        <svg width="64" height="64" viewBox="0 0 24 24" fill="currentColor" className="text-shellff-purple"><path d="M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h9c0-.55-.45-1-1-1s-1 .45-1 1-.45 1-1 1-1-.45-1-1 .45-1 1-1zm6-3h-2v2h2v-2zm0-3h-2v2h2v-2z"/></svg>
      )}
    </div>
    <div className="relative z-10">
      <div className="flex items-center gap-2 mb-2">
        <span className={`h-2 w-2 rounded-full ${type === 'S2E' ? 'bg-shellff-teal' : 'bg-shellff-purple'}`}></span>
        <h3 className="text-shellff-neutral text-sm font-medium uppercase tracking-wider">{type === 'S2E' ? 'Mining Wallet' : 'Purchases Wallet'}</h3>
      </div>
      <div className="mt-4">
        <p className="text-3xl font-display font-bold text-white">{amount} <span className={`text-base ${type === 'S2E' ? 'text-shellff-teal' : 'text-shellff-purple'}`}>{currency}</span></p>
        {subAmount && <p className="text-sm text-shellff-neutral mt-1">≈ {subAmount}</p>}
      </div>
    </div>
  </Card>
);