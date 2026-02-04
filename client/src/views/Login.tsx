
import React, { useState } from 'react';
import { ArrowLeft, Mail, ShieldCheck, User as UserIcon, Mic2, Shield, ShoppingBag, ArrowRight, Loader2, Briefcase, Globe } from 'lucide-react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Card } from '../components/Card';
import { User } from '../types';
import { authService } from '../services/authService';

interface LoginProps {
  onLogin: (user: User) => void;
  onNavigateSignup: () => void;
}

type LoginStep = 'credentials' | 'otp' | 'forgot_request' | 'forgot_reset';

// Updated Demo Personas with strict role definitions
const DEMO_USERS = [
  {
    id: 'u-admin',
    name: 'Admin (System)',
    email: 'admin@shellff.com',
    role: 'admin',
    availableRoles: ['admin', 'listener', 'creator', 'shop'],
    avatar: 'https://ui-avatars.com/api/?name=Admin&background=000&color=fff',
    icon: Shield
  },
  {
    id: 'u-manager',
    name: 'Senior Manager (Demo)',
    email: 'manager@shellff.com',
    role: 'manager', 
    availableRoles: ['manager'],
    avatar: 'https://ui-avatars.com/api/?name=Manager&background=333&color=fff',
    icon: Briefcase
  },
  {
    id: 'u-c1',
    name: 'Cyberwave (Creator)',
    email: 'artist1@shellff.com',
    role: 'creator',
    availableRoles: ['creator', 'listener'], 
    sci: 'SCI-88291',
    avatar: 'https://ui-avatars.com/api/?name=Cyberwave&background=9B5DE5&color=fff',
    icon: Mic2
  },
  {
    id: 'u-shop1',
    name: 'Vinyl Haven (Shop)',
    email: 'shop1@shellff.com',
    role: 'shop',
    availableRoles: ['shop', 'listener'],
    avatar: 'https://ui-avatars.com/api/?name=Vinyl+Haven&background=00F5D4&color=000',
    icon: ShoppingBag
  },
  {
    id: 'u-l1',
    name: 'Alice (Listener)',
    email: 'alice@shellff.com',
    role: 'listener',
    availableRoles: ['listener'],
    avatar: 'https://ui-avatars.com/api/?name=Alice&background=random',
    icon: UserIcon
  },
  {
    id: 'u-adebayo',
    name: 'Adebayo (NG Listener)',
    email: 'adebayo@shellff.com',
    role: 'listener',
    availableRoles: ['listener'],
    avatar: 'https://images.unsplash.com/photo-1506277886164-e25aa3f4ef7f?auto=format&fit=crop&w=150&q=80',
    icon: Globe,
    homeCountry: 'NG',
    preferredEconomy: 'NGN'
  }
];

