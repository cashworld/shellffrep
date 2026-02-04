
import React from 'react';
import { useTimeOfDay } from '../../hooks/useTimeOfDay';

interface GreetingHeaderProps {
    userName: string;
}

export const GreetingHeader: React.FC<GreetingHeaderProps> = ({ userName }) => {
    const timeOfDay = useTimeOfDay();

    const greetings = {
        morning: 'Good morning',
        afternoon: 'Good afternoon',
        evening: 'Good evening'
    };

    return (
        <header className="mb-8 px-1 pt-6 animate-fade-in">
            <h1 className="text-3xl md:text-5xl font-display font-bold text-white mb-2 tracking-tight">
                {greetings[timeOfDay]}, {userName.split(' ')[0]}
            </h1>
            <p className="text-shellff-neutral/80 text-sm md:text-base font-medium">
                {timeOfDay === 'morning' ? "Ready to start your day?" : 
                 timeOfDay === 'afternoon' ? "Here's what's happening." : 
                 "Unwind with these picks."}
            </p>
        </header>
    );
};
