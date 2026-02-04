
import React from 'react';

export const FeedSkeleton: React.FC = () => {
    return (
        <div className="space-y-4">
            {[1, 2, 3].map((i) => (
                <div key={i} className="p-5 rounded-2xl bg-[#1E1E1E] border-l-4 border-[#2A2A2A] animate-pulse">
                    <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-[#2A2A2A]"></div>
                            <div className="flex flex-col gap-2">
                                <div className="w-32 h-4 bg-[#2A2A2A] rounded"></div>
                                <div className="w-16 h-3 bg-[#2A2A2A] rounded"></div>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2 mb-4">
                        <div className="w-full h-4 bg-[#2A2A2A] rounded"></div>
                        <div className="w-3/4 h-4 bg-[#2A2A2A] rounded"></div>
                    </div>
                    <div className="w-full h-48 bg-[#2A2A2A] rounded-xl mb-4"></div>
                    <div className="flex justify-between pt-2">
                        <div className="w-8 h-8 bg-[#2A2A2A] rounded-full"></div>
                        <div className="w-8 h-8 bg-[#2A2A2A] rounded-full"></div>
                        <div className="w-8 h-8 bg-[#2A2A2A] rounded-full"></div>
                        <div className="w-8 h-8 bg-[#2A2A2A] rounded-full"></div>
                    </div>
                </div>
            ))}
        </div>
    );
};