export const Login: React.FC<LoginProps> = ({ onLogin, onNavigateSignup }) => {
  const [step, setStep] = useState<LoginStep>('credentials');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form Data
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  // Temp state to hold verified user before final login
  const [verifiedUser, setVerifiedUser] = useState<any>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  
  // Bootstrap state
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(false);
  const [bootstrapMessage, setBootstrapMessage] = useState<string | null>(null);

  // Check if bootstrap is needed on mount
  React.useEffect(() => {
    fetch('/api/v1/bootstrap/status')
      .then(res => res.json())
      .then(data => setNeedsBootstrap(data.needsBootstrap))
      .catch(() => setNeedsBootstrap(false));
  }, []);

  const handleBootstrap = async () => {
    setBootstrapping(true);
    setBootstrapMessage(null);
    try {
      const res = await fetch('/api/v1/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data.success) {
        setBootstrapMessage(data.message);
        setNeedsBootstrap(false);
      } else {
        setBootstrapMessage(data.message || 'Bootstrap failed');
      }
    } catch (err: any) {
      setBootstrapMessage(err.message || 'Bootstrap failed');
    } finally {
      setBootstrapping(false);
    }
  };

  // Step 1: Validate Credentials & Send OTP
  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const user = await authService.validateCredentials(email, password);
      
      if (user) {
        const response = await authService.sendOtp(email, 'login');
        if (response.devCode) {
          setDevCode(response.devCode);
        }
        setVerifiedUser(user);
        setStep('otp');
      } else {
        setError('Invalid email or password. Please check your credentials.');
      }
    } catch (err: any) {
      const message = err?.response?.data?.message || err?.message || 'Connection failed. Please try again.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2: Verify OTP & Login
  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const isValid = await authService.verifyOtp(email, otp);
      if (isValid) {
        // OTP verified - now complete login with password
        const loggedInUser = await authService.login(email, password);
        if (loggedInUser) {
          onLogin({ ...loggedInUser, isAuthenticated: true });
        } else {
          setError('Login failed after OTP verification.');
        }
      } else {
        setError('Invalid verification code. Please try again.');
      }
    } catch (err) {
      setError('Verification failed.');
    } finally {
        setIsLoading(false);
    }
  };

  // Quick Login Handler - Now uses real backend authentication
  const handleDemoLogin = async (demoUser: typeof DEMO_USERS[0]) => {
      setIsLoading(true);
      setError(null);
      try {
          // Use actual password for demo accounts
          const loggedInUser = await authService.login(demoUser.email, 'shellff123');
          if (loggedInUser) {
              onLogin(loggedInUser);
          } else {
              // Fallback if user doesn't exist in DB yet
              setError('Demo user not found. Please register first.');
          }
      } catch (err: any) {
          console.error('Demo login failed:', err);
          setError(err?.message || 'Login failed. Please try again.');
      } finally {
          setIsLoading(false);
      }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await authService.sendOtp(email, 'reset');
      if (response.devCode) {
        setDevCode(response.devCode);
      }
      setStep('forgot_reset');
    } catch (err) {
      setError('Could not send reset link.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const success = await authService.confirmPasswordReset(email, otp, newPassword);
      if (success) {
        alert('Password reset successful. Please login.');
        setStep('credentials');
        setPassword('');
        setOtp('');
      } else {
        setError('Invalid code.');
      }
    } catch (err) {
        setError('Reset failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-shellff-dark flex items-center justify-center p-4 bg-[url('https://picsum.photos/1920/1080?blur=10')] bg-cover bg-center relative">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm"></div>
      
      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8 animate-fade-in items-center">
        
        {/* Left Column: Branding & Demo Buttons */}
        <div className="space-y-8 order-2 md:order-1">
            <div className="text-center md:text-left">
                <h1 className="text-5xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-shellff-purple to-shellff-teal mb-2">
                    Shellff
                </h1>
                <p className="text-shellff-neutral text-lg">Unified Music Economy</p>
                <p className="text-sm text-gray-500 mt-2 max-w-sm">One account, infinite possibilities. Stream, Create, and Trade in a decentralized ecosystem.</p>
            </div>

            <div className="bg-shellff-surface/50 border border-shellff-gray rounded-2xl p-6 backdrop-blur-md">
                <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-4 text-center md:text-left">⚡ Quick Access (Demo)</h3>
                <div className="grid gap-3">
                    {DEMO_USERS.map(u => {
                        const Icon = u.icon;
                        return (
                            <button 
                                key={u.id}
                                onClick={() => handleDemoLogin(u as any)}
                                className="flex items-center gap-3 p-3 rounded-xl bg-shellff-dark border border-shellff-gray hover:border-shellff-purple hover:bg-white/5 transition-all text-left group"
                            >
                                <div className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${u.role === 'admin' ? 'bg-red-500/20 text-red-500' : u.role === 'creator' ? 'bg-shellff-purple/20 text-shellff-purple' : u.role === 'shop' ? 'bg-shellff-teal/20 text-shellff-teal' : u.role === 'manager' ? 'bg-blue-500/20 text-blue-500' : 'bg-gray-700/20 text-gray-400'}`}>
                                    <Icon size={20} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="font-bold text-white text-sm group-hover:text-shellff-teal transition-colors truncate">{u.name}</div>
                                    <div className="text-xs text-shellff-neutral truncate">{u.email}</div>
                                </div>
                                <div className="text-[10px] bg-shellff-gray px-2 py-1 rounded text-shellff-neutral uppercase font-bold">
                                    Login
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>

        {/* Right Column: Main Login Form */}
        <div className="order-1 md:order-2">
            <Card className="p-8 shadow-2xl border-shellff-purple/30 relative overflow-hidden">
            {step !== 'credentials' && (
                <button 
                onClick={() => { setStep('credentials'); setError(null); }}
                className="absolute top-4 left-4 text-shellff-neutral hover:text-white transition-colors"
                >
                <ArrowLeft size={20} />
                </button>
            )}

            {/* Bootstrap Banner - shows when database is empty */}
            {needsBootstrap && (
              <div className="bg-amber-500/20 border border-amber-500/50 rounded-xl p-4 mb-6 animate-fade-in">
                <h3 className="text-amber-400 font-bold text-sm mb-2">🚀 First-Time Setup Required</h3>
                <p className="text-amber-200/80 text-xs mb-3">
                  No users found in database. Click below to create demo accounts (admin, creators, listeners, etc.)
                </p>
                <button
                  type="button"
                  onClick={handleBootstrap}
                  disabled={bootstrapping}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-black font-bold py-2 px-4 rounded-lg transition-colors disabled:opacity-50"
                  data-testid="button-bootstrap"
                >
                  {bootstrapping ? 'Setting up...' : 'Initialize Demo Data'}
                </button>
                {bootstrapMessage && (
                  <p className={`text-xs mt-2 ${bootstrapMessage.includes('complete') ? 'text-green-400' : 'text-red-400'}`}>
                    {bootstrapMessage}
                  </p>
                )}
              </div>
            )}

            {step === 'credentials' && (
                <div className="animate-fade-in">
                <h2 className="text-2xl font-bold text-white mb-6 text-center">Welcome Back</h2>
                
                <form onSubmit={handleCredentialsSubmit} className="space-y-6">
                    <div className="space-y-4">
                        <Input 
                            icon="search"
                            placeholder="Email Address"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            type="email"
                            required
                        />
                        <div>
                            <Input 
                                placeholder="Password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                type="password"
                                required
                            />
                            <div className="text-right mt-2">
                                <button type="button" onClick={() => setStep('forgot_request')} className="text-xs text-shellff-neutral hover:text-shellff-teal transition-colors">Forgot Password?</button>
                            </div>
                        </div>
                    </div>

                    {error && <p className="text-red-500 text-sm text-center bg-red-500/10 p-2 rounded">{error}</p>}

                    <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
                    Continue
                    </Button>
                </form>
                </div>
            )}

            {step === 'otp' && (
                <div className="animate-fade-in text-center">
                <div className="h-16 w-16 bg-shellff-teal/20 text-shellff-teal rounded-full flex items-center justify-center mx-auto mb-4 border border-shellff-teal/50">
                    <ShieldCheck size={32} />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2">2-Step Verification</h2>
                <p className="text-shellff-neutral text-sm mb-6">Enter the 6-digit code sent to <br/><span className="text-white font-mono">{email}</span></p>

                {devCode && (
                    <div className="bg-shellff-purple/20 border border-shellff-purple/50 rounded-lg p-3 mb-4">
                       <p className="text-xs text-shellff-neutral mb-1">Testing Mode - Your verification code:</p>
                       <p className="text-2xl font-mono font-bold text-shellff-purple tracking-widest">{devCode}</p>
                    </div>
                )}

                <form onSubmit={handleOtpSubmit} className="space-y-6">
                    <Input 
                        placeholder="000000"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        className="text-center text-2xl tracking-[0.5em] font-mono"
                        maxLength={6}
                        autoFocus
                    />
                    
                    {error && <p className="text-red-500 text-sm bg-red-500/10 p-2 rounded">{error}</p>}

                    <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
                        Verify & Login
                    </Button>
                    
                    <p className="text-xs text-shellff-neutral">Did not receive code? <button type="button" className="text-shellff-teal underline" onClick={() => authService.sendOtp(email, 'login')}>Resend</button></p>
                </form>
                </div>
            )}

            {step === 'forgot_request' && (
                <div className="animate-fade-in">
                    <h2 className="text-xl font-bold text-white mb-2">Reset Password</h2>
                    <p className="text-shellff-neutral text-sm mb-6">Enter your email to receive a reset code.</p>
                    <form onSubmit={handleForgotRequest} className="space-y-4">
                        <Input placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
                        <Button type="submit" className="w-full" isLoading={isLoading}>Send Reset Code</Button>
                    </form>
                </div>
            )}

            {step === 'forgot_reset' && (
                <div className="animate-fade-in">
                    <h2 className="text-xl font-bold text-white mb-6">Create New Password</h2>
                    
                    {devCode && (
                        <div className="bg-shellff-purple/20 border border-shellff-purple/50 rounded-lg p-3 mb-4">
                           <p className="text-xs text-shellff-neutral mb-1">Testing Mode - Your reset code:</p>
                           <p className="text-2xl font-mono font-bold text-shellff-purple tracking-widest">{devCode}</p>
                        </div>
                    )}

                    <form onSubmit={handleForgotReset} className="space-y-4">
                        <Input label="Reset Code" placeholder="000000" value={otp} onChange={(e) => setOtp(e.target.value)} className="font-mono tracking-widest" required />
                        <Input label="New Password" placeholder="••••••••" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                        {error && <p className="text-red-500 text-sm bg-red-500/10 p-2 rounded">{error}</p>}
                        <Button type="submit" className="w-full" isLoading={isLoading}>Reset Password</Button>
                    </form>
                </div>
            )}

            <div className="text-center pt-6 border-t border-shellff-gray mt-6">
                <p className="text-sm text-shellff-neutral">
                    Don't have an account?{' '}
                    <button 
                    type="button" 
                    onClick={onNavigateSignup}
                    className="text-shellff-teal hover:underline font-medium"
                >
                    Sign up
                </button>
                </p>
            </div>
            </Card>
        </div>
      </div>
    </div>
  );
};
