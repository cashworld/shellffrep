


import React from 'react';
import { useTimeOfDay } from '../../hooks/useTimeOfDay';

interface AtmosphereContainerProps {
    children: React.ReactNode;
    enabled?: boolean; // New prop
}

export const AtmosphereContainer: React.FC<AtmosphereContainerProps> = ({ children, enabled = true }) => {
    const timeOfDay = useTimeOfDay();

    // Standard time-based gradients
    const gradients = {
        morning: 'from-shellff-dark via-teal-900/10 to-shellff-dark',
        afternoon: 'from-shellff-dark via-shellff-surface to-shellff-dark',
        evening: 'from-shellff-dark via-purple-900/20 to-shellff-dark'
    };

    // If disabled, use a neutral, high-quality dark background
    const activeClass = enabled ? gradients[timeOfDay] : 'bg-shellff-dark';

    return (
        <div className={`min-h-full bg-gradient-to-b ${activeClass} transition-colors duration-1000 ease-in-out`}>
            {children}
        </div>
    );
};