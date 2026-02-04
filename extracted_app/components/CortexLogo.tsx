
import React, { useState, useEffect } from 'react';

export type CortexVariant = '1' | '2' | '3';

interface CortexLogoProps {
  size?: number;
  className?: string;
  variant?: CortexVariant; // Optional override for previews
}

export const CortexLogo: React.FC<CortexLogoProps> = ({ size = 24, className = '', variant }) => {
  const [activeVariant, setActiveVariant] = useState<CortexVariant>(variant || '3');

  useEffect(() => {
      // If variant prop is provided (e.g. in Admin preview), stick to it
      if (variant) {
          setActiveVariant(variant);
          return;
      }
      
      const loadVariant = () => {
          const stored = localStorage.getItem('shellff_cortex_variant') as CortexVariant;
          if (stored) setActiveVariant(stored);
      };
      
      loadVariant();
      
      // Listen for updates from Admin Panel
      const handleStorageChange = () => loadVariant();
      window.addEventListener('shellff_logo_change', handleStorageChange);
      
      return () => window.removeEventListener('shellff_logo_change', handleStorageChange);
  }, [variant]);

  const commonProps = {
      width: size,
      height: size,
      viewBox: "0 0 32 32",
      fill: "none",
      xmlns: "http://www.w3.org/2000/svg",
      className: className,
      role: "img",
      "aria-label": "Cortex AI Logo"
  };

  // Option 1: Sculpted 3D
  // Radial gradient circle (#8A4FD4 -> #5A3099), white 'C' with subtle drop-shadow and inner highlight.
  if (activeVariant === '1') {
      return (
        <svg {...commonProps}>
            <defs>
                <radialGradient id="cortex-grad-1" cx="50%" cy="30%" r="80%" fx="50%" fy="30%">
                    <stop offset="0%" stopColor="#9C6ADE" /> {/* Lighter top highlight */}
                    <stop offset="100%" stopColor="#5A3099" /> {/* Deep purple base */}
                </radialGradient>
                <filter id="cortex-shadow-1" x="-50%" y="-50%" width="200%" height="200%">
                    <feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="#000" floodOpacity="0.3"/>
                </filter>
            </defs>
            <circle cx="16" cy="16" r="16" fill="url(#cortex-grad-1)" />
            {/* The 'C' */}
            <path 
                d="M21.5 11.5C20 9.5 18 8.5 16 8.5C11.8579 8.5 8.5 11.8579 8.5 16C8.5 20.1421 11.8579 23.5 16 23.5C19 23.5 21.5 22 22.8 19.5" 
                stroke="white" 
                strokeWidth="3.5" 
                strokeLinecap="round"
                filter="url(#cortex-shadow-1)"
            />
            {/* Inner highlight for 3D feel on the C */}
            <path 
                d="M21.5 11.5C20 9.5 18 8.5 16 8.5C11.8579 8.5 8.5 11.8579 8.5 16C8.5 20.1421 11.8579 23.5 16 23.5C19 23.5 21.5 22 22.8 19.5" 
                stroke="white" 
                strokeWidth="0.5" 
                strokeLinecap="round"
                opacity="0.8"
                transform="translate(0, -0.5)"
            />
        </svg>
      );
  }

  // Option 2: Hollow Glow
  // Linear gradient circle, cut-out 'C' (mask), inner depth look.
  if (activeVariant === '2') {
      return (
        <svg {...commonProps}>
            <defs>
                <linearGradient id="cortex-grad-2" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#8A4FD4" />
                    <stop offset="100%" stopColor="#5A3099" />
                </linearGradient>
                <mask id="cortex-mask-2">
                    <rect x="0" y="0" width="32" height="32" fill="white" />
                    <path 
                        d="M22 11C20.5 9 18.5 8 16 8C11.5817 8 8 11.5817 8 16C8 20.4183 11.5817 24 16 24C19 24 21.5 22.5 23 20" 
                        stroke="black" 
                        strokeWidth="4" 
                        strokeLinecap="round"
                    />
                </mask>
                {/* Inner Glow simulation via drop shadow on the mask cutout edges */}
                <filter id="cortex-inset-glow">
                     <feDropShadow dx="0" dy="0" stdDeviation="0.5" floodColor="rgba(255,255,255,0.3)"/>
                </filter>
            </defs>
            <circle cx="16" cy="16" r="16" fill="url(#cortex-grad-2)" mask="url(#cortex-mask-2)" />
        </svg>
      );
  }

  // Option 3: Dual-Tone (Default)
  // Radial circle + 1px inner white highlight + soft outer glow.
  return (
    <svg {...commonProps}>
        <defs>
            <radialGradient id="cortex-grad-3" cx="50%" cy="0%" r="100%">
                <stop offset="0%" stopColor="#9B5DE5" />
                <stop offset="100%" stopColor="#5A3099" />
            </radialGradient>
            <filter id="cortex-glow-3" x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="rgba(138,79,212,0.4)" />
            </filter>
        </defs>
        
        <g filter="url(#cortex-glow-3)">
            {/* Base Circle */}
            <circle cx="16" cy="16" r="16" fill="url(#cortex-grad-3)" />
            
            {/* 1px Inner Highlight Ring */}
            <circle cx="16" cy="16" r="15" stroke="white" strokeWidth="1" strokeOpacity="0.15" fill="none" />
            
            {/* The C Logo */}
            <path 
                d="M22 11C20.5 9 18.5 8 16 8C11.5817 8 8 11.5817 8 16C8 20.4183 11.5817 24 16 24C19 24 21.5 22.5 23 20" 
                stroke="white" 
                strokeWidth="3" 
                strokeLinecap="round"
            />
        </g>
    </svg>
  );
};
