
import React, { useState, useEffect, useMemo } from 'react';
import { ArrowUpRight, CreditCard, Coins, History, CheckCircle, ShieldAlert, Plus, Wallet as WalletIcon, Copy, Lock, Unlock, HelpCircle, Link as LinkIcon, Power, ShoppingBag, Download, Activity, Globe, RefreshCw, Send, Zap, Ticket, ArrowRightLeft, AlertTriangle, Repeat, Info, Shield, Clock, Star, Loader2, Flame } from 'lucide-react';
import { BalanceCard, Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Modal } from '../components/Modal';
import type { WalletBalance, Transaction, User, PayoutMethod, CurrencyConfig, PaymentProvider, TicketWallet, TerritoryPool, SpendOption } from '../types';
import { walletService } from '../services/walletService';
import { adminService } from '../services/adminService';
import { authService } from '../services/authService'; 
import bs58 from 'bs58';
import * as nacl from 'tweetnacl';
import { apiClient } from '../services/api';
import QRCode from 'qrcode';

interface WalletProps {
    user: User;
}

export const Wallet: React.FC<WalletProps> = ({ user }) => {
  const [balance, setBalance] = useState<WalletBalance>({ shc: 0, sol: 0, fiat: 0, purchasesBalance: 0, usdLocked: 0, qualifiedStreams: 0, streamsReceived: 0, softLocked: 0, isFrozen: false, cryptoAddresses: {}, localBalances: {}, virtualShc: 0 });
  const [ticketWallet, setTicketWallet] = useState<TicketWallet | undefined>(user.ticketWallet);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pools, setPools] = useState<TerritoryPool[]>([]);
  
  // Phase 3 State
  const [spendOptions, setSpendOptions] = useState<SpendOption[]>([]);
  const [exchangeRate, setExchangeRate] = useState(0.01);
  const [isSpending, setIsSpending] = useState(false);
  const [showSpendModal, setShowSpendModal] = useState(false);
  
  // Modals
  const [showDeposit, setShowDeposit] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [showSweep, setShowSweep] = useState<{ currency: string, amount: number } | null>(null);
  const [showClaim, setShowClaim] = useState(false);
  
  // Deposit Flow
  const [depositStep, setDepositStep] = useState<'method' | 'address'>('method');
  const [generatedAddress, setGeneratedAddress] = useState<{ address: string, expiresAt: string } | null>(null);
  const [qrCode, setQrCode] = useState('');
  
  // Transfer to Tickets
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferCurrency, setTransferCurrency] = useState('USD');

  // States
  const [isProcessing, setIsProcessing] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [claimAmount, setClaimAmount] = useState('');
  const [withdrawCurrency, setWithdrawCurrency] = useState<string>('USD');
  const [selectedPayoutMethod, setSelectedPayoutMethod] = useState<string>('');
  const [connectedAddress, setConnectedAddress] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  useEffect(() => {
      loadWalletData();
      adminService.getRevenuePools().then(data => {
          setPools(Array.isArray(data) ? data : Object.values(data || {}));
      }).catch(() => {
          setPools([]);
      });
      adminService.getSystemConfig().then(c => {
          if (c.spendConfig) setSpendOptions(c.spendConfig);
          if (c.projectedExchangeRate) setExchangeRate(c.projectedExchangeRate);
      }).catch(() => {});
  }, [user.id]);

  const loadWalletData = async () => {
      try {
          const bal: any = await walletService.getBalance();
          const txs = await walletService.getTransactions();
          setBalance(bal);
          setTransactions(txs);
          setConnectedAddress(bal.externalWalletAddress || null);
          const profile = await authService.getProfile();
          if (profile) setTicketWallet(profile.ticketWallet);
      } catch (err) {
          console.error('[Wallet] Failed to load wallet data:', err);
      }
  };

  const handleGenerateDeposit = async () => {
      setIsProcessing(true);
      try {
          const res = await apiClient.post<{address: string, expiresAt: string}>('/wallet/deposit-address');
          setGeneratedAddress(res);
          const qr = await QRCode.toDataURL(res.address);
          setQrCode(qr);
          setDepositStep('address');
      } catch (e) {
          alert("Failed to generate address");
      } finally {
          setIsProcessing(false);
      }
  };

  const handleSweep = async () => {
      if (!showSweep) return;
      setIsProcessing(true);
      try {
          await walletService.sweepToGlobal(showSweep.currency, showSweep.amount);
          alert(`Successfully converted ${showSweep.amount} ${showSweep.currency} to Global USD.`);
          setShowSweep(null);
          loadWalletData();
      } catch (e: any) {
          alert(e.message || "Sweep failed");
      } finally {
          setIsProcessing(false);
      }
  };

  const handleClaimShc = async () => {
      if (!claimAmount) return;
      setIsProcessing(true);
      try {
          await walletService.claimShc(parseFloat(claimAmount));
          alert(`Claim request for ${claimAmount} SHC submitted! Check transaction history for status.`);
          setShowClaim(false);
          setClaimAmount('');
          loadWalletData();
      } catch (e: any) {
          alert(e.message || 'Claim failed');
      } finally {
          setIsProcessing(false);
      }
  };

  const handleWithdraw = async () => {
      if (!withdrawAmount || !selectedPayoutMethod) return;
      const safePools = Array.isArray(pools) ? pools : [];
      const pool = safePools.find(p => p.currency === withdrawCurrency);
      const isNative = pool?.code === user.homeCountry;
      if (!isNative && withdrawCurrency !== 'USD') return alert("Non-resident withdrawal restricted. Please use 'Sweep to Global' first.");
      if (isNative && user.kycStatus !== 'verified') return alert("Native withdrawals require KYC verification. Please visit Settings.");
      setIsProcessing(true);
      try {
          const res: any = await walletService.withdraw(parseFloat(withdrawAmount), withdrawCurrency, selectedPayoutMethod);
          alert(res.message);
          setShowWithdraw(false);
          loadWalletData();
      } catch (e: any) {
          alert(e.message || 'Withdrawal failed');
      } finally {
          setIsProcessing(false);
      }
  };
  
  const handleSpend = async (option: SpendOption) => {
      if (!confirm(`Spend ${option.cost} vSHC for ${option.label}?`)) return;
      setIsSpending(true);
      try {
          await apiClient.post('/wallet/spend-virtual', { actionId: option.id });
          alert(`Redeemed: ${option.label}`);
          loadWalletData();
          setShowSpendModal(false);
      } catch(e: any) {
          alert(e.message || "Spend failed");
      } finally {
          setIsSpending(false);
      }
  };

  const handleTransferToTickets = async () => {
      if (!transferAmount) return;
      setIsProcessing(true);
      try {
          const res: any = await apiClient.post('/wallet/ticket/transfer', { amount: parseFloat(transferAmount), currency: transferCurrency });
          if (res.error) throw new Error(res.error);
          alert('Funds converted to Sparks/Tickets!');
          setShowTransfer(false);
          setTransferAmount('');
          loadWalletData();
      } catch (e: any) { alert(e.message || 'Transfer failed'); } finally { setIsProcessing(false); }
  };

  const purchaseBalances = [
      { currency: 'USD', amount: Number(balance.purchasesBalance || 0), isGlobal: true },
      ...Object.entries(balance.localBalances || {}).map(([curr, bal]: [string, any]) => ({ currency: curr, amount: Number(bal?.purchases || 0), isGlobal: false }))
  ].filter(b => b.isGlobal || b.amount > 0);

  const earningBalances = [
      { currency: 'USD', amount: Number(balance.fiat || 0), locked: Number(balance.usdLocked || 0), isNative: true },
      ...Object.entries(balance.localBalances || {}).map(([curr, bal]: [string, any]) => ({ currency: curr, amount: Number(bal?.available || 0), locked: Number(bal?.locked || 0), isNative: bal.isNative }))
  ].filter(b => b.amount > 0 || b.locked > 0);

  const vShcValue = (balance.virtualShc || 0) * (exchangeRate / 100);

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl mx-auto pb-20">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-display font-bold text-white">My Wallet</h2>
        {!connectedAddress && <Button size="sm" variant="secondary" onClick={() => {}} isLoading={isConnecting}><WalletIcon size={16} className="mr-2"/> Connect Phantom</Button>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card className="p-6 border-shellff-purple/30 relative overflow-hidden bg-gradient-to-br from-shellff-surface to-shellff-dark flex flex-col">
            <div className="absolute top-0 right-0 p-4 opacity-10"><ShoppingBag size={64} className="text-white" /></div>
            <div className="relative z-10 flex-1">
                <h3 className="text-shellff-purple text-sm font-bold uppercase tracking-wider mb-4 flex items-center gap-2">Purchases Wallet</h3>
                <div className="space-y-4 mb-4">
                    {purchaseBalances.map((b, idx) => (
                        <div key={b.currency} className={`flex justify-between items-end ${idx !== purchaseBalances.length -1 ? 'border-b border-white/10 pb-2' : ''}`}>
                            <div><p className="text-[10px] text-shellff-neutral uppercase tracking-widest">{b.currency === 'USD' ? 'Global' : 'Local'} Balance</p><p className="text-2xl font-display font-bold text-white">{b.amount.toLocaleString()} <span className="text-sm text-shellff-purple">{b.currency}</span></p></div>
                            {b.amount > 0 && <button onClick={() => { setTransferCurrency(b.currency); setShowTransfer(true); }} className="text-[10px] bg-shellff-purple/20 text-shellff-purple px-2 py-1 rounded hover:bg-shellff-purple/40 transition-colors">To Tickets</button>}
                        </div>
                    ))}
                </div>
            </div>
            <Button size="sm" onClick={() => { setDepositStep('method'); setShowDeposit(true); }} className="w-full relative z-10"><Plus size={16} className="mr-2"/> Add Funds</Button>
        </Card>

        {/* Updated SHC Card with Virtual Balance */}
        <Card className="p-6 border-shellff-teal/30 relative overflow-hidden bg-gradient-to-br from-shellff-surface to-teal-900/10">
            <div className="absolute top-0 right-0 p-4 opacity-10"><Zap size={64} className="text-shellff-teal" /></div>
            <div className="relative z-10">
                <div className="flex justify-between items-start mb-2">
                    <h3 className="text-shellff-teal text-sm font-bold uppercase tracking-wider flex items-center gap-2">Mining Wallet</h3>
                    <span className="text-[10px] bg-shellff-teal/20 text-shellff-teal px-2 py-0.5 rounded font-bold">Phase 3</span>
                </div>
                <div className="mb-4">
                    <p className="text-3xl font-display font-bold text-white">{(balance.virtualShc ?? 0).toLocaleString()} <span className="text-sm">vSHC</span></p>
                    <p className="text-xs text-shellff-neutral mt-1">≈ ${vShcValue.toFixed(2)} USD (Projected)</p>
                </div>
                
                {spendOptions.length > 0 ? (
                    <Button size="sm" variant="secondary" onClick={() => setShowSpendModal(true)} className="w-full border-shellff-teal text-shellff-teal hover:bg-shellff-teal/10">
                        <Flame size={16} className="mr-2"/> Spend & Burn
                    </Button>
                ) : (
                    <Button size="sm" variant="secondary" onClick={() => setShowClaim(true)} className="w-full border-shellff-purple text-shellff-purple hover:bg-shellff-purple/10">
                        <ArrowUpRight size={16} className="mr-2"/> Claim On-Chain
                    </Button>
                )}
            </div>
        </Card>

        <Card className="p-6 border-shellff-teal/30 relative overflow-hidden bg-gradient-to-br from-shellff-surface to-shellff-dark">
            <div className="absolute top-0 right-0 p-4 opacity-10"><Ticket size={64} className="text-shellff-teal" /></div>
            <div className="relative z-10">
                <h3 className="text-shellff-teal text-sm font-bold uppercase tracking-wider mb-4 flex items-center gap-2">Ticket Wallet</h3>
                <div className="mb-4"><p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Global Sparks</p><p className="text-3xl font-display font-bold text-white">{(ticketWallet?.balance ?? 0).toLocaleString()} <span className="text-sm">Pts</span></p></div>
                <div className="space-y-2">
                    {Object.entries(ticketWallet?.localBalances || {}).map(([curr, amt]) => (<div key={curr} className="flex justify-between items-center text-xs text-shellff-neutral bg-black/30 px-3 py-2 rounded"><span>{curr} Local Tickets</span><span className="font-bold text-white">{amt.toLocaleString()}</span></div>))}
                    {(!ticketWallet?.localBalances || Object.keys(ticketWallet.localBalances).length === 0) && (<div className="text-[10px] text-shellff-neutral italic">No local ticket rewards.</div>)}
                </div>
            </div>
        </Card>
      </div>

      <Card className="p-6 border-shellff-teal/30 relative overflow-hidden bg-gradient-to-br from-shellff-surface to-shellff-dark">
            <div className="absolute top-0 right-0 p-4 opacity-10"><CreditCard size={64} className="text-white" /></div>
            <div className="relative z-10">
                <h3 className="text-shellff-teal text-sm font-bold uppercase tracking-wider mb-6">Earnings Wallet (Territory Pools)</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {earningBalances.map((b) => (
                        <div key={b.currency} className="p-4 rounded-xl border border-shellff-gray bg-shellff-dark/50 hover:border-shellff-teal/50 transition-colors">
                            <div className="flex justify-between items-center mb-3"><span className="font-bold text-white text-sm">{b.currency === 'USD' ? 'Global Pool' : `${b.currency} Pool`}</span>{!b.isNative && (<span className="text-[8px] bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded flex items-center gap-1 border border-blue-500/30 uppercase font-bold"><Globe size={10} /> Foreign</span>)}</div>
                            <div className="flex justify-between items-end"><div><p className="text-xl font-mono text-shellff-teal font-bold">{b.amount.toLocaleString()} {b.currency}</p>{b.locked > 0 && <p className="text-[10px] text-yellow-500 mt-1">Pending: {b.locked}</p>}</div><div className="flex gap-2">{!b.isNative && (<Button size="sm" variant="secondary" className="h-8 px-2 text-[10px] border-blue-500 text-blue-400" onClick={() => setShowSweep({ currency: b.currency, amount: b.amount })}><Repeat size={14} className="mr-1"/> Sweep</Button>)}<Button size="sm" variant="secondary" className="h-8 px-2 text-[10px]" onClick={() => { setWithdrawCurrency(b.currency); setShowWithdraw(true); }} disabled={b.amount <= 0}>Withdraw</Button></div></div>
                        </div>
                    ))}
                </div>
            </div>
        </Card>

      <Modal isOpen={!!showSweep} onClose={() => setShowSweep(null)} title="Sweep to Global USD">{showSweep && (<div className="space-y-6"><div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded-xl flex gap-3"><Repeat className="text-blue-400 shrink-0 mt-1" size={24} /><div><p className="text-white font-bold text-sm">Currency Conversion</p><p className="text-xs text-shellff-neutral">As a non-resident of the {showSweep.currency} pool, you must convert these earnings to Global USD to withdraw.</p></div></div><div className="flex justify-between text-sm"><span className="text-shellff-neutral">From</span><span className="font-bold text-white">{showSweep.amount} {showSweep.currency}</span></div><div className="flex gap-2"><Button variant="ghost" onClick={() => setShowSweep(null)} className="flex-1">Cancel</Button><Button onClick={handleSweep} isLoading={isProcessing} className="flex-1 bg-blue-600 border-none">Confirm Sweep</Button></div></div>)}</Modal>
      
      {/* DEPOSIT MODAL UPDATED */}
      <Modal isOpen={showDeposit} onClose={() => setShowDeposit(false)} title="Add Funds">
          {depositStep === 'method' && (
              <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                      <button onClick={handleGenerateDeposit} className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray hover:border-shellff-teal text-left flex flex-col items-center gap-2 group">
                          <div className="h-12 w-12 rounded-full bg-shellff-teal/20 text-shellff-teal flex items-center justify-center group-hover:scale-110 transition-transform"><Coins size={24}/></div>
                          <span className="font-bold text-white">Crypto (SOL/USDC)</span>
                          <span className="text-xs text-shellff-neutral">Instant</span>
                      </button>
                       <button className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray hover:border-shellff-purple text-left flex flex-col items-center gap-2 group opacity-50 cursor-not-allowed">
                          <div className="h-12 w-12 rounded-full bg-shellff-purple/20 text-shellff-purple flex items-center justify-center"><CreditCard size={24}/></div>
                          <span className="font-bold text-white">Credit Card</span>
                          <span className="text-xs text-shellff-neutral">Coming Soon</span>
                      </button>
                  </div>
              </div>
          )}

          {depositStep === 'address' && generatedAddress && (
              <div className="text-center space-y-6">
                  <div className="bg-white p-4 rounded-xl inline-block mx-auto">
                      <img src={qrCode} alt="QR" className="w-48 h-48" />
                  </div>
                  <div>
                      <p className="text-sm text-shellff-neutral mb-2">Send SOL to this address:</p>
                      <div className="flex items-center gap-2 bg-shellff-dark p-3 rounded-xl border border-shellff-gray justify-center font-mono text-sm break-all">
                          {generatedAddress.address}
                          <Copy size={16} className="cursor-pointer text-shellff-teal shrink-0" onClick={() => navigator.clipboard.writeText(generatedAddress.address)}/>
                      </div>
                  </div>
                  <div className="p-3 bg-yellow-500/10 text-yellow-500 rounded-lg text-xs flex items-center justify-center gap-2">
                      <Clock size={14}/> Address valid for 60 minutes.
                  </div>
                  <p className="text-xs text-shellff-neutral">Do not send SPL tokens to this address yet. Only Native SOL supported.</p>
                  <Button variant="ghost" onClick={() => setShowDeposit(false)}>Close</Button>
              </div>
          )}
          
          {isProcessing && depositStep === 'method' && (
              <div className="py-10 text-center text-shellff-teal flex flex-col items-center gap-2">
                  <Loader2 size={32} className="animate-spin" />
                  Generating Secure Address...
              </div>
          )}
      </Modal>
      
      {/* SPEND MODAL */}
      <Modal isOpen={showSpendModal} onClose={() => setShowSpendModal(false)} title="Redeem Mining Rewards">
          <div className="space-y-4">
               <div className="bg-shellff-dark p-4 rounded-xl text-center">
                   <p className="text-xs text-shellff-neutral">Available Balance</p>
                   <p className="text-2xl font-bold text-white">{(balance.virtualShc ?? 0).toLocaleString()} vSHC</p>
               </div>
               <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar">
                   {spendOptions.map(opt => (
                       <button 
                           key={opt.id}
                           onClick={() => handleSpend(opt)}
                           disabled={(balance.virtualShc ?? 0) < opt.cost || isSpending}
                           className="w-full p-4 rounded-xl border border-shellff-gray hover:border-shellff-teal bg-shellff-surface flex justify-between items-center group disabled:opacity-50"
                       >
                           <div className="text-left">
                               <p className="font-bold text-white">{opt.label}</p>
                               <p className="text-xs text-shellff-neutral">{opt.type} • {opt.cost} vSHC</p>
                           </div>
                           <div className="p-2 bg-shellff-dark rounded-lg text-shellff-teal group-hover:scale-110 transition-transform">
                               {opt.type === 'BOOST' ? <Zap size={18}/> : opt.type === 'AD_FREE' ? <Shield size={18}/> : <Star size={18}/>}
                           </div>
                       </button>
                   ))}
               </div>
          </div>
      </Modal>

      <Modal isOpen={showTransfer} onClose={() => setShowTransfer(false)} title="Top Up Tickets"><div className="space-y-6"><div className="bg-shellff-teal/10 border border-shellff-teal/30 p-4 rounded-xl flex gap-3"><Ticket className="text-shellff-teal shrink-0 mt-1" size={24} /><div><p className="text-white font-bold text-sm">Convert to Sparks/Tickets</p><p className="text-xs text-shellff-neutral">Move funds from your {transferCurrency} Purchases Wallet to your Ticket Wallet.</p></div></div><Input label={`Amount to Transfer (${transferCurrency})`} type="number" value={transferAmount} onChange={e => setTransferAmount(e.target.value)} placeholder="0.00" /><Button onClick={handleTransferToTickets} isLoading={isProcessing} className="w-full" disabled={!transferAmount}>Convert Now</Button></div></Modal>
      <Modal isOpen={showClaim} onClose={() => setShowClaim(false)} title="Claim SHC Rewards"><div className="space-y-6"><div className="bg-shellff-purple/10 border border-shellff-purple/30 p-4 rounded-xl flex gap-3"><Zap className="text-shellff-purple shrink-0 mt-1" size={24} /><div><p className="text-white font-bold text-sm">On-Chain Token Withdrawal</p></div></div>{!connectedAddress ? (<div className="text-center py-4 bg-red-500/10 border border-red-500/20 rounded-xl"><ShieldAlert className="mx-auto mb-2 text-red-500" /><p className="text-sm text-white font-bold">No Wallet Linked</p><Button size="sm" onClick={() => {}}>Link Wallet Now</Button></div>) : (<div className="space-y-4"><Input label="Amount to Claim" type="number" value={claimAmount} onChange={e => setClaimAmount(e.target.value)} placeholder="0.00" /><Button onClick={handleClaimShc} isLoading={isProcessing} className="w-full" disabled={!claimAmount || parseFloat(claimAmount) > balance.shc}>Withdraw SHC</Button></div>)}</div></Modal>
      <Modal isOpen={showWithdraw} onClose={() => setShowWithdraw(false)} title={`Withdraw ${withdrawCurrency}`}><div className="space-y-6"><Input label="Amount" type="number" value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value)} /><Button onClick={handleWithdraw} isLoading={isProcessing} className="w-full" disabled={!selectedPayoutMethod || !withdrawAmount}>Initialize Payout</Button></div></Modal>
    </div>
  );
};
