
import React, { useState, useEffect, useRef } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { UploadField } from '../../components/UploadField';
import { QrCode, Download, Printer, AlertTriangle, FileText, Globe, Store, Package, UploadCloud } from 'lucide-react';
import { apiClient } from '../../services/api';
import { Album, WalletBalance, VaultConfig } from '../../types';
import { vaultService } from '../../services/vaultService';
import { uploadService } from '../../services/uploadService';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';

interface DistributionHubProps {
    releases: Album[];
    codeStats: any;
    balance: WalletBalance;
    onRefresh: () => void;
}

// Fixed Business Card Dimensions (mm)
const CARD_WIDTH = 85;
const CARD_HEIGHT = 55;

// Calculated Grids for Landscape Paper
const PAGE_CONFIGS: Record<string, { width: number, height: number, cols: number, rows: number }> = {
    'a4': { width: 297, height: 210, cols: 3, rows: 3 },  // 9 cards
    'a3': { width: 420, height: 297, cols: 4, rows: 5 },  // 20 cards
    'a2': { width: 594, height: 420, cols: 6, rows: 7 },  // 42 cards
    'a1': { width: 841, height: 594, cols: 9, rows: 10 } // 90 cards
};

export const DistributionHub: React.FC<DistributionHubProps> = ({ releases, codeStats, balance, onRefresh }) => {
    const [mode, setMode] = useState<'self' | 'vault'>('self');
    const [showCodeModal, setShowCodeModal] = useState(false);
    const [selectedAlbumId, setSelectedAlbumId] = useState('');
    const [codeQuantity, setCodeQuantity] = useState(10);
    const [isGenerating, setIsGenerating] = useState(false);
    
    // Vault Minting State
    const [vaultPrice, setVaultPrice] = useState('1.00');
    const [vaultCountry, setVaultCountry] = useState('GLOBAL');
    const [vaultCurrency, setVaultCurrency] = useState('USD');
    const [availableCountries, setAvailableCountries] = useState<VaultConfig[]>([]);

    // Asset Check State
    const [missingAssets, setMissingAssets] = useState(false);
    const [isUploadingAssets, setIsUploadingAssets] = useState(false);
    const [assetFiles, setAssetFiles] = useState<{front: File | null, back: File | null}>({ front: null, back: null });

    // Export State
    const [showExportModal, setShowExportModal] = useState(false);
    const [exportBatch, setExportBatch] = useState<{id: string, name: string} | null>(null);
    const [paperSize, setPaperSize] = useState('a4');
    const [isPrinting, setIsPrinting] = useState(false);

    // Track export cancellation
    const exportController = useRef<AbortController | null>(null);

    useEffect(() => {
        if (mode === 'vault') {
            vaultService.getConfigs().then(configs => {
                const active = (configs as any).filter((c: any) => c.isEnabled);
                setAvailableCountries(active);
            }).catch(() => {});
        }
    }, [mode]);

    useEffect(() => {
        // Check assets when album selected
        if (selectedAlbumId) {
            const album = releases.find(r => r.id === selectedAlbumId);
            if (album) {
                // Check if printAssets exists and has 'front' key
                const hasAssets = album.printAssets && (
                    (typeof album.printAssets === 'string' && album.printAssets.includes('front')) ||
                    (typeof album.printAssets === 'object' && 'front' in album.printAssets)
                );
                setMissingAssets(!hasAssets);
            }
        }
    }, [selectedAlbumId, releases]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (exportController.current) {
                exportController.current.abort();
            }
        };
    }, []);

    const canGenerateCodes = balance.purchasesBalance >= (codeQuantity * 0.10);

    const handleUploadAssets = async () => {
        if (!assetFiles.front) return alert("High-res front cover is required.");
        setIsUploadingAssets(true);
        try {
            const frontUrl = await uploadService.uploadLargeFile(assetFiles.front, 'image');
            let backUrl = undefined;
            if (assetFiles.back) {
                backUrl = await uploadService.uploadLargeFile(assetFiles.back, 'image');
            }
            await apiClient.put(`/content/album/${selectedAlbumId}/assets`, { front: frontUrl, back: backUrl });
            alert("Assets uploaded successfully!");
            setMissingAssets(false);
            onRefresh(); // Refresh parent to update album data in memory
        } catch (e) {
            alert("Asset upload failed.");
        } finally {
            setIsUploadingAssets(false);
        }
    };

    const handleGenerate = async () => {
        if (mode === 'vault' && missingAssets) {
            return alert("You must upload High-Res Print Assets before minting to the Vault.");
        }

        setIsGenerating(true);
        try {
            if (mode === 'self') {
                // Legacy Direct Print
                await apiClient.post('/content/generate-codes', { albumId: selectedAlbumId, quantity: codeQuantity });
                alert('Codes generated successfully.');
            } else {
                // Vault Minting
                await vaultService.mintToVault({
                    albumId: selectedAlbumId,
                    quantity: codeQuantity,
                    price: parseFloat(vaultPrice),
                    currency: vaultCurrency,
                    targetCountry: vaultCountry
                });
                alert('Codes minted to Vault successfully. Shops can now purchase them.');
            }
            setShowCodeModal(false);
            onRefresh();
        } catch (e: any) {
            alert(e.message || "Failed.");
        } finally {
            setIsGenerating(false);
        }
    };

    const openExportDialog = (batchId: string, albumName: string) => {
        setExportBatch({ id: batchId, name: albumName });
        setShowExportModal(true);
    };

    const handleExportPdf = async () => {
        if (!exportBatch) return;
        
        // Reset controller
        if (exportController.current) exportController.current.abort();
        exportController.current = new AbortController();
        const signal = exportController.current.signal;

        setIsPrinting(true);
        
        try {
            // 1. Fetch Codes
            const codes = await apiClient.get<any[]>(`/content/batch-codes/${exportBatch.id}`);
            if (signal.aborted) return;
            
            // 2. Find Album Data (for Art/Title)
            const batchMeta = codeStats?.recentBatches?.find((b: any) => b.batchId === exportBatch.id);
            const album = releases.find(r => r.id === batchMeta?.albumId);

            if (!codes || codes.length === 0) throw new Error("No codes found in batch");
            if (!album) throw new Error("Album metadata not found");

            // 3. Prepare PDF
            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: paperSize });
            const config = PAGE_CONFIGS[paperSize];
            const { width: pageWidth, height: pageHeight, cols, rows } = config;
            
            const marginX = (pageWidth - (cols * CARD_WIDTH)) / 2;
            const marginY = (pageHeight - (rows * CARD_HEIGHT)) / 2;

            // 4. Load Image Safe
            let imgData = '';
            
            // Prefer printAssets.front, else coverArt
            let src = album.coverArt;
            if (album.printAssets) {
                if (typeof album.printAssets === 'object' && album.printAssets.front) src = album.printAssets.front;
                else if (typeof album.printAssets === 'string') {
                    try { src = JSON.parse(album.printAssets).front; } catch {}
                }
            }

            try {
                imgData = await new Promise<string>((resolve, reject) => {
                    if (signal.aborted) return reject(new Error('Cancelled'));
                    
                    const img = new Image();
                    img.crossOrigin = "Anonymous";
                    
                    const timeout = setTimeout(() => {
                        console.warn("Image load timeout");
                        resolve('');
                    }, 10000);

                    img.onload = () => {
                        clearTimeout(timeout);
                        if (signal.aborted) return;
                        try {
                            const canvas = document.createElement('canvas');
                            canvas.width = img.width;
                            canvas.height = img.height;
                            const ctx = canvas.getContext('2d');
                            if (ctx) {
                                ctx.drawImage(img, 0, 0);
                                resolve(canvas.toDataURL('image/jpeg'));
                            } else {
                                resolve('');
                            }
                        } catch (e) {
                            console.warn("Canvas failed", e);
                            resolve('');
                        }
                    };
                    
                    img.onerror = () => {
                        clearTimeout(timeout);
                        console.warn("Image error");
                        resolve('');
                    };
                    
                    img.src = src;
                });
            } catch (e) {
                if (signal.aborted) throw e;
                console.warn("Image load failed", e); 
            }

            if (signal.aborted) return;

            // 5. Generate Pages
            for (let i = 0; i < codes.length; i++) {
                if (i > 0 && i % (cols * rows) === 0) doc.addPage();
                
                const col = i % cols;
                const row = Math.floor((i % (cols * rows)) / cols);
                const x = marginX + (col * CARD_WIDTH);
                const y = marginY + (row * CARD_HEIGHT);
                
                const code = codes[i];

                // --- Background (Black) ---
                doc.setFillColor(18, 18, 18); // #121212
                doc.rect(x, y, CARD_WIDTH, CARD_HEIGHT, 'F');
                
                // Border (Dark Gray)
                doc.setDrawColor(50, 50, 50);
                doc.rect(x, y, CARD_WIDTH, CARD_HEIGHT);

                // Artwork (Left)
                if (imgData) {
                    doc.addImage(imgData, 'JPEG', x + 5, y + 5, 25, 25);
                } else {
                    doc.setDrawColor(100);
                    doc.rect(x + 5, y + 5, 25, 25); // Placeholder
                    doc.setFontSize(6);
                    doc.setTextColor(150);
                    doc.text("No Art", x + 10, y + 15);
                }

                // Text Info (Right)
                doc.setTextColor(255, 255, 255); // White Text
                doc.setFont("helvetica", "bold");
                doc.setFontSize(11);
                doc.text(album.title.substring(0, 20), x + 35, y + 10);
                
                doc.setFont("helvetica", "normal");
                doc.setFontSize(9);
                doc.setTextColor(180, 180, 180); // Light Gray
                doc.text(album.artistName || 'Artist', x + 35, y + 15);

                doc.setFontSize(8);
                doc.setTextColor(0, 245, 212); // Shellff Teal
                doc.text("Scan to stream on Shellff", x + 35, y + 22);

                // QR Code (Bottom Right)
                const qrUrl = await QRCode.toDataURL(`https://shellff.com/redeem?c=${code.code}`, { margin: 0 });
                // White background for QR code to ensure scannability on black card
                doc.setFillColor(255, 255, 255);
                doc.rect(x + CARD_WIDTH - 23, y + CARD_HEIGHT - 23, 20, 20, 'F');
                doc.addImage(qrUrl, 'PNG', x + CARD_WIDTH - 22, y + CARD_HEIGHT - 22, 18, 18);

                // Code & PCID (Bottom Left)
                doc.setTextColor(255, 255, 255);
                doc.setFont("courier", "bold");
                doc.setFontSize(10);
                doc.text(code.code, x + 5, y + 40);

                doc.setFont("helvetica", "normal");
                doc.setFontSize(6);
                doc.setTextColor(100, 100, 100);
                doc.text(`PCID: ${code.pcid || album.pcid || 'N/A'}`, x + 5, y + 45);
                doc.text("shellff.com/redeem", x + 5, y + 48);
            }

            if (!signal.aborted) {
                doc.save(`Shellff_${album.title}_${exportBatch.id}.pdf`);
            }

        } catch (e: any) {
            if (e.message !== 'Cancelled') {
                alert(e.message || "Export failed");
            }
        } finally {
            if (exportController.current && !exportController.current.signal.aborted) {
                setIsPrinting(false);
                setShowExportModal(false);
            }
            exportController.current = null;
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="p-6 border-l-4 border-l-shellff-purple">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Total Codes</p>
                    <p className="text-3xl font-bold text-white">{codeStats?.totalGenerated || 0}</p>
                </Card>
                <Card className="p-6 border-l-4 border-l-green-500">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Redeemed</p>
                    <p className="text-3xl font-bold text-white">{codeStats?.totalRedeemed || 0}</p>
                </Card>
                <Card className="p-6 border-l-4 border-l-shellff-teal">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Redemption Rate</p>
                    <p className="text-3xl font-bold text-white">{(codeStats?.redemptionRate ?? 0).toFixed(1)}%</p>
                </Card>
            </div>

            {/* Action Bar */}
            <div className="bg-shellff-surface p-6 rounded-xl border border-shellff-gray flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-bold text-white">Distribution Hub</h3>
                    <p className="text-sm text-shellff-neutral">Generate physical barcodes or stock the Shop Vault.</p>
                </div>
                <div className="flex gap-4 items-center">
                    <select 
                        className="bg-shellff-dark border border-shellff-gray text-white rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-shellff-teal"
                        value={selectedAlbumId}
                        onChange={(e) => setSelectedAlbumId(e.target.value)}
                    >
                        <option value="">Select Content...</option>
                        {releases.filter(a => a.status === 'approved').map(a => (
                            <option key={a.id} value={a.id}>{a.title} ({a.type})</option>
                        ))}
                    </select>
                    <Button onClick={() => setShowCodeModal(true)} disabled={!selectedAlbumId}>
                        New Batch
                    </Button>
                </div>
            </div>

            {/* Recent Batches Table */}
            <Card className="p-6">
                <h3 className="text-lg font-bold text-white mb-4">Print Batches</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="text-xs text-shellff-neutral uppercase border-b border-shellff-gray">
                            <tr>
                                <th className="pb-3 pl-2">Batch ID</th>
                                <th className="pb-3">Content</th>
                                <th className="pb-3">Qty</th>
                                <th className="pb-3">Created</th>
                                <th className="pb-3 text-right">Export</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-shellff-gray text-sm">
                            {codeStats?.recentBatches?.map((batch: any) => (
                                <tr key={batch.batchId} className="hover:bg-white/5 transition-colors">
                                    <td className="py-3 pl-2 font-mono text-shellff-teal">{batch.batchId}</td>
                                    <td className="py-3 font-bold text-white">{batch.albumName}</td>
                                    <td className="py-3 text-white">{batch.count}</td>
                                    <td className="py-3 text-shellff-neutral">{new Date(batch.date).toLocaleDateString()}</td>
                                    <td className="py-3 text-right flex justify-end gap-2">
                                        <Button size="sm" variant="secondary" className="h-8 px-2 text-xs" onClick={() => openExportDialog(batch.batchId, batch.albumName)}>
                                            <Printer size={12} className="mr-1"/> PDF
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                            {(!codeStats?.recentBatches || codeStats.recentBatches.length === 0) && (
                                <tr><td colSpan={5} className="py-8 text-center text-shellff-neutral">No batches found.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Generate Modal */}
            <Modal isOpen={showCodeModal} onClose={() => setShowCodeModal(false)} title="Generate Codes">
                <div className="space-y-6">
                    {/* Mode Toggle */}
                    <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray">
                        <button onClick={() => setMode('self')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${mode === 'self' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}>Self Print</button>
                        <button onClick={() => setMode('vault')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${mode === 'vault' ? 'bg-shellff-teal text-shellff-dark' : 'text-shellff-neutral'}`}><span className="flex items-center justify-center gap-1"><Store size={12}/> Mint to Vault</span></button>
                    </div>

                    {mode === 'self' ? (
                        <div className="bg-shellff-purple/10 border border-shellff-purple p-4 rounded-xl flex items-start gap-3">
                            <QrCode className="text-shellff-purple shrink-0 mt-1" size={20} />
                            <div>
                                <p className="text-white font-bold text-sm">Direct Printing</p>
                                <p className="text-xs text-shellff-neutral mt-1">Codes are assigned to you immediately. Use this to print cards yourself and sell them directly to fans.</p>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-shellff-teal/10 border border-shellff-teal p-4 rounded-xl flex items-start gap-3">
                            <Store className="text-shellff-teal shrink-0 mt-1" size={20} />
                            <div>
                                <p className="text-white font-bold text-sm">Vault Marketplace</p>
                                <p className="text-xs text-shellff-neutral mt-1">Stock the global inventory. Shop owners can buy these codes from you in bulk.</p>
                            </div>
                        </div>
                    )}

                    {/* ASSET CHECK */}
                    {mode === 'vault' && missingAssets && (
                        <div className="p-4 bg-shellff-dark border border-shellff-gray rounded-xl">
                            <div className="flex items-center gap-2 text-red-500 font-bold mb-2">
                                <AlertTriangle size={18} /> Missing Print Assets
                            </div>
                            <p className="text-xs text-shellff-neutral mb-4">This album does not have high-resolution artwork needed for the Shop Vault. Please upload them to continue.</p>
                            
                            <div className="space-y-4">
                                <UploadField label="High-Res Front Cover" accept="image/*" type="image" onChange={(f) => setAssetFiles({...assetFiles, front: f})} />
                                <UploadField label="High-Res Back Cover (Optional)" accept="image/*" type="image" onChange={(f) => setAssetFiles({...assetFiles, back: f})} />
                                <Button size="sm" onClick={handleUploadAssets} isLoading={isUploadingAssets} className="w-full">Upload Assets</Button>
                            </div>
                        </div>
                    )}

                    {(!missingAssets || mode === 'self') && (
                        <>
                            <div>
                                <label className="block text-xs font-medium text-shellff-neutral mb-2">Quantity</label>
                                <div className="flex items-center gap-4">
                                    <input type="range" min="1" max="1000" value={codeQuantity} onChange={e => setCodeQuantity(parseInt(e.target.value))} className="flex-1 accent-shellff-purple" />
                                    <input type="number" value={codeQuantity} onChange={e => setCodeQuantity(parseInt(e.target.value))} className="w-20 bg-shellff-dark border border-shellff-gray rounded-xl px-3 py-2 text-white text-center font-bold" />
                                </div>
                            </div>

                            {mode === 'vault' && (
                                <div className="space-y-4 pt-2 border-t border-shellff-gray">
                                    <div className="grid grid-cols-2 gap-4">
                                        <Input label="Price per Code" type="number" value={vaultPrice} onChange={e => setVaultPrice(e.target.value)} />
                                        <div>
                                            <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Currency</label>
                                            <select className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-3 py-3 text-white focus:border-shellff-teal outline-none" value={vaultCurrency} onChange={e => setVaultCurrency(e.target.value)}>
                                                <option value="USD">USD (Global)</option>
                                                <option value="NGN">NGN (Nigeria)</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Target Market</label>
                                        <select className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-3 py-3 text-white focus:border-shellff-teal outline-none" value={vaultCountry} onChange={e => setVaultCountry(e.target.value)}>
                                            <option value="GLOBAL">Global (No Restriction)</option>
                                            {availableCountries.map(c => (
                                                <option key={c.country} value={c.country}>{c.country}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}

                            {mode === 'self' && (
                                <div className="flex justify-between items-center p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                                    <span className="text-sm text-shellff-neutral">Platform Fee ($0.10/code)</span>
                                    <span className="text-xl font-bold text-white">${(codeQuantity * 0.10).toFixed(2)}</span>
                                </div>
                            )}

                            {mode === 'self' && !canGenerateCodes && <div className="bg-red-500/10 border border-red-500 text-red-500 text-xs p-3 rounded-lg flex items-center gap-2"><AlertTriangle size={14}/> Insufficient funds for printing fees.</div>}
                            
                            <Button onClick={handleGenerate} disabled={mode === 'self' && !canGenerateCodes} isLoading={isGenerating} className="w-full">
                                {mode === 'self' ? 'Generate for Print' : 'Mint to Vault'}
                            </Button>
                        </>
                    )}
                </div>
            </Modal>

            {/* Export Options Modal */}
            <Modal isOpen={showExportModal} onClose={() => setShowExportModal(false)} title="Export to PDF">
                <div className="space-y-6">
                    <div className="text-center">
                        <div className="mx-auto w-12 h-12 bg-shellff-teal/20 text-shellff-teal rounded-full flex items-center justify-center border border-shellff-teal/50 mb-3">
                            <Printer size={24} />
                        </div>
                        <h4 className="text-lg font-bold text-white">{exportBatch?.name}</h4>
                        <p className="text-sm text-shellff-neutral">Select paper size for your print job.</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        {Object.keys(PAGE_CONFIGS).map(size => {
                            const config = PAGE_CONFIGS[size];
                            const panels = config.cols * config.rows;
                            return (
                                <button
                                    key={size}
                                    onClick={() => setPaperSize(size)}
                                    className={`p-4 rounded-xl border flex flex-col items-center gap-1 transition-all
                                        ${paperSize === size 
                                            ? 'bg-shellff-purple/10 border-shellff-purple text-white shadow-glow-purple' 
                                            : 'bg-shellff-dark border-shellff-gray text-shellff-neutral hover:bg-white/5'}
                                    `}
                                >
                                    <FileText size={20} />
                                    <span className="text-sm font-bold uppercase">{size}</span>
                                    <span className="text-[10px] opacity-70">{config.cols}x{config.rows} ({panels}/page)</span>
                                </button>
                            );
                        })}
                    </div>

                    <Button onClick={handleExportPdf} isLoading={isPrinting} className="w-full bg-shellff-teal text-black hover:bg-shellff-teal/80 border-none">
                        Download PDF
                    </Button>
                </div>
            </Modal>
        </div>
    );
};
