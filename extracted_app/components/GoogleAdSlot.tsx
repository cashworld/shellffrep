
import React, { useEffect, useRef } from 'react';

interface GoogleAdSlotProps {
  adUnitPath?: string;
  size: [number, number] | [number, number][];
  id: string;
  className?: string;
}

declare global {
  interface Window {
    googletag: any;
  }
}

export const GoogleAdSlot: React.FC<GoogleAdSlotProps> = ({ 
  adUnitPath = '/6355419/Travel/Europe/France/Paris', // Test Unit from Google
  size, 
  id,
  className 
}) => {
  const slotRef = useRef<any>(null);

  useEffect(() => {
    // Ensure googletag is loaded
    window.googletag = window.googletag || { cmd: [] };

    window.googletag.cmd.push(() => {
      // Define slot
      if (!slotRef.current) {
         slotRef.current = window.googletag.defineSlot(adUnitPath, size, id)
            .addService(window.googletag.pubads());
         
         window.googletag.enableServices();
         window.googletag.display(id);
      } else {
         // Refresh if re-mounting or props changed logic could be here
         window.googletag.pubads().refresh([slotRef.current]);
      }
    });

    return () => {
       if (slotRef.current) {
          window.googletag.cmd.push(() => {
             window.googletag.destroySlots([slotRef.current]);
             slotRef.current = null;
          });
       }
    };
  }, [adUnitPath, id]);

  return (
    <div id={id} className={`flex justify-center items-center ${className}`}></div>
  );
};
