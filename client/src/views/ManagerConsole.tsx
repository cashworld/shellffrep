
import React, { useState, useEffect } from 'react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Modal } from '../components/Modal';
import { UploadField } from '../components/UploadField';
import { Venture, TerritoryPool, VentureReport } from '../types';
import { apiClient } from '../services/api';
import { adminService } from '../services/adminService';
import { Briefcase, DollarSign, PieChart, Users, Globe, ArrowRight, FileText, CheckCircle, Download, Lock, User as UserIcon } from 'lucide-react';
import { exportToCSV } from '../services/exportService';
import { userService } from '../services/userService';

export const ManagerConsole: React.FC = () => {
    const [ventures, setVentures] = useState<Venture[]>([]);
    const [pools, setPools] = useState<TerritoryPool[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    
    // Injection Modal
    const [selectedVenture, setSelectedVenture] = useState<Venture | null>(null);
    const [injectionForm, setInjectionForm] = useState({
        grossAmount: '',
        currency: 'USD',
        source: '',
        description: '',
        proofFile: null as File | null
    });
    const [isProcessing, setIsProcessing] = useState(false);

    // Report Modal
    const [reportVenture, setReportVenture] = useState<Venture | null>(null);
    const [reportData, setReportData] = useState<VentureReport | null>(null);
    const [isLoadingReport, setIsLoadingReport] = useState(false);

    // Account Modal (Password)
    const [showAccountModal, setShowAccountModal] = useState(false);
    const [passwordForm, setPasswordForm] = useState({ current: '', new: '', confirm: '' });
    const [isSavingPassword, setIsSavingPassword] = useState(false);

    useEffect(() => {
        loadManagedVentures();
    }, []);

    const loadManagedVentures = async () => {
        setIsLoading(true);
        try {
            // New endpoint to get ventures where user is manager
            const [vList, pList] = await Promise.all([
                apiClient.get<Venture[]>('/market/ventures/managed'),
                adminService.getRevenuePools()
            ]);
            setVentures(vList || []);
            setPools(pList || []);
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleInject = async () => {
        if (!selectedVenture || !injectionForm.grossAmount || !injectionForm.source) return;
        setIsProcessing(true);
        try {
            await apiClient.post('/market/manager/inject', {
                ventureId: selectedVenture.id,
                grossAmount: parseFloat(injectionForm.grossAmount),
                currency: injectionForm.currency,
                source: injectionForm.source,
                description: injectionForm.description
            });

            alert("Revenue injected successfully! Investors have been credited.");
            setSelectedVenture(null);
            setInjectionForm({ grossAmount: '', currency: 'USD', source: '', description: '', proofFile: null });
            loadManagedVentures();
        } catch (e: any) {
            alert(e.message || "Injection failed.");
        } finally {
            setIsProcessing(false);
        }
    };

    const handleViewReports = async (venture: Venture) => {
        setReportVenture(venture);
        setIsLoadingReport(true);
        try {
            const report = await apiClient.get<VentureReport>(`/market/ventures/${venture.id}/report`);
            setReportData(report);
        } catch (e) {
            console.error(e);
            setReportData(null);
        } finally {
            setIsLoadingReport(false);
        }
    };

    const handleExportReport = () => {
        if (reportData && reportVenture && reportData.transactionHistory) {
            exportToCSV(reportData.transactionHistory, `Venture_${reportVenture.title}_Report`);
        }
    };

    const handleChangePassword = async () => {
        if (!passwordForm.current || !passwordForm.new) return alert("Fill all fields");
        if (passwordForm.new !== passwordForm.confirm) return alert("Passwords do not match");
        
        setIsSavingPassword(true);
        try {
            await userService.changePassword(passwordForm.current, passwordForm.new);
            alert("Password updated successfully.");
            setShowAccountModal(false);
            setPasswordForm({ current: '', new: '', confirm: '' });
        } catch (e: any) {
            alert(e.message || "Failed to change password");
        } finally {
            setIsSavingPassword(false);
        }
    };

    const calculateSplits = () => {
        const gross = parseFloat(injectionForm.grossAmount || '0');
        if (gross <= 0) return null;
        
        const divertPct = selectedVenture?.yieldDivertPercent || 20;
        const investorShare = gross * (divertPct / 100);
        const creatorShare = gross - investorShare;
        
        return { investorShare, creatorShare, divertPct };
    };

    const splits = calculateSplits();

    return (
        <div className="space-y-8 animate-fade-in pb-20 max-w-6xl mx-auto">
            <div className="bg-shellff-surface p-6 rounded-2xl border border-shellff-gray flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-display font-bold text-white flex items-center gap-3">
                        <Briefcase className="text-blue-500" size={32} /> Project Manager Console
                    </h2>
                    <p className="text-shellff-neutral mt-1">Manage external revenue streams and investor relations.</p>
                </div>
                <div className="flex gap-4 items-center">
                    <div className="text-right hidden md:block">
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest">Active Projects</p>
                        <p className="text-3xl font-bold text-white">{ventures.length}</p>
                    </div>
                    <Button variant="secondary" onClick={() => setShowAccountModal(true)}>
                        <UserIcon size={16} className="mr-2"/> My Account
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6">
                {ventures.map(venture => (
                    <Card key={venture.id} className="p-0 overflow-hidden border-shellff-gray hover:border-blue-500 transition-colors group">
                        <div className="flex flex-col md:flex-row">
                            <div className="w-full md:w-64 h-48 md:h-auto relative">
                                <img src={venture.coverArt} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-all"/>
                                <div className="absolute top-4 left-4">
                                    <span className="bg-blue-600 text-white text-xs font-bold px-3 py-1 rounded-full border border-blue-400 shadow-lg">
                                        Managed
                                    </span>
                                </div>
                            </div>
                            
                            <div className="flex-1 p-6 flex flex-col justify-between">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h3 className="text-2xl font-bold text-white">{venture.title}</h3>
                                        <p className="text-sm text-shellff-neutral">{venture.creatorName} • {venture.type}</p>
                                    </div>
                                    <div className="text-right">
                                        <div className="flex items-center justify-end gap-2 text-shellff-teal mb-1">
                                            <Users size={16}/> <span className="font-bold">{venture.keysSold} Nodes</span>
                                        </div>
                                        <p className="text-xs text-shellff-neutral">Total Distributed: ${(venture.totalYieldInjected || 0).toLocaleString()}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-4 my-6 bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                                    <div>
                                        <p className="text-[10px] text-shellff-neutral uppercase tracking-widest">Investor Share</p>
                                        <p className="text-lg font-mono font-bold text-white">{venture.yieldDivertPercent}%</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-shellff-neutral uppercase tracking-widest">Total Raised</p>
                                        <p className="text-lg font-mono font-bold text-white">${(venture.keysSold * venture.keyPrice).toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-shellff-neutral uppercase tracking-widest">Status</p>
                                        <p className={`text-lg font-bold uppercase ${venture.status === 'ACTIVE' ? 'text-green-500' : 'text-yellow-500'}`}>{venture.status}</p>
                                    </div>
                                </div>

                                <div className="flex justify-end gap-3">
                                    <Button variant="secondary" onClick={() => handleViewReports(venture)}>
                                        <FileText size={16} className="mr-2"/> View Reports
                                    </Button>
                                    <Button className="bg-blue-600 border-none hover:bg-blue-700 shadow-lg" onClick={() => setSelectedVenture(venture)}>
                                        <DollarSign size={18} className="mr-2"/> Inject Revenue
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </Card>
                ))}

                {ventures.length === 0 && !isLoading && (
                    <div className="p-20 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-2xl">
                        <Briefcase size={48} className="mx-auto mb-4 opacity-20"/>
                        <p className="text-lg font-medium text-white">No projects assigned.</p>
                        <p className="text-sm">Contact an Administrator to get assigned as a Project Manager.</p>
                    </div>
                )}
            </div>

            {/* INJECTION MODAL */}
            <Modal isOpen={!!selectedVenture} onClose={() => setSelectedVenture(null)} title="Inject External Revenue">
                <div className="space-y-6">
                    <div className="bg-blue-900/20 border border-blue-500/30 p-4 rounded-xl flex gap-4 items-center">
                        <div className="p-3 bg-blue-500 text-white rounded-full">
                            <PieChart size={24} />
                        </div>
                        <div>
                            <h4 className="text-white font-bold">{selectedVenture?.title}</h4>
                            <p className="text-xs text-shellff-neutral">
                                You are reporting gross revenue. The system will automatically calculate the {selectedVenture?.yieldDivertPercent}% split for investors.
                            </p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="grid grid-cols-3 gap-4">
                            <div className="col-span-2">
                                <Input 
                                    label="Gross Revenue Amount" 
                                    type="number" 
                                    placeholder="0.00" 
                                    value={injectionForm.grossAmount} 
                                    onChange={e => setInjectionForm({...injectionForm, grossAmount: e.target.value})} 
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Currency</label>
                                <select 
                                    className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-3 py-3 text-white focus:border-blue-500 outline-none"
                                    value={injectionForm.currency}
                                    onChange={e => setInjectionForm({...injectionForm, currency: e.target.value})}
                                >
                                    <option value="USD">USD</option>
                                    <option value="NGN">NGN</option>
                                    <option value="GBP">GBP</option>
                                    <option value="EUR">EUR</option>
                                </select>
                            </div>
                        </div>

                        <Input 
                            label="Revenue Source" 
                            placeholder="e.g. Spotify Q3 2024, Physical Merch Sales, Licensing Deal" 
                            value={injectionForm.source} 
                            onChange={e => setInjectionForm({...injectionForm, source: e.target.value})} 
                        />
                        
                        <Input 
                            label="Description / Memo (Optional)" 
                            value={injectionForm.description} 
                            onChange={e => setInjectionForm({...injectionForm, description: e.target.value})} 
                        />

                        <UploadField 
                            label="Proof of Revenue (PDF/Image) - Optional" 
                            accept=".pdf,image/*" 
                            type="image" 
                            onChange={(f) => setInjectionForm({...injectionForm, proofFile: f})} 
                        />
                    </div>

                    {splits && (
                        <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray space-y-2">
                            <p className="text-xs font-bold text-shellff-neutral uppercase tracking-widest mb-2">Distribution Preview</p>
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-shellff-teal flex items-center gap-2"><Users size={14}/> Investors ({splits.divertPct}%)</span>
                                <span className="font-bold text-white">{splits.investorShare.toLocaleString()} {injectionForm.currency}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm opacity-60">
                                <span className="text-shellff-neutral flex items-center gap-2"><CheckCircle size={14}/> Creator/Label ({100 - splits.divertPct}%)</span>
                                <span className="font-mono">{splits.creatorShare.toLocaleString()} {injectionForm.currency}</span>
                            </div>
                        </div>
                    )}

                    <Button 
                        onClick={handleInject} 
                        isLoading={isProcessing} 
                        className="w-full h-12 bg-blue-600 hover:bg-blue-700 border-none shadow-lg font-bold uppercase tracking-widest"
                        disabled={!injectionForm.grossAmount || !injectionForm.source}
                    >
                        Execute Injection
                    </Button>
                </div>
            </Modal>

            {/* REPORT MODAL */}
            <Modal isOpen={!!reportVenture} onClose={() => setReportVenture(null)} title="Venture Performance Report">
                {isLoadingReport ? (
                    <div className="p-10 text-center text-shellff-neutral animate-pulse">Generating financial data...</div>
                ) : reportData && reportVenture ? (
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                                <p className="text-xs text-shellff-neutral uppercase">Total Distributed</p>
                                <p className="text-2xl font-bold text-green-400">${reportData.totalDistributed?.toLocaleString() ?? '0'}</p>
                            </div>
                            <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                                <p className="text-xs text-shellff-neutral uppercase">Total Injected</p>
                                <p className="text-2xl font-bold text-white">${reportData.totalRevenueInjected?.toLocaleString() ?? '0'}</p>
                            </div>
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-3">
                                <h4 className="text-sm font-bold text-white">Transaction History</h4>
                                <Button size="sm" variant="secondary" onClick={handleExportReport} className="text-xs h-7 px-2">
                                    <Download size={12} className="mr-1"/> CSV Export
                                </Button>
                            </div>
                            <div className="bg-shellff-dark rounded-xl border border-shellff-gray overflow-hidden max-h-60 overflow-y-auto custom-scrollbar">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-shellff-surface text-shellff-neutral uppercase sticky top-0">
                                        <tr>
                                            <th className="p-3">Date</th>
                                            <th className="p-3">Description</th>
                                            <th className="p-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-shellff-gray/30">
                                        {(reportData.transactionHistory || []).map(tx => (
                                            <tr key={tx.id} className="hover:bg-white/5">
                                                <td className="p-3 text-shellff-neutral">{new Date(tx.date).toLocaleDateString()}</td>
                                                <td className="p-3 text-white">{tx.description}</td>
                                                <td className="p-3 text-right font-mono text-green-400">+{tx.amount?.toLocaleString() ?? '0'} {tx.currency}</td>
                                            </tr>
                                        ))}
                                        {(!reportData.transactionHistory || reportData.transactionHistory.length === 0) && (
                                            <tr><td colSpan={3} className="p-4 text-center text-shellff-neutral">No transaction history.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="p-10 text-center text-shellff-neutral">
                        {reportData === null && !isLoadingReport ? "No report data found for this venture." : "Failed to load report data."}
                    </div>
                )}
            </Modal>

            {/* ACCOUNT MODAL */}
            <Modal isOpen={showAccountModal} onClose={() => setShowAccountModal(false)} title="My Manager Account">
                <div className="space-y-6">
                    <div className="bg-shellff-purple/10 border border-shellff-purple/30 p-4 rounded-xl flex items-center gap-3">
                        <Lock size={20} className="text-shellff-purple" />
                        <div>
                            <p className="text-white font-bold text-sm">Security & Access</p>
                            <p className="text-xs text-shellff-neutral">Update your login credentials.</p>
                        </div>
                    </div>
                    
                    <div className="space-y-4">
                        <Input 
                            label="Current Password" 
                            type="password" 
                            value={passwordForm.current} 
                            onChange={e => setPasswordForm({...passwordForm, current: e.target.value})} 
                        />
                        <Input 
                            label="New Password" 
                            type="password" 
                            value={passwordForm.new} 
                            onChange={e => setPasswordForm({...passwordForm, new: e.target.value})} 
                        />
                        <Input 
                            label="Confirm New Password" 
                            type="password" 
                            value={passwordForm.confirm} 
                            onChange={e => setPasswordForm({...passwordForm, confirm: e.target.value})} 
                        />
                    </div>

                    <Button onClick={handleChangePassword} isLoading={isSavingPassword} className="w-full">
                        Update Password
                    </Button>
                </div>
            </Modal>
        </div>
    );
};
