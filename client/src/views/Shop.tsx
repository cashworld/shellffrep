
import React, { useState, useEffect } from 'react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Modal } from '../components/Modal';
import { ShoppingBag, Globe, Download, Image as ImageIcon, CheckCircle, Search, Package, FileText, History, Filter, Printer, Plus, CreditCard, Wallet as WalletIcon, Copy, AlertTriangle } from 'lucide-react';
import { vaultService } from '../services/vaultService';
import { walletService } from '../services/walletService';
import { VaultListing, WalletBalance, User } from '../types';
import { apiClient } from '../services/api';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';

// Reusing PDF Configs
const CARD_WIDTH = 85;
const CARD_HEIGHT = 55;
const PAGE_CONFIGS: Record<string, { width: number, height: number, cols: number, rows: number }> = {
    'a4': { width: 297, height: 210, cols: 3, rows: 3 },
    'a3': { width: 420, height: 297, cols: 4, rows: 5 },
    'a2': { width: 594, height: 420, cols: 6, rows: 7 },
    'a1': { width: 841, height: 594, cols: 9, rows: 10 }
};

interface ShopProps {
    user: User;
}

export const Shop: React.FC<ShopProps> = ({ user }) => {
    const [activeTab, setActiveTab] = useState<'marketplace' | 'inventory' | 'orders'>('marketplace');
    const [listings, setListings] = useState<VaultListing[]>([]);
    const [inventory, setInventory] = useState<any[]>([]);
    const [orders, setOrders] = useState<any[]>([]);
    const [balance, setBalance] = useState<WalletBalance | null>(null);
    
    // Search & Filters
    const [marketplaceSearch, setMarketplaceSearch] = useState('');
    const [marketRegionFilter, setMarketRegionFilter] = useState('Global'); // 'Global' or 'Local'
    const [inventorySearch, setInventorySearch] = useState('');
    const [orderSearch, setOrderSearch] = useState('');
    const [orderFilter, setOrderFilter] = useState<'ALL' | 'COMPLETED' | 'PENDING' | 'FAILED'>('ALL');
    
    // Purchase Modal
    const [selectedListing, setSelectedListing] = useState<VaultListing | null>(null);
    const [purchaseQty, setPurchaseQty] = useState(10);
    const [isPurchasing, setIsPurchasing] = useState(false);

    // Export Modal (Inventory)
    const [showExportModal, setShowExportModal] = useState(false);
    const [exportBatch, setExportBatch] = useState<any | null>(null);
    const [paperSize, setPaperSize] = useState('a4');
    const [isPrinting, setIsPrinting] = useState(false);

    // Add Funds Modal
    const [showDepositModal, setShowDepositModal] = useState(false);
    const [depositCurrency, setDepositCurrency] = useState<'USD' | 'NGN'>('USD');
    const [depositMethod, setDepositMethod] = useState<'CARD' | 'CRYPTO' | 'VOUCHER'>('CRYPTO');
    const [depositAmount, setDepositAmount] = useState('');
    const [voucherCode, setVoucherCode] = useState('');
    const [selectedNetwork, setSelectedNetwork] = useState('SOLANA');
    const [cryptoAddresses, setCryptoAddresses] = useState<any>({});
    const [isDepositing, setIsDepositing] = useState(false);

    // Determine if user is Lagos Records (Mock check by Country or Name)
    const isLagosRecords = user.name?.includes('Lagos Records') || user.country === 'NG';

    useEffect(() => {
        // Default filter based on user country if available
        if (user.country && user.country !== 'US') {
            setMarketRegionFilter('Local');
        }
    }, [user.country]);

    useEffect(() => {
        loadData();
    }, [activeTab, marketRegionFilter]);

    const loadData = async () => {
        const bal: any = await walletService.getBalance();
        setBalance(bal);
        setCryptoAddresses(bal.cryptoAddresses || {});

        if (activeTab === 'marketplace') {
            let filterCountry = undefined;
            if (marketRegionFilter === 'Local' && user.country) {
                filterCountry = user.country; // This asks API for Global + Local code
            }
            // If filterCountry is undefined, it defaults to all/global
            const data = await vaultService.getMarketplace(filterCountry);
            setListings(Array.isArray(data) ? data : []);
        } else if (activeTab === 'inventory') {
            const data = await vaultService.getInventory();
            setInventory(Array.isArray(data) ? data : []);
        } else {
            try {
                const res = await apiClient.get<any[]>('/vault/orders');
                setOrders(Array.isArray(res) ? res : []);
            } catch {}
        }
    };

    const handlePurchase = async () => {
        if (!selectedListing) return;
        setIsPurchasing(true);
        try {
            await vaultService.purchaseListing(selectedListing.id, purchaseQty);
            alert('Purchase successful! Codes added to Inventory.');
            setSelectedListing(null);
            loadData();
        } catch (e: any) {
            alert(e.message || 'Purchase failed.');
        } finally {
            setIsPurchasing(false);
        }
    };

    const handleOpenExport = (batch: any) => {
        setExportBatch(batch);
        setShowExportModal(true);
    };

    const handleDownloadPdf = async () => {
        if (!exportBatch) return;
        setIsPrinting(true);
        try {
            const batch = exportBatch;
            const codes = batch.codes;
            const title = batch.album?.title || "Unknown Album";
            const artist = batch.album?.artistName || "Unknown Artist";
            
            // Prefer printAssets if available (Higher Quality)
            let coverUrl = batch.album?.coverArt;
            if (batch.album?.printAssets) {
                if (typeof batch.album.printAssets === 'object' && batch.album.printAssets.front) {
                    coverUrl = batch.album.printAssets.front;
                } else if (typeof batch.album.printAssets === 'string') {
                    try {
                        const parsed = JSON.parse(batch.album.printAssets);
                        if (parsed.front) coverUrl = parsed.front;
                    } catch {}
                }
            }

            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: paperSize });
            const config = PAGE_CONFIGS[paperSize];
            const { width: pageWidth, height: pageHeight, cols, rows } = config;
            const startX = (pageWidth - (cols * CARD_WIDTH)) / 2;
            const startY = (pageHeight - (rows * CARD_HEIGHT)) / 2;

            // Load Image for Canvas
            let imgData = '';
            try {
                imgData = await new Promise((resolve) => {
                    const img = new Image();
                    img.crossOrigin = "Anonymous";
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        canvas.width = img.width;
                        canvas.height = img.height;
                        const ctx = canvas.getContext('2d');
                        ctx?.drawImage(img, 0, 0);
                        resolve(canvas.toDataURL('image/jpeg'));
                    };
                    img.onerror = () => resolve(''); 
                    img.src = coverUrl;
                });
            } catch (e) { console.warn("Image load failed for PDF", e); }

            for (let i = 0; i < codes.length; i++) {
                if (i > 0 && i % (cols * rows) === 0) doc.addPage();
                
                const colIndex = i % cols;
                const rowIndex = Math.floor((i % (cols * rows)) / cols);
                const x = startX + (colIndex * CARD_WIDTH);
                const y = startY + (rowIndex * CARD_HEIGHT);
                
                const code = codes[i];

                // --- Background (Black) ---
                doc.setFillColor(18, 18, 18); // #121212
                doc.rect(x, y, CARD_WIDTH, CARD_HEIGHT, 'F');
                
                // Border (Dark Gray)
                doc.setDrawColor(50, 50, 50);
                doc.rect(x, y, CARD_WIDTH, CARD_HEIGHT);

                // Artwork (Left Side)
                if (imgData) {
                    doc.addImage(imgData, 'JPEG', x + 5, y + 5, 25, 25);
                } else {
                    doc.setDrawColor(100);
                    doc.rect(x + 5, y + 5, 25, 25);
                    doc.setFontSize(6);
                    doc.setTextColor(150, 150, 150);
                    doc.text("No Art", x + 10, y + 15);
                }

                // 3. Metadata (Right Side - White Text)
                doc.setTextColor(255, 255, 255);
                doc.setFont("helvetica", "bold");
                doc.setFontSize(11);
                doc.text(title.substring(0, 22), x + 35, y + 10);
                
                doc.setFont("helvetica", "normal");
                doc.setFontSize(9);
                doc.setTextColor(180, 180, 180); // Light Gray
                doc.text(artist.substring(0, 25), x + 35, y + 15);

                doc.setFontSize(7);
                doc.setTextColor(0, 245, 212); // Shellff Teal
                doc.text("Scan to stream on Shellff", x + 35, y + 22);

                // 4. Shop Attribution (SSID)
                doc.setFont("courier", "bold");
                doc.setFontSize(7);
                doc.setTextColor(255, 255, 255); 
                doc.text(`SSID: ${user.id}`, x + 35, y + 28);

                // 5. QR Code (Bottom Right)
                const qrUrl = await QRCode.toDataURL(`https://shellff.com/redeem?c=${code.code}`, { margin: 0 });
                
                // White background box for QR code readability
                doc.setFillColor(255, 255, 255);
                doc.rect(x + CARD_WIDTH - 23, y + CARD_HEIGHT - 23, 20, 20, 'F');
                doc.addImage(qrUrl, 'PNG', x + CARD_WIDTH - 22, y + CARD_HEIGHT - 22, 18, 18);

                // 6. Code & PCID (Bottom Left)
                doc.setFont("courier", "bold");
                doc.setFontSize(10);
                doc.text(code.code, x + 5, y + 40);

                doc.setFont("helvetica", "normal");
                doc.setFontSize(6);
                doc.setTextColor(100, 100, 100);
                doc.text(`PCID: ${code.pcid || batch.album?.pcid || 'N/A'}`, x + 5, y + 45);
                doc.text("shellff.com/redeem", x + 5, y + 48);
            }
            
            doc.save(`Shop_Batch_${batch.batchId}_${user.id}.pdf`);
        } catch(e) { 
            console.error(e);
            alert("PDF Generation Error"); 
        } finally { 
            setIsPrinting(false); 
            setShowExportModal(false);
        }
    };

    const handleDownloadArt = (album: any) => {
        // Prioritize High-Res Print Asset if available
        let url = album.coverArt;
        if (album.printAssets) {
            if (typeof album.printAssets === 'object' && album.printAssets.front) {
                url = album.printAssets.front;
            } else if (typeof album.printAssets === 'string') {
                try {
                    const parsed = JSON.parse(album.printAssets);
                    if (parsed.front) url = parsed.front;
                } catch {}
            }
        }
        window.open(url, '_blank');
    };

    const handleDeposit = async () => {
        setIsDepositing(true);
        try {
            if (depositMethod === 'VOUCHER') {
                const res: any = await walletService.redeemVoucher(voucherCode);
                alert(res.message);
            } else {
                const provider = depositCurrency === 'NGN' ? 'paystack' : 'stripe';
                // Note: For crypto deposit, this just initiates logic on backend or shows address.
                // Assuming standard wallet logic here.
                await walletService.deposit(parseFloat(depositAmount), depositCurrency, provider, selectedNetwork);
                alert(`Deposit successful!`);
            }
            setShowDepositModal(false);
            setDepositAmount('');
            setVoucherCode('');
            loadData();
        } catch (e: any) {
            alert(e.message || 'Deposit failed');
        } finally {
            setIsDepositing(false);
        }
    };

    const openDeposit = (currency: 'USD' | 'NGN') => {
        setDepositCurrency(currency);
        setDepositMethod(currency === 'NGN' ? 'CARD' : 'CRYPTO'); // Auto-select card for NGN
        setShowDepositModal(true);
    };

    // --- FILTERS ---
    const filteredListings = listings.filter(l => 
        l.album?.title?.toLowerCase().includes(marketplaceSearch.toLowerCase()) || 
        l.targetCountry.toLowerCase().includes(marketplaceSearch.toLowerCase())
    );

    const filteredInventory = Array.isArray(inventory) ? inventory.filter(batch => 
        batch.batchId?.toLowerCase().includes(inventorySearch.toLowerCase()) ||
        batch.album?.title?.toLowerCase().includes(inventorySearch.toLowerCase()) ||
        batch.country?.toLowerCase().includes(inventorySearch.toLowerCase())
    ) : [];

    const filteredOrders = Array.isArray(orders) ? orders.filter(order => {
        const matchesSearch = order.description?.toLowerCase().includes(orderSearch.toLowerCase()) || order.id?.toLowerCase().includes(orderSearch.toLowerCase());
        const matchesFilter = orderFilter === 'ALL' || order.status?.toUpperCase() === orderFilter;
        return matchesSearch && matchesFilter;
    }) : [];

    return (
        <div className="max-w-6xl mx-auto space-y-8 animate-fade-in pb-20">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-display font-bold text-white">Shop Portal</h2>
                    <p className="text-shellff-neutral">Sourcing & Fulfillment • <span className="text-shellff-teal font-mono text-xs">SSID: {user.id}</span></p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setActiveTab('marketplace')} className={`px-4 py-2 rounded-lg font-bold text-sm ${activeTab === 'marketplace' ? 'bg-shellff-teal text-black' : 'bg-shellff-surface text-shellff-neutral border border-shellff-gray'}`}>Marketplace</button>
                    <button onClick={() => setActiveTab('inventory')} className={`px-4 py-2 rounded-lg font-bold text-sm ${activeTab === 'inventory' ? 'bg-shellff-purple text-white' : 'bg-shellff-surface text-shellff-neutral border border-shellff-gray'}`}>Inventory</button>
                    <button onClick={() => setActiveTab('orders')} className={`px-4 py-2 rounded-lg font-bold text-sm ${activeTab === 'orders' ? 'bg-shellff-purple text-white' : 'bg-shellff-surface text-shellff-neutral border border-shellff-gray'}`}>Orders</button>
                </div>
            </div>

            {/* Wallet Status */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-4 flex justify-between items-center border-l-4 border-l-shellff-purple">
                    <div>
                        <p className="text-xs text-shellff-neutral uppercase">Purchases Wallet (Global)</p>
                        <p className="text-2xl font-bold text-white">${Number(balance?.purchasesBalance ?? 0).toFixed(2)}</p>
                    </div>
                    <div className="flex gap-2">
                        <Button size="sm" onClick={() => openDeposit('USD')}><Plus size={16}/></Button>
                        <div className="h-10 w-10 bg-shellff-purple/20 rounded-full flex items-center justify-center text-shellff-purple">
                            <Globe size={20} />
                        </div>
                    </div>
                </Card>
                
                {/* Local Balance Card (Especially for Lagos Records) */}
                {(isLagosRecords || (balance?.localBalances && Object.keys(balance.localBalances).length > 0)) && (
                     <Card className="p-4 flex justify-between items-center border-l-4 border-l-shellff-teal">
                        <div>
                            <p className="text-xs text-shellff-neutral uppercase">Local Wallet (NGN)</p>
                            <p className="text-2xl font-bold text-white">₦{((balance?.localBalances as any)?.['NGN']?.available || 0).toLocaleString()}</p>
                        </div>
                        <Button size="sm" variant="secondary" onClick={() => openDeposit('NGN')}><Plus size={16}/></Button>
                    </Card>
                )}
            </div>

            {/* Marketplace View */}
            {activeTab === 'marketplace' && (
                <div className="space-y-6">
                    <div className="flex flex-col md:flex-row gap-4">
                        <Input icon="search" placeholder="Search albums or countries..." value={marketplaceSearch} onChange={e => setMarketplaceSearch(e.target.value)} className="flex-1" />
                        <div className="flex items-center gap-2 bg-shellff-dark rounded-xl px-2 border border-shellff-gray">
                            <Globe size={16} className="text-shellff-neutral ml-2" />
                            <select 
                                className="bg-transparent text-white text-sm py-3 px-2 outline-none"
                                value={marketRegionFilter}
                                onChange={e => setMarketRegionFilter(e.target.value)}
                            >
                                <option value="Global">Global Only</option>
                                {(user.country || isLagosRecords) && (
                                    <option value="Local">Global + Local ({user.country || 'NG'})</option>
                                )}
                            </select>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
                        {filteredListings.map(listing => (
                            <Card key={listing.id} className="p-0 overflow-hidden group hover:border-shellff-teal transition-colors">
                                <div className="aspect-square relative">
                                    <img src={listing.album?.coverArt} className="w-full h-full object-cover" />
                                    <div className="absolute top-2 right-2 bg-black/60 backdrop-blur px-2 py-1 rounded text-xs text-white font-bold border border-white/20">
                                        {listing.targetCountry === 'GLOBAL' ? '🌍 Global' : `🏳️ ${listing.targetCountry}`}
                                    </div>
                                </div>
                                <div className="p-4">
                                    <h4 className="font-bold text-white truncate">{listing.album?.title}</h4>
                                    <p className="text-xs text-shellff-neutral mb-3">{listing.creator?.name}</p>
                                    
                                    <div className="flex justify-between items-end mb-4">
                                        <div>
                                            <p className="text-xs text-shellff-neutral uppercase">Price/Unit</p>
                                            <p className="text-lg font-bold text-shellff-teal">{Number(listing.price || 0).toFixed(2)} {listing.currency}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-xs text-shellff-neutral uppercase">Stock</p>
                                            <p className="text-white font-mono">{listing.quantity}</p>
                                        </div>
                                    </div>
                                    
                                    <Button className="w-full" onClick={() => setSelectedListing(listing)}>Purchase Stock</Button>
                                </div>
                            </Card>
                        ))}
                        {filteredListings.length === 0 && (
                            <div className="col-span-full p-10 text-center text-shellff-neutral border-2 border-dashed border-shellff-gray rounded-xl">
                                No listings found for this region filter.
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Inventory View */}
            {activeTab === 'inventory' && (
                <div className="space-y-6">
                    <div className="max-w-md">
                        <Input icon="search" placeholder="Search by Batch ID, Album, or Country..." value={inventorySearch} onChange={e => setInventorySearch(e.target.value)} />
                    </div>

                    <div className="space-y-4">
                        {filteredInventory.map((batch: any) => (
                            <div key={batch.listingId || batch.batchId} className="bg-shellff-surface p-4 rounded-xl border border-shellff-gray flex flex-col md:flex-row md:items-center gap-6">
                                <img src={batch.album?.coverArt} className="w-16 h-16 rounded object-cover bg-shellff-dark self-start md:self-center" />
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h4 className="font-bold text-white text-lg">{batch.album?.title}</h4>
                                        <span className="text-xs bg-shellff-dark px-2 py-0.5 rounded text-shellff-neutral border border-shellff-gray font-mono">{batch.batchId}</span>
                                    </div>
                                    <p className="text-sm text-shellff-neutral mb-2">
                                        {batch.count} codes • <span className="font-bold text-white">{batch.country}</span> Market
                                    </p>
                                    {batch.album?.printAssets && (
                                        <span className="text-[10px] text-green-400 bg-green-900/20 px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                                            <CheckCircle size={10}/> High-Res Ready
                                        </span>
                                    )}
                                </div>
                                <div className="flex gap-2 self-end md:self-center">
                                    <Button size="sm" variant="primary" onClick={() => handleOpenExport(batch)} disabled={isPrinting}>
                                        <Printer size={16} className="mr-2"/> Print PDF (Rich)
                                    </Button>
                                    <Button size="sm" variant="secondary" onClick={() => handleDownloadArt(batch.album)}>
                                        <ImageIcon size={16} className="mr-2"/> Artwork
                                    </Button>
                                </div>
                            </div>
                        ))}
                        {filteredInventory.length === 0 && (
                            <div className="p-10 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl">
                                {inventory.length === 0 ? "Inventory empty. Purchase stock from the marketplace." : "No batches match your search."}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Orders View */}
            {activeTab === 'orders' && (
                <div className="space-y-6">
                    <div className="flex flex-col md:flex-row gap-4">
                        <Input icon="search" placeholder="Search orders..." value={orderSearch} onChange={e => setOrderSearch(e.target.value)} className="flex-1" />
                        <div className="flex items-center gap-2 bg-shellff-dark rounded-xl px-2 border border-shellff-gray">
                            <Filter size={16} className="text-shellff-neutral ml-2" />
                            <select 
                                className="bg-transparent text-white text-sm py-3 px-2 outline-none"
                                value={orderFilter}
                                onChange={e => setOrderFilter(e.target.value as any)}
                            >
                                <option value="ALL">All Status</option>
                                <option value="COMPLETED">Completed</option>
                                <option value="PENDING">Pending</option>
                                <option value="FAILED">Failed</option>
                            </select>
                        </div>
                    </div>

                    <Card className="p-0 overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-shellff-dark text-shellff-neutral text-xs uppercase">
                                <tr>
                                    <th className="p-4">Date</th>
                                    <th className="p-4">Description</th>
                                    <th className="p-4">Amount</th>
                                    <th className="p-4 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-shellff-gray">
                                {filteredOrders.map((order: any) => (
                                    <tr key={order.id} className="hover:bg-white/5 transition-colors">
                                        <td className="p-4 text-shellff-neutral">{new Date(order.timestamp).toLocaleString()}</td>
                                        <td className="p-4 font-bold text-white">{order.description}</td>
                                        <td className="p-4 font-mono text-red-400">{Math.abs(Number(order.amount)).toFixed(2)} {order.currency}</td>
                                        <td className="p-4 text-right">
                                            <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${order.status === 'COMPLETED' ? 'bg-green-500/10 text-green-500' : 'bg-yellow-500/10 text-yellow-500'}`}>
                                                {order.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {filteredOrders.length === 0 && (
                                    <tr><td colSpan={4} className="p-8 text-center text-shellff-neutral">No orders found.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </Card>
                </div>
            )}

            {/* Purchase Modal */}
            <Modal isOpen={!!selectedListing} onClose={() => setSelectedListing(null)} title="Purchase Stock">
                {selectedListing && (
                    <div className="space-y-6">
                        <div className="flex items-center gap-4 bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                            <img src={selectedListing.album?.coverArt} className="w-16 h-16 rounded object-cover" />
                            <div>
                                <h4 className="font-bold text-white">{selectedListing.album?.title}</h4>
                                <p className="text-xs text-shellff-neutral">{selectedListing.targetCountry} Market</p>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2">Quantity</label>
                            <div className="flex items-center gap-4">
                                <input 
                                    type="range" 
                                    min="1" 
                                    max={selectedListing.quantity} 
                                    value={purchaseQty} 
                                    onChange={e => setPurchaseQty(parseInt(e.target.value))} 
                                    className="flex-1 accent-shellff-purple" 
                                />
                                <input 
                                    type="number" 
                                    value={purchaseQty} 
                                    onChange={e => setPurchaseQty(Math.min(parseInt(e.target.value), selectedListing.quantity))} 
                                    className="w-20 bg-shellff-dark border border-shellff-gray rounded-xl px-3 py-2 text-white text-center font-bold" 
                                />
                            </div>
                        </div>

                        <div className="flex justify-between items-center p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                            <span className="text-sm text-shellff-neutral">Total Cost</span>
                            <span className="text-xl font-bold text-white">
                                {Number(purchaseQty * selectedListing.price).toFixed(2)} {selectedListing.currency}
                            </span>
                        </div>

                        <Button onClick={handlePurchase} isLoading={isPurchasing} className="w-full">Confirm Purchase</Button>
                    </div>
                )}
            </Modal>

            {/* Export Options Modal (Paper Size) */}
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

                    <Button onClick={handleDownloadPdf} isLoading={isPrinting} className="w-full bg-shellff-teal text-black hover:bg-shellff-teal/80 border-none">
                        Download PDF
                    </Button>
                </div>
            </Modal>

            {/* Deposit Modal - Replicated Logic */}
            <Modal isOpen={showDepositModal} onClose={() => setShowDepositModal(false)} title={`Add ${depositCurrency} Funds`}>
                <div className="space-y-6">
                    <div className="bg-shellff-purple/10 border border-shellff-purple/30 p-4 rounded-xl flex items-center gap-3">
                        <ShoppingBag className="text-shellff-purple" size={24} />
                        <div>
                            <p className="text-white font-bold text-sm">Top Up {depositCurrency} Wallet</p>
                            <p className="text-xs text-shellff-neutral">Funds will be available immediately for purchasing stock.</p>
                        </div>
                    </div>

                    <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray">
                        {['CRYPTO', 'CARD', 'VOUCHER'].map(m => (
                            <button 
                                key={m} 
                                onClick={() => { setDepositMethod(m as any); }}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${depositMethod === m ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}
                            >
                                {m === 'CARD' ? 'FIAT / CARD' : m}
                            </button>
                        ))}
                    </div>

                    {depositMethod === 'CRYPTO' && (
                        <div className="space-y-4">
                            <p className="text-sm text-shellff-neutral">Select a network to send USDT or SOL.</p>
                            <div className="grid grid-cols-3 gap-2">
                                {['SOLANA', 'TRON', 'BSC'].map(net => (
                                    <button 
                                        key={net}
                                        onClick={() => setSelectedNetwork(net)}
                                        className={`p-2 rounded border text-xs font-bold ${selectedNetwork === net ? 'border-shellff-teal text-shellff-teal bg-shellff-teal/10' : 'border-shellff-gray text-shellff-neutral'}`}
                                    >
                                        {net}
                                    </button>
                                ))}
                            </div>
                            <div className="bg-black p-4 rounded-xl border border-shellff-gray break-all text-center">
                                <p className="text-xs text-shellff-neutral mb-1">Deposit Address ({selectedNetwork}):</p>
                                <p className="text-white font-mono font-bold text-sm mb-2">{cryptoAddresses?.[selectedNetwork] || 'Generate via Wallet View First'}</p>
                                <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(cryptoAddresses?.[selectedNetwork] || '')}><Copy size={14} className="mr-1"/> Copy</Button>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-yellow-500 bg-yellow-500/10 p-2 rounded border border-yellow-500/20">
                                <AlertTriangle size={12}/> Send only supported tokens to this address.
                            </div>
                        </div>
                    )}

                    {depositMethod === 'CARD' && (
                        <div className="space-y-4">
                            <Input 
                                label={`Amount (${depositCurrency})`} 
                                type="number" 
                                value={depositAmount} 
                                onChange={e => setDepositAmount(e.target.value)} 
                                placeholder={depositCurrency === 'NGN' ? 'e.g. 5000' : 'e.g. 50'}
                            />
                            <Button onClick={handleDeposit} className="w-full" isLoading={isDepositing} disabled={!depositAmount}>
                                Pay with {depositCurrency === 'NGN' ? 'Paystack' : 'Stripe'}
                            </Button>
                        </div>
                    )}

                    {depositMethod === 'VOUCHER' && (
                        <div className="space-y-4">
                            <Input label="Voucher Code" placeholder="XXXX-XXXX-XXXX" value={voucherCode} onChange={e => setVoucherCode(e.target.value)} />
                            <Button onClick={handleDeposit} className="w-full" isLoading={isDepositing} disabled={!voucherCode}>Redeem Voucher</Button>
                        </div>
                    )}
                </div>
            </Modal>
        </div>
    );
};
