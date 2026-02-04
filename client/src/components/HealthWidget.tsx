
import React from 'react';
import { Activity, Server, AlertTriangle, CheckCircle } from 'lucide-react';

interface HealthWidgetProps {
  label: string;
  value: string | number;
  unit?: string;
  status: 'healthy' | 'warning' | 'critical';
  icon?: 'activity' | 'server' | 'alert';
}

export const HealthWidget: React.FC<HealthWidgetProps> = ({ label, value, unit, status, icon }) => {
  const statusColors = {
    healthy: 'bg-green-500/10 text-green-500 border-green-500/30',
    warning: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/30',
    critical: 'bg-red-500/10 text-red-500 border-red-500/30'
  };

  const Icons = {
    activity: Activity,
    server: Server,
    alert: AlertTriangle
  };

  const SelectedIcon = icon ? Icons[icon] : Activity;

  return (
    <div className={`p-4 rounded-xl border ${statusColors[status]} flex items-center justify-between`}>
      <div>
        <p className="text-xs font-medium uppercase tracking-wider opacity-80 mb-1">{label}</p>
        <h4 className="text-2xl font-bold font-mono">
          {value}
          {unit && <span className="text-sm font-normal ml-1 opacity-70">{unit}</span>}
        </h4>
      </div>
      <div className={`h-10 w-10 rounded-full flex items-center justify-center ${status === 'healthy' ? 'bg-green-500/20' : status === 'warning' ? 'bg-yellow-500/20' : 'bg-red-500/20'}`}>
        <SelectedIcon size={20} />
      </div>
    </div>
  );
};
