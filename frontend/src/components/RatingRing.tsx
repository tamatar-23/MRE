import React from 'react';

interface RatingRingProps {
    rating: number;
    size?: number;
}

const RatingRing: React.FC<RatingRingProps> = ({ rating, size = 52 }) => {
    const radius = (size - 8) / 2;
    const circumference = 2 * Math.PI * radius;
    const progress = Math.min(rating / 10, 1);
    const strokeDashoffset = circumference * (1 - progress);

    const getColor = (r: number) => {
        if (r >= 8.0) return { stroke: '#4ade80', glow: '#4ade80', label: '#bbf7d0' };
        if (r >= 6.5) return { stroke: '#facc15', glow: '#facc15', label: '#fef08a' };
        if (r >= 5.0) return { stroke: '#fb923c', glow: '#fb923c', label: '#fed7aa' };
        return { stroke: '#f87171', glow: '#f87171', label: '#fecaca' };
    };

    const colors = getColor(rating);

    return (
        <div
            className="relative flex items-center justify-center flex-shrink-0"
            style={{ width: size, height: size }}
        >
            <svg
                width={size}
                height={size}
                viewBox={`0 0 ${size} ${size}`}
                className="absolute inset-0 -rotate-90"
                style={{ overflow: 'visible' }}
            >
                {/* Track */}
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth={4}
                />
                {/* Progress */}
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={colors.stroke}
                    strokeWidth={4}
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    style={{
                        filter: `drop-shadow(0 0 6px ${colors.glow}80)`,
                        transition: 'stroke-dashoffset 0.6s ease',
                    }}
                />
            </svg>
            <span
                className="text-xs font-bold leading-none"
                style={{ color: colors.label }}
            >
                {rating > 0 ? rating.toFixed(1) : 'N/A'}
            </span>
        </div>
    );
};

export default RatingRing;
