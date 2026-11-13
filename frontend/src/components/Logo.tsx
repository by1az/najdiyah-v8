import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ className = '', size = 'md', showSubtitle = true }) => {
  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-14 h-14',
  };

  const titleSizes = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* Jabal At-Turaif & Najdi Architectural Silhouette Symbol */}
      <svg
        className={`${iconSizes[size]} flex-shrink-0 drop-shadow-sm`}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer Circular Heritage Badge */}
        <circle cx="50" cy="50" r="48" fill="#1B4332" stroke="#C69214" strokeWidth="2.5" />
        
        {/* Subtle Decorative Concentric Ring */}
        <circle cx="50" cy="50" r="44" stroke="#D4A373" strokeWidth="0.75" strokeDasharray="3 3" opacity="0.6" />

        {/* Stepped Mountain Silhouette of Jabal At-Turaif */}
        <path
          d="M16 74L32 50L44 60L56 36L72 58L84 74H16Z"
          fill="#D4A373"
        />

        {/* Foreground Earthen Mudbrick Watchtower & Courtyard Portal */}
        <path
          d="M36 74V52H64V74H36Z"
          fill="#8C533C"
        />

        {/* Traditional Najdi Triangular Crenellations (Shurfat) on Tower Crest */}
        <polygon points="38,52 42,45 46,52" fill="#FAF7F2" />
        <polygon points="46,52 50,45 54,52" fill="#FAF7F2" />
        <polygon points="54,52 58,45 62,52" fill="#FAF7F2" />

        {/* Najdi Characteristic Triangular Ventilation Openings (Meshrafeeyat) */}
        <polygon points="50,56 46,62 54,62" fill="#1B4332" />

        {/* Arched Adobe Entrance Portal */}
        <path
          d="M46 74V66C46 63.8 47.8 62 50 62C52.2 62 54 63.8 54 66V74H46Z"
          fill="#0F2A1D"
        />

        {/* Gold Foundation Line */}
        <line x1="20" y1="74" x2="80" y2="74" stroke="#C69214" strokeWidth="2" strokeLinecap="round" />
      </svg>

      {/* Brand Typography */}
      <div className="flex flex-col leading-tight">
        <div className="flex items-baseline gap-2">
          <span className={`font-bold tracking-wider text-najdi-dark ${titleSizes[size]}`}>
            NAJDIYAH
          </span>
          <span className="text-sm font-semibold text-najdi-gold" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
            نَجْدِيّة
          </span>
        </div>
        {showSubtitle && (
          <span className="text-[10px] uppercase tracking-widest text-najdi-brown font-medium">
            AI Heritage Preservation
          </span>
        )}
      </div>
    </div>
  );
};

