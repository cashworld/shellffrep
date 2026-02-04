
import React, { useEffect, useRef } from 'react';

interface ImaPlayerProps {
    vastTag: string;
    onAdComplete: () => void;
    onError?: () => void;
}

declare global {
    interface Window {
        google: any;
    }
}

export const ImaPlayer: React.FC<ImaPlayerProps> = ({ vastTag, onAdComplete, onError }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const adContainerRef = useRef<HTMLDivElement>(null);
    
    // SDK Objects
    const adsLoaderRef = useRef<any>(null);
    const adsManagerRef = useRef<any>(null);
    const displayContainerRef = useRef<any>(null);

    useEffect(() => {
        if (!window.google || !window.google.ima) {
            console.error("IMA SDK not loaded");
            onError?.();
            return;
        }

        initializeIMA();

        const handleResize = () => {
            if (adsManagerRef.current && adContainerRef.current) {
                adsManagerRef.current.resize(
                    adContainerRef.current.clientWidth,
                    adContainerRef.current.clientHeight,
                    window.google.ima.ViewMode.NORMAL
                );
            }
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            if (adsManagerRef.current) adsManagerRef.current.destroy();
            // Don't destroy loader to allow reuse if needed, but here we cleanup everything
            if (adsLoaderRef.current) adsLoaderRef.current.destroy();
        };
    }, []);

    const initializeIMA = () => {
        if (!adContainerRef.current || !videoRef.current) return;

        // Create display container
        displayContainerRef.current = new window.google.ima.AdDisplayContainer(
            adContainerRef.current,
            videoRef.current
        );
        
        // Initialize the container. Must be done via user action (click).
        // Since we are auto-playing inside the Player which was triggered by click, we might need to handle this.
        // However, IMA often handles this if we call init() appropriately.
        // For strict compliance, usually init() is called on the 'Play' click event.
        // Here we assume the component renders AFTER a user click event (start stream).
        displayContainerRef.current.initialize();

        adsLoaderRef.current = new window.google.ima.AdsLoader(displayContainerRef.current);

        adsLoaderRef.current.addEventListener(
            window.google.ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED,
            onAdsManagerLoaded,
            false
        );

        adsLoaderRef.current.addEventListener(
            window.google.ima.AdErrorEvent.Type.AD_ERROR,
            onAdError,
            false
        );

        // Request ads
        const adsRequest = new window.google.ima.AdsRequest();
        adsRequest.adTagUrl = vastTag;
        
        // Specify sizes
        adsRequest.linearAdSlotWidth = adContainerRef.current.clientWidth;
        adsRequest.linearAdSlotHeight = adContainerRef.current.clientHeight;
        
        adsRequest.nonLinearAdSlotWidth = adContainerRef.current.clientWidth;
        adsRequest.nonLinearAdSlotHeight = adContainerRef.current.clientHeight / 3;

        adsLoaderRef.current.requestAds(adsRequest);
    };

    const onAdsManagerLoaded = (adsManagerLoadedEvent: any) => {
        const adsRenderingSettings = new window.google.ima.AdsRenderingSettings();
        adsRenderingSettings.restoreCustomPlaybackStateOnAdBreakComplete = true;
        
        adsManagerRef.current = adsManagerLoadedEvent.getAdsManager(
            videoRef.current, 
            adsRenderingSettings
        );

        adsManagerRef.current.addEventListener(
            window.google.ima.AdErrorEvent.Type.AD_ERROR,
            onAdError
        );

        adsManagerRef.current.addEventListener(
            window.google.ima.AdEvent.Type.CONTENT_PAUSE_REQUESTED,
            () => { /* Logic to ensure content is paused, handled by parent via activeAd state */ }
        );

        adsManagerRef.current.addEventListener(
            window.google.ima.AdEvent.Type.CONTENT_RESUME_REQUESTED,
            () => {
                onAdComplete();
            }
        );
        
        // Catch-all complete
        adsManagerRef.current.addEventListener(
            window.google.ima.AdEvent.Type.ALL_ADS_COMPLETED,
            () => {
                onAdComplete();
            }
        );

        try {
            if (adContainerRef.current) {
                adsManagerRef.current.init(
                    adContainerRef.current.clientWidth,
                    adContainerRef.current.clientHeight,
                    window.google.ima.ViewMode.NORMAL
                );
                adsManagerRef.current.start();
            }
        } catch (adError) {
            console.log("AdsManager init failed", adError);
            onAdComplete();
        }
    };

    const onAdError = (adErrorEvent: any) => {
        console.warn("IMA Error:", adErrorEvent.getError());
        if (adsManagerRef.current) adsManagerRef.current.destroy();
        // Fallback to content
        onAdComplete(); // Treat error as completion so user isn't stuck
    };

    return (
        <div className="relative w-full h-full bg-black">
            <video ref={videoRef} className="absolute inset-0 w-full h-full object-contain" />
            <div ref={adContainerRef} className="absolute inset-0 z-50" />
        </div>
    );
};
