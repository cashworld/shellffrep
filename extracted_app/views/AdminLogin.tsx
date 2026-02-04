
import React, { useState } from 'react';
import { Shield } from 'lucide-react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Card } from '../components/Card';
import { User } from '../types';

interface AdminLoginProps {
  onLogin: (user: User) => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onLogin }) => {
  const [key, setKey] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    // In a real app, verify key against backend
    onLogin({
      id: `admin-${Date.now()}`,
      name: 'System Administrator',
      role: 'admin',
      availableRoles: ['admin', 'listener', 'creator'],
      avatar: `https://ui-avatars.com/api/?name=Admin&background=121212&color=B3B3B3`,
      isAuthenticated: true
    });
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6 animate-fade-in">
        <div className="flex flex-col items-center text-center">
          <div className="h-16 w-16 bg-red-900/20 text-red-500 rounded-2xl flex items-center justify-center mb-4 border border-red-900/50">
             <Shield size={32} />
          </div>
          <h1 className="text-2xl font-mono font-bold text-gray-200">Shellff Admin Portal</h1>
          <p className="text-xs text-gray-500 mt-2 font-mono">Restricted Access Only</p>
        </div>

        <Card className="p-8 border-gray-800 bg-[#0f0f0f]">
          <form onSubmit={handleLogin} className="space-y-6">
            <Input 
              label="Secure Access Key" 
              placeholder="••••••••••••••••"
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="font-mono"
            />

            <Button type="submit" className="w-full bg-white text-black hover:bg-gray-200 border-none shadow-none" size="md">
              Authenticate
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};
