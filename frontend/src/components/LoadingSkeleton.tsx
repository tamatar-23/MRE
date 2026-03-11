import React from 'react';

const LoadingSkeleton: React.FC = () => {
    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.05)' }}>
                    {/* Poster skeleton */}
                    <div
                        className="skeleton-shimmer"
                        style={{ aspectRatio: '2/3', maxHeight: '280px' }}
                    />
                    {/* Body skeleton */}
                    <div className="p-4 space-y-2" style={{ background: 'rgba(255,255,255,0.02)' }}>
                        <div className="skeleton-shimmer h-3.5 w-3/4 rounded-full" />
                        <div className="skeleton-shimmer h-2.5 w-1/3 rounded-full" />
                        <div className="flex gap-1.5 pt-1">
                            <div className="skeleton-shimmer h-4 w-12 rounded-full" />
                            <div className="skeleton-shimmer h-4 w-14 rounded-full" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export default LoadingSkeleton;
