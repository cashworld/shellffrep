
import React, { useState } from 'react';
import { Mail, CheckCircle, ArrowRight, ShieldCheck, Loader2, Globe, Check, AtSign } from 'lucide-react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Card } from '../components/Card';
import { User } from '../types';
import { authService } from '../services/authService';
import { apiClient } from '../services/api';

interface SignupProps {
  onSignup: (user: User) => void;
  onNavigateLogin: () => void;
}

export const Signup: React.FC<SignupProps> = ({ onSignup, onNavigateLogin }) => {
  const [step, setStep] = useState<'details' | 'verify' | 'local_prompt'>('details');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  // Role defaults to listener. Can be upgraded later.
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    handle: '' // Added handle
  });
  const [otp, setOtp] = useState('');
  const [createdUser, setCreatedUser] = useState<User | null>(null);
  const [detectedPool, setDetectedPool] = useState<{active: boolean, currency: string, country: string, countryCode: string} | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  
  // Captcha State
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [isVerifyingCaptcha, setIsVerifyingCaptcha] = useState(false);

  const handleCaptcha = () => {
    if (captchaVerified) return;
    setIsVerifyingCaptcha(true);
    setTimeout(() => {
        setIsVerifyingCaptcha(false);
        setCaptchaVerified(true);
    }, 1500);
  };

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!captchaVerified) {
        setError("Please complete the captcha verification.");
        return;
    }
    
    // Validate Handle format if provided
    if (formData.handle) {
        if (!formData.handle.startsWith('@')) {
            // Auto-prepend @
            setFormData(prev => ({ ...prev, handle: '@' + prev.handle }));
        }
    }

    setIsLoading(true);
    try {
        const response = await authService.sendOtp(formData.email, 'signup');
        if (response.devCode) {
            setDevCode(response.devCode);
        }
        setStep('verify');
    } catch (err: any) {
        setError(err?.message || "Registration failed. Please try again.");
    } finally {
        setIsLoading(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
        const isValid = await authService.verifyOtp(formData.email, otp);
        if (isValid) {
            const newUser = await authService.register({
                name: formData.name,
                email: formData.email,
                password: formData.password,
                handle: formData.handle || undefined, // Send if set
                role: 'listener', // Forced default
            });
            
            setCreatedUser(newUser);
            
            // Auto-login to set cookies
            await authService.login(formData.email, formData.password);
            
            try {
                // Post-Registration Geo-Check
                const geoRes = await fetch('https://ipapi.co/json/');
                const geoData = await geoRes.json();
                const poolCheck = await apiClient.get<any>(`/admin/revenue/pool-check/${geoData.country_code}`);
                
                if (poolCheck.active) {
                    setDetectedPool({ 
                        active: true, 
                        currency: poolCheck.currency, 
                        country: poolCheck.country, 
                        countryCode: geoData.country_code 
                    });
                    setStep('local_prompt');
                } else {
                    onSignup({ ...newUser, isAuthenticated: true });
                }
            } catch (e) {
                onSignup({ ...newUser, isAuthenticated: true });
            }
        } else {
            setError("Invalid OTP code. Try 123456.");
        }
    } catch (err) {
        setError("Verification failed.");
    } finally {
        setIsLoading(false);
    }
  };

  const handleConfirmLocalMarket = async () => {
      if (!detectedPool || !createdUser) return;
      setIsLoading(true);
      try {
          await apiClient.post('/users/setup-local-wallets', { 
              currency: detectedPool.currency,
              countryCode: detectedPool.countryCode
          });
          onSignup({ ...createdUser, isAuthenticated: true, preferredEconomy: detectedPool.currency, homeCountry: detectedPool.countryCode });
      } catch (e) {
          onSignup({ ...createdUser, isAuthenticated: true });
      } finally {
          setIsLoading(false);
      }
  };

  return (
    <div className="min-h-screen bg-shellff-dark flex items-center justify-center p-4 bg-[url('https://picsum.photos/1920/1080?blur=10')] bg-cover bg-center relative">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm"></div>
      
      <div className="relative z-10 w-full max-w-md space-y-8 animate-fade-in">
        <div className="text-center">
          <h1 className="text-4xl font-display font-bold text-white mb-1">Create Account</h1>
          <p className="text-shellff-neutral">Join the Web3 music revolution.</p>
        </div>

        <Card className="p-8 shadow-2xl border-shellff-teal/30">
          
          {step === 'details' && (
            <form onSubmit={handleDetailsSubmit} className="space-y-5 animate-fade-in">
              <Input 
                label="Full Name" 
                placeholder="e.g. John Doe"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                required
              />
              
              <Input 
                label="Handle (Optional)" 
                placeholder="@username"
                value={formData.handle}
                onChange={(e) => setFormData({...formData, handle: e.target.value})}
              />
              
              <Input 
                label="Email Address" 
                placeholder="e.g. john@example.com"
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                type="email"
                required
              />

              <Input 
                label="Password" 
                placeholder="••••••••"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
                required
              />

              <div 
                onClick={handleCaptcha}
                className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-all select-none
                   ${captchaVerified 
                      ? 'bg-green-500/10 border-green-500/50 text-green-500' 
                      : 'bg-shellff-dark border-shellff-gray hover:border-shellff-neutral'}
                `}
              >
                  <div className={`h-6 w-6 rounded border flex items-center justify-center
                      ${captchaVerified ? 'bg-green-500 border-green-500 text-white' : 'border-shellff-neutral'}
                  `}>
                      {isVerifyingCaptcha ? (
                          <Loader2 size={14} className="animate-spin text-shellff-teal" />
                      ) : captchaVerified ? (
                          <CheckCircle size={14} />
                      ) : null}
                  </div>
                  <span className={`text-sm ${captchaVerified ? 'font-bold' : 'text-shellff-neutral'}`}>
                      {captchaVerified ? "I am human" : "I am not a robot"}
                  </span>
                  <div className="flex-1 text-right">
                      <ShieldCheck size={18} className={`${captchaVerified ? 'text-green-500' : 'text-shellff-gray'}`} />
                  </div>
              </div>

              {error && <p className="text-red-500 text-sm">{error}</p>}

              <Button type="submit" className="w-full" size="lg" variant="primary" isLoading={isLoading}>
                Verify Email <ArrowRight size={16} className="ml-2"/>
              </Button>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerifySubmit} className="space-y-6 text-center animate-fade-in">
               <div className="h-14 w-14 bg-shellff-teal/20 text-shellff-teal rounded-full flex items-center justify-center mx-auto mb-2 border border-shellff-teal/50">
                  <Mail size={24} />
               </div>
               <div>
                  <h3 className="text-xl font-bold text-white">Verify Email</h3>
                  <p className="text-sm text-shellff-neutral mt-1">We sent a code to {formData.email}</p>
               </div>

               {devCode && (
                  <div className="bg-shellff-purple/20 border border-shellff-purple/50 rounded-lg p-3">
                     <p className="text-xs text-shellff-neutral mb-1">Testing Mode - Your verification code:</p>
                     <p className="text-2xl font-mono font-bold text-shellff-purple tracking-widest">{devCode}</p>
                  </div>
               )}

               <Input 
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="text-center text-2xl tracking-[0.5em] font-mono"
                  maxLength={6}
                  autoFocus
               />

               {error && <p className="text-red-500 text-sm bg-red-500/10 p-2 rounded">{error}</p>}

               <Button type="submit" className="w-full" size="lg" variant="primary" isLoading={isLoading}>
                  Complete Registration
               </Button>
            </form>
          )}

          {step === 'local_prompt' && (
              <div className="space-y-6 text-center animate-fade-in">
                  <div className="mx-auto w-16 h-16 bg-shellff-teal/20 text-shellff-teal rounded-full flex items-center justify-center border border-shellff-teal/50 mb-4">
                      <Globe size={32} />
                  </div>
                  <div>
                      <h3 className="text-xl font-bold text-white">Welcome to {detectedPool?.country}! 🇳🇬</h3>
                      <p className="text-sm text-shellff-neutral mt-2">
                          We detected you are in a supported Local Market. Would you like to add local currency wallets to your account?
                      </p>
                  </div>

                  <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-left space-y-3">
                      <div className="flex items-center gap-3">
                          <Check size={16} className="text-shellff-teal" />
                          <span className="text-xs text-white">Add Local {detectedPool?.currency} Purchases Wallet</span>
                      </div>
                      <div className="flex items-center gap-3">
                          <Check size={16} className="text-shellff-teal" />
                          <span className="text-xs text-white">Add Local {detectedPool?.currency} Earnings Wallet</span>
                      </div>
                      <div className="flex items-center gap-3">
                          <Check size={16} className="text-shellff-teal" />
                          <span className="text-xs text-white">Add Local {detectedPool?.currency} Ticket Rewards</span>
                      </div>
                      <div className="h-px bg-white/10 w-full my-1"></div>
                      <div className="flex items-center gap-3 opacity-60">
                          <Check size={16} className="text-shellff-neutral" />
                          <span className="text-xs text-white">Keep Global USD Wallets Intact</span>
                      </div>
                  </div>

                  <div className="flex flex-col gap-3">
                      <Button onClick={handleConfirmLocalMarket} isLoading={isLoading} className="w-full">
                          Add Local Market
                      </Button>
                      <button 
                          onClick={() => onSignup({ ...createdUser!, isAuthenticated: true })} 
                          className="text-xs text-shellff-neutral hover:text-white underline"
                      >
                          Use Global USD Only
                      </button>
                  </div>
              </div>
          )}

          <div className="text-center pt-2 border-t border-shellff-gray mt-6">
             <p className="text-sm text-shellff-neutral">
                Already have an account?{' '}
                <button 
                  type="button" 
                  onClick={onNavigateLogin}
                  className="text-shellff-teal hover:underline font-medium"
                >
                  Log In
                </button>
             </p>
          </div>
        </Card>
      </div>
    </div>
  );
};