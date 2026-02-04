
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { AiSystemConfig } from '../../types';
import { Bot, Cpu, ShieldCheck, UserCheck, Zap, Scan, Activity, Server, Shuffle, Eye, Check } from 'lucide-react';
import { CortexLogo, CortexVariant } from '../../components/CortexLogo';
import { adminService } from '../../services/adminService';

interface AdminIntelligenceProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

const STATIC_AI_CONFIG: AiSystemConfig = {
    playbackIntegrity: { minSeconds: 30, maxPlaysPerUserPerDay: 50, loopDetectionThreshold: 5, earningEligibility: true },
    securityIntelligence: { jitterThreshold: 0.15, entropyWeight: 0.4, enforceSingleStream: true, patternAbuseSensitivity: 'medium', monitoredIps: [], flaggedClusters: [] },
    contentQuality: { minScoreToPublish: 50, autoBlockThreshold: 20, analyzeBitrate: true, metadataStrictness: 'standard' },
    creatorAuthenticity: { trustScoreWeightFactors: { longevity: 20, redemptions: 40 }, autoPromotionEligibility: true, fastPassThreshold: 80 },
    listenerBehavior: { dataRetentionDays: 90, personalizationEnabled: true },
    crossFormat: { enabled: true, promotionRatio: { music: 60, video: 20, audiobook: 20 } },
    releaseTiming: {}, contentLifecycle: {}, fraudRisk: {}, audiobookAttention: {}, videoEngagement: {}, contextAware: {}, communityHealth: {}, shellffReplay: {}, externalAudio: {}, playlistIntelligence: {}, analyticsIntelligence: {},
    kycVision: { minFaceMatchScore: 0.6, requireLiveness: true, allowPaperIds: false, minOcrConfidence: 85 }
};

const ENGINES = [
    { id: 'kycVision', label: 'KYC Vision Engine', icon: Scan },
    { id: 'contentQuality', label: 'Content Quality', icon: Bot },
    { id: 'creatorAuthenticity', label: 'Creator Authenticity', icon: UserCheck },
    { id: 'crossFormat', label: 'Cross Format Recs', icon: Shuffle },
    { id: 'securityIntelligence', label: 'Security Core', icon: ShieldCheck }
];

