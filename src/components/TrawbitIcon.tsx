import React from 'react';

interface TrawbitIconProps {
    className?: string;
    size?: number;
}

export const TrawbitIcon: React.FC<TrawbitIconProps> = ({ className = 'w-5 h-5', size }) => {
    const style = size ? { width: size, height: size } : undefined;

    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`shrink-0 ${className}`}
            style={style}
            aria-hidden="true"
        >
            <defs>
                <linearGradient id="trawbitStarGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="25%" stopColor="#EAFC93" />
                    <stop offset="65%" stopColor="#D8F95A" />
                    <stop offset="100%" stopColor="#A3E635" />
                </linearGradient>
                <filter id="trawbitStarGlow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="1.8" result="glow" />
                    <feComposite in="SourceGraphic" in2="glow" operator="over" />
                </filter>
            </defs>
            {/* Elegant 4-pointed star curve matching Trawbit logo */}
            <path
                d="M12 2C12.5 7.5 16.5 11.5 22 12C16.5 12.5 12.5 16.5 12 22C11.5 16.5 7.5 12.5 2 12C7.5 11.5 11.5 7.5 12 2Z"
                fill="url(#trawbitStarGradient)"
                filter="url(#trawbitStarGlow)"
            />
        </svg>
    );
};
