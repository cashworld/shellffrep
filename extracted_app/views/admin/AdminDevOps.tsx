
import React from 'react';
import { Card } from '../../components/Card';
import { HealthWidget } from '../../components/HealthWidget';
import { GitCommit } from 'lucide-react';
import { SystemHealth, Deployment } from '../../types';
import { Button } from '../../components/Button';

interface AdminDevOpsProps {
    health: SystemHealth | null;
    deployments: Deployment[];
}

export const AdminDevOps: React.FC<AdminDevOpsProps> = ({ health, deployments }) => {
    return (
        <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <HealthWidget label="API Status" value={health?.status || 'Unknown'} status={health?.status === 'ok' ? 'healthy' : 'critical'} icon="server" />
                <HealthWidget label="Uptime" value={`${Math.floor((health?.uptime || 0) / 3600)}h`} status="healthy" icon="activity" />
                <HealthWidget label="Latency" value={health?.apiLatency || 0} unit="ms" status={health && health.apiLatency && health.apiLatency > 200 ? 'warning' : 'healthy'} icon="activity" />
                <HealthWidget label="Errors" value={health?.errorRate || 0} unit="%" status={health && health.errorRate && health.errorRate > 1 ? 'critical' : 'healthy'} icon="alert" />
            </div>

            <Card className="p-6">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2"><GitCommit size={20}/> Recent Deployments</h3>
                <div className="space-y-3">
                    {deployments.map(dep => (
                        <div key={dep.id} className="flex items-center justify-between p-3 bg-shellff-dark rounded-lg border border-shellff-gray">
                            <div className="flex items-center gap-3">
                                <div className={`h-2 w-2 rounded-full ${dep.status === 'success' ? 'bg-green-500' : dep.status === 'deploying' ? 'bg-blue-500 animate-pulse' : 'bg-red-500'}`}></div>
                                <div>
                                    <p className="font-mono text-sm text-white">{dep.version} <span className="text-shellff-neutral">({dep.commit})</span></p>
                                    <p className="text-xs text-shellff-neutral">{new Date(dep.timestamp).toLocaleString()} by {dep.deployedBy}</p>
                                </div>
                            </div>
                            {dep.status === 'success' && (
                                <Button size="sm" variant="danger" className="text-xs h-7 px-2">Rollback</Button>
                            )}
                        </div>
                    ))}
                </div>
            </Card>
        </div>
    );
};
