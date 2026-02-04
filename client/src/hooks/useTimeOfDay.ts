
import { useState, useEffect } from 'react';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening';

export const useTimeOfDay = () => {
    const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('morning');

    useEffect(() => {
        const updateTime = () => {
            const hour = new Date().getHours();
            if (hour >= 5 && hour < 12) setTimeOfDay('morning');
            else if (hour >= 12 && hour < 18) setTimeOfDay('afternoon');
            else setTimeOfDay('evening');
        };

        updateTime();
        // Check every minute
        const interval = setInterval(updateTime, 60000);
        return () => clearInterval(interval);
    }, []);

    return timeOfDay;
};