export const AdminIntelligence: React.FC<AdminIntelligenceProps> = ({ onNotify }) => {
    const [activeEngine, setActiveEngine] = useState<string>('kycVision');
    const [config, setConfig] = useState<AiSystemConfig>(STATIC_AI_CONFIG);
    const [neuralHealth, setNeuralHealth] = useState({ status: 'active', uptime: '99.9%' });
    const [isSaving, setIsSaving] = useState(false);
    
    // Logo Variant State
    const [selectedLogo, setSelectedLogo] = useState<CortexVariant>('3');

    useEffect(() => {
        const stored = localStorage.getItem('shellff_cortex_variant') as CortexVariant;
        if (stored) setSelectedLogo(stored);
    }, []);

    const handleSave = async () => {
        setIsSaving(true);
        setTimeout(() => {
            onNotify('success', 'AI Logic Updated (Simulation)');
            setIsSaving(false);
        }, 800);
    };

    const handleSetLogo = (variant: CortexVariant) => {
        localStorage.setItem('shellff_cortex_variant', variant);
        setSelectedLogo(variant);
        window.dispatchEvent(new Event('shellff_logo_change')); // Notify CortexLogo components
        onNotify('success', `Cortex Identity Updated to Option ${variant}`);
    };

    const updateEngineConfig = (engineId: keyof AiSystemConfig, key: string, value: any) => {
        const currentEngineConfig = (config[engineId] as any) || {};
        setConfig({ ...config, [engineId]: { ...currentEngineConfig, [key]: value } });
    };

    const renderToggle = (label: string, description: string, engineId: keyof AiSystemConfig, key: string) => (
      <div className="flex items-center justify-between p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
          <div>
              <span className="text-white block font-bold">{label}</span>
              <span className="text-xs text-shellff-neutral">{description}</span>
          </div>
          <input 
            type="checkbox" 
            checked={!!(config[engineId] as any)?.[key]} 
            onChange={e => updateEngineConfig(engineId, key, e.target.checked)} 
            className="accent-shellff-purple w-5 h-5" 
          />
      </div>
    );

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            {/* Neural Status Board */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="p-4 bg-gradient-to-br from-shellff-surface to-shellff-dark border-shellff-purple/30">
                    <div className="flex items-center gap-3 mb-2">
                        <CortexLogo size={18} />
                        <span className="text-xs font-bold text-shellff-neutral uppercase">Cortex Status</span>
                    </div>
                    <p className="text-xl font-bold text-green-400">Independent Core: Live</p>
                    <p className="text-[10px] text-shellff-neutral mt-1">Uptime: {neuralHealth.uptime}</p>
                </Card>
                <Card className="p-4">
                    <div className="flex items-center gap-3 mb-2">
                        <Zap size={18} className="text-yellow-400" />
                        <span className="text-xs font-bold text-shellff-neutral uppercase">Active Inference</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        <span className="text-[8px] bg-shellff-teal/20 text-shellff-teal px-1.5 py-0.5 rounded font-bold border border-shellff-teal/30">WHISPER</span>
                        <span className="text-[8px] bg-shellff-purple/20 text-shellff-purple px-1.5 py-0.5 rounded font-bold border border-shellff-purple/30">LLAMA-SLM</span>
                        <span className="text-[8px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded font-bold border border-blue-500/30">FAISS-SEARCH</span>
                    </div>
                </Card>
                <Card className="p-4">
                    <div className="flex items-center gap-3 mb-2">
                        <Activity size={18} className="text-shellff-teal" />
                        <span className="text-xs font-bold text-shellff-neutral uppercase">Compute Optimization</span>
                    </div>
                    <p className="text-xl font-bold text-white">Thin-Compute</p>
                    <p className="text-[10px] text-shellff-neutral mt-1">Quantization: INT8 / ONNX</p>
                </Card>
                <Card className="p-4">
                    <div className="flex items-center gap-3 mb-2">
                        <ShieldCheck size={18} className="text-green-400" />
                        <span className="text-xs font-bold text-shellff-neutral uppercase">Data Sovereignty</span>
                    </div>
                    <p className="text-xl font-bold text-white">100% Private</p>
                    <p className="text-[10px] text-shellff-neutral mt-1">Zero External API Dependencies</p>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 flex flex-col lg:flex-row gap-6 h-auto lg:min-h-[600px]">
                    <Card className="w-full lg:w-64 flex-shrink-0 p-2 border-shellff-purple/20">
                        <div className="flex lg:flex-col gap-1 overflow-x-auto scrollbar-hide">
                            {ENGINES.map((engine) => {
                                const Icon = engine.icon;
                                const isActive = activeEngine === engine.id;
                                return (
                                    <button
                                        key={engine.id}
                                        onClick={() => setActiveEngine(engine.id)}
                                        className={`flex-shrink-0 flex items-center gap-3 px-4 lg:px-3 py-3 rounded-xl text-sm font-medium transition-all whitespace-nowrap
                                            ${isActive ? 'bg-shellff-purple text-white shadow-glow-purple' : 'text-shellff-neutral hover:bg-white/5 hover:text-white'}
                                        `}
                                    >
                                        <Icon size={18} />
                                        {engine.label}
                                    </button>
                                );
                            })}
                        </div>
                    </Card>

                    <Card className="flex-1 p-6 relative flex flex-col">
                        <div className="flex justify-between items-center mb-8 pb-4 border-b border-shellff-gray/30">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-shellff-purple/20 rounded-xl">
                                    {(() => {
                                        const active = ENGINES.find(e => e.id === activeEngine);
                                        const Icon = active?.icon || Bot;
                                        return <Icon size={24} className="text-shellff-purple" />;
                                    })()}
                                </div>
                                <div>
                                    <h3 className="text-xl font-display font-bold text-white">
                                        {ENGINES.find(e => e.id === activeEngine)?.label}
                                    </h3>
                                    <p className="text-xs text-shellff-neutral">Direct control over independent neural logic.</p>
                                </div>
                            </div>
                            <Button onClick={handleSave} isLoading={isSaving}>Apply Logic Updates</Button>
                        </div>

                        <div className="flex-1 space-y-6">
                            {activeEngine === 'kycVision' && (
                                <div className="space-y-6 animate-fade-in">
                                    <div className="p-4 bg-shellff-teal/5 border border-shellff-teal/20 rounded-xl">
                                        <p className="text-xs text-shellff-teal font-bold uppercase mb-1">Thin-Compute Note</p>
                                        <p className="text-[10px] text-shellff-neutral leading-relaxed">KYC Vision utilizes MobileFaceNet ONNX for face matching and PaddleOCR Slim for text extraction.</p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <Input label="Biometric Confidence Threshold" type="number" step="0.01" value={config.kycVision?.minFaceMatchScore} onChange={e => updateEngineConfig('kycVision', 'minFaceMatchScore', parseFloat(e.target.value))} />
                                        <Input label="Min OCR Confidence" type="number" value={config.kycVision?.minOcrConfidence} onChange={e => updateEngineConfig('kycVision', 'minOcrConfidence', parseInt(e.target.value))} />
                                    </div>
                                    {renderToggle("Liveness Enforcement", "Prevent photo-of-photo spoofing using local neural checks", "kycVision", "requireLiveness")}
                                </div>
                            )}
                            
                            {activeEngine === 'contentQuality' && (
                                <div className="space-y-6 animate-fade-in">
                                    <div className="p-4 bg-shellff-purple/5 border border-shellff-purple/20 rounded-xl">
                                        <p className="text-xs text-shellff-purple font-bold uppercase mb-1">DSP Audit Logic</p>
                                        <p className="text-[10px] text-shellff-neutral leading-relaxed">Uses Digital Signal Processing (DSP) for 0.1s technical audits.</p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <Input label="Technical Pass Score" type="number" value={config.contentQuality?.minScoreToPublish} onChange={e => updateEngineConfig('contentQuality', 'minScoreToPublish', parseInt(e.target.value))} />
                                        <Input label="Automated Reject Threshold" type="number" value={config.contentQuality?.autoBlockThreshold} onChange={e => updateEngineConfig('contentQuality', 'autoBlockThreshold', parseInt(e.target.value))} />
                                    </div>
                                    {renderToggle("Spectrum Integrity (DSP)", "Analyze signal frequency for digital clipping", "contentQuality", "analyzeBitrate")}
                                    {renderToggle("Metadata Forensic Check", "Strict policy enforcement via FastText", "contentQuality", "metadataStrictness")}
                                </div>
                            )}

                            {/* Fallback for others */}
                            {!['kycVision', 'contentQuality'].includes(activeEngine) && (
                                <div className="flex flex-col items-center justify-center p-20 text-center space-y-4 border border-dashed border-shellff-gray rounded-2xl bg-shellff-dark/30">
                                    <Cpu size={48} className="text-shellff-neutral opacity-20" />
                                    <div>
                                        <p className="text-white font-bold">Engine Interface Pending</p>
                                        <p className="text-xs text-shellff-neutral max-w-xs">Configurator optimized for Thin-Compute mode.</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </Card>
                </div>

                {/* Identity Management Column */}
                <div className="space-y-6">
                    <Card className="p-6">
                        <div className="flex items-center gap-3 mb-6">
                            <Eye size={20} className="text-shellff-purple"/>
                            <h3 className="font-bold text-white text-lg">Cortex Identity</h3>
                        </div>
                        <p className="text-xs text-shellff-neutral mb-4">Select the visual persona for Shellff's AI.</p>
                        
                        <div className="space-y-3">
                            {[
                                { id: '1', label: 'Option 1: Bold Monoline' },
                                { id: '2', label: 'Option 2: Negative Space' },
                                { id: '3', label: 'Option 3: Dual Tone (Default)' }
                            ].map((opt) => (
                                <div 
                                    key={opt.id}
                                    onClick={() => handleSetLogo(opt.id as CortexVariant)}
                                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${selectedLogo === opt.id ? 'bg-shellff-purple/10 border-shellff-purple' : 'bg-shellff-dark border-shellff-gray hover:bg-white/5'}`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 flex items-center justify-center bg-black/40 rounded-lg">
                                            <CortexLogo size={32} variant={opt.id as CortexVariant} />
                                        </div>
                                        <span className={`text-sm ${selectedLogo === opt.id ? 'text-white font-bold' : 'text-shellff-neutral'}`}>{opt.label}</span>
                                    </div>
                                    {selectedLogo === opt.id && <Check size={16} className="text-shellff-purple"/>}
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
};
