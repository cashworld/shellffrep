
import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { QrCode, ScanLine, AlertOctagon, VideoOff } from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { apiClient } from '../../services/api';

interface RedeemModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialCode?: string;
    onSuccess: () => void;
}

export const RedeemModal: React.FC<RedeemModalProps> = ({ isOpen, onClose, initialCode, onSuccess }) => {
    const [redeemMode, setRedeemMode] = useState<'manual' | 'scan'>('manual');
    const [barcodeInput, setBarcodeInput] = useState('');
    const [redeemStatus, setRedeemStatus] = useState<{success: boolean; message: string} | null>(null);
    const [isRedeeming, setIsRedeeming] = useState(false);
    const [pendingRedemption, setPendingRedemption] = useState<{ code: string, album: any } | null>(null);
    const [permissionError, setPermissionError] = useState(false);
    
    // FIX: Use ref to track scanner instance
    const scannerRef = useRef<Html5QrcodeScanner | null>(null);
    const isMountedRef = useRef(true);

    useEffect(() => {
        if (initialCode) {
            setBarcodeInput(initialCode);
            setRedeemMode('manual');
        }
    }, [initialCode]);

    // FIX: Proper QR scanner cleanup with dual cleanup paths
    useEffect(() => {
        let mounted = true;
        let scanner: Html5QrcodeScanner | null = null;
        
        const cleanup = async () => {
            // Cleanup local scanner instance
            if (scanner) {
                try {
                    await scanner.clear();
                    scanner = null;
                } catch (err) {
                    console.warn("Scanner cleanup error:", err);
                }
            }
            
            // Cleanup ref scanner instance
            if (scannerRef.current) {
                try {
                    await scannerRef.current.clear();
                    scannerRef.current = null;
                } catch (err) {
                    console.warn("Scanner ref cleanup error:", err);
                }
            }
        };
        
        if (isOpen && redeemMode === 'scan') {
            setPermissionError(false);
            // Small delay to ensure DOM is ready
            const timer = setTimeout(async () => {
                if (!mounted) return;
                
                // Cleanup any existing scanner first
                await cleanup();
                
                const readerElement = document.getElementById('reader');
                if (readerElement) {
                    try {
                        scanner = new Html5QrcodeScanner(
                            "reader", 
                            { 
                                fps: 10, 
                                qrbox: { width: 250, height: 250 },
                                aspectRatio: 1.0
                            },
                            false
                        );
                        
                        scanner.render(
                            (decodedText) => {
                                if (mounted && isMountedRef.current) {
                                    console.log('QR code scanned:', decodedText);
                                    onScanSuccess(decodedText);
                                    cleanup(); // Cleanup after successful scan
                                }
                            },
                            (errorMessage) => {
                                // Silent failures for continuous scanning
                                if (errorMessage && errorMessage.toString().includes("NotAllowedError")) {
                                     setPermissionError(true);
                                }
                            }
                        );
                        
                        scannerRef.current = scanner;
                    } catch (e) {
                        console.error("Scanner init failed", e);
                        setPermissionError(true);
                    }
                }
            }, 200);
            
            return () => {
                mounted = false;
                clearTimeout(timer);
                cleanup();
            };
        } else {
            // Cleanup when switching modes or closing
            cleanup();
        }
        
        return () => {
            mounted = false;
            cleanup();
        };
    }, [isOpen, redeemMode]);

    // FIX: Cleanup on component unmount
    useEffect(() => {
        isMountedRef.current = true;
        
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const onScanSuccess = (decodedText: string) => {
        let code = decodedText;
        try {
            const url = new URL(decodedText);
            const c = url.searchParams.get('c') || url.searchParams.get('code');
            if (c) code = c;
        } catch (e) { }

        setBarcodeInput(code);
        setRedeemMode('manual'); // Switch back to manual to stop scanning and show result
    };

    const handleVerifyCode = async () => {
        if (!barcodeInput) return;
        setIsRedeeming(true); 
        setRedeemStatus(null);
        try {
            const res = await apiClient.post<{valid: boolean, album: any}>('/content/validate-code', { code: barcodeInput });
            if (res.valid) setPendingRedemption({ code: barcodeInput, album: res.album });
            else setRedeemStatus({ success: false, message: 'Invalid code' });
        } catch (e: any) { 
            setRedeemStatus({ success: false, message: e.message || 'Invalid or expired code' }); 
        } finally { 
            setIsRedeeming(false); 
        }
    };

    const handleConfirmRedeem = async () => {
        if (!pendingRedemption) return;
        setIsRedeeming(true);
        try {
            const res = await apiClient.post<{success: boolean, message: string}>('/content/redeem', { code: pendingRedemption.code });
            setRedeemStatus({ success: true, message: res.message });
            onSuccess();
            setTimeout(() => { 
                handleClose();
            }, 1500);
        } catch (e: any) { 
            setRedeemStatus({ success: false, message: e.message }); 
        } finally { 
            setIsRedeeming(false); 
        }
    };

    const handleClose = () => {
        setRedeemStatus(null);
        setPendingRedemption(null);
        setBarcodeInput('');
        setRedeemMode('manual');
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Redeem Access Code">
            <div className="space-y-6 text-center py-4">
                {!pendingRedemption ? (
                    <>
                        <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray mb-4">
                            <button onClick={() => setRedeemMode('manual')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${redeemMode === 'manual' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}>Manual Entry</button>
                            <button onClick={() => setRedeemMode('scan')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${redeemMode === 'scan' ? 'bg-shellff-teal text-shellff-dark' : 'text-shellff-neutral'}`}><span className="flex items-center justify-center gap-1"><ScanLine size={12}/> Scan QR</span></button>
                        </div>

                        {redeemMode === 'manual' ? (
                            <>
                                <div className="mx-auto w-16 h-16 bg-shellff-teal/20 text-shellff-teal rounded-full flex items-center justify-center border border-shellff-teal/50 mb-2"><QrCode size={32} /></div>
                                <div><p className="text-white text-lg font-bold">Unlock Content</p><p className="text-sm text-shellff-neutral">Enter the code found on your physical album, book, or movie card.</p></div>
                                <div className="space-y-2"><Input placeholder="SHL-XXXX-XXXX" value={barcodeInput} onChange={(e) => setBarcodeInput(e.target.value.toUpperCase())} className="text-center text-xl tracking-widest uppercase font-mono border-shellff-teal focus:shadow-glow-teal" autoFocus />{redeemStatus && !redeemStatus.success && (<p className="text-sm font-bold text-red-500">{redeemStatus.message}</p>)}</div>
                                <Button onClick={handleVerifyCode} disabled={!barcodeInput || isRedeeming} isLoading={isRedeeming} className="w-full">Verify Code</Button>
                            </>
                        ) : (
                            <div className="flex flex-col items-center">
                                {/* Container for scanner */}
                                {permissionError ? (
                                    <div className="w-full h-64 bg-shellff-dark rounded-lg border border-red-500/30 flex flex-col items-center justify-center p-6 text-center">
                                        <VideoOff size={32} className="text-red-500 mb-2" />
                                        <p className="text-white font-bold">Camera Access Denied</p>
                                        <p className="text-xs text-shellff-neutral mt-1">Please enable camera permissions in your browser settings or use manual entry.</p>
                                        <Button size="sm" variant="secondary" onClick={() => setRedeemMode('manual')} className="mt-4">Switch to Manual</Button>
                                    </div>
                                ) : (
                                    <div id="reader" className="w-full h-64 bg-black rounded-lg overflow-hidden border border-shellff-gray relative"></div>
                                )}
                                
                                {!permissionError && (
                                    <>
                                        <p className="text-xs text-shellff-neutral mt-4">Point your camera at the QR Code on your card.</p>
                                        <p className="text-[10px] text-shellff-neutral/50 mt-1">Ensure good lighting.</p>
                                    </>
                                )}
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray flex gap-4 text-left">
                            <img src={pendingRedemption.album.coverArt} className="w-20 h-20 rounded object-cover shadow-lg" />
                            <div>
                                <p className="text-xs text-shellff-teal font-bold uppercase mb-1">Code Valid</p>
                                <h4 className="font-bold text-white text-lg">{pendingRedemption.album.title}</h4>
                                <p className="text-xs text-shellff-neutral">{pendingRedemption.album.artist}</p>
                                <span className="text-[10px] bg-shellff-gray px-2 py-0.5 rounded text-white mt-1 inline-block border border-shellff-gray">{pendingRedemption.album.type}</span>
                            </div>
                        </div>
                        <div className="bg-yellow-500/10 border border-yellow-500 p-3 rounded-lg flex gap-3 text-left">
                            <AlertOctagon className="text-yellow-500 shrink-0" size={20} />
                            <div>
                                <p className="text-sm font-bold text-yellow-500">Are you sure?</p>
                                <p className="text-xs text-shellff-neutral">This code will be permanently bound to your account.</p>
                            </div>
                        </div>
                        {redeemStatus && (<p className={`text-sm font-bold ${redeemStatus.success ? 'text-green-400' : 'text-red-500'}`}>{redeemStatus.message}</p>)}
                        <div className="flex gap-2">
                            <Button variant="ghost" onClick={() => setPendingRedemption(null)} className="flex-1">Cancel</Button>
                            <Button onClick={handleConfirmRedeem} isLoading={isRedeeming} className="flex-[2] bg-green-500 hover:bg-green-600 border-none">Add to Library</Button>
                        </div>
                    </>
                )}
            </div>
        </Modal>
    );
};
