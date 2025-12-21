import React from 'react';
import { getNumberColor } from '../constants';

interface NumberBallProps {
  number: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  selected?: boolean;
  confidence?: number;
  isAttractor?: boolean;
}

export const NumberBall: React.FC<NumberBallProps> = ({ 
    number, 
    size = 'md', 
    selected = false, 
    confidence = 0,
    isAttractor = false 
}) => {
  const { bg, text, border } = getNumberColor(number);
  
  const sizeClasses = {
      sm: 'w-7 h-7 md:w-8 md:h-8 text-[9px] md:text-[10px] shadow-md',
      md: 'w-10 h-10 md:w-12 md:h-12 text-sm md:text-xl shadow-lg',
      lg: 'w-14 h-14 md:w-16 md:h-16 text-xl md:text-2xl shadow-xl',
      xl: 'w-18 h-18 md:w-24 md:h-24 text-2xl md:text-4xl shadow-2xl'
  };

  const glowStyle = confidence > 0 ? {
      boxShadow: `0 0 ${confidence/5}px ${confidence/10}px rgba(99, 102, 241, ${confidence/200})`
  } : {};

  return (
    <div className="relative group">
      {confidence > 60 && (
          <div 
            className="absolute inset-0 rounded-full bg-indigo-500/20 animate-pulse blur-xl"
            style={{ transform: `scale(${1 + confidence/250})` }}
          ></div>
      )}

      <div 
          style={glowStyle}
          className={`
              ${sizeClasses[size]} 
              rounded-full flex items-center justify-center font-black font-mono
              ${bg} ${text} 
              ${border ? `border ${border}` : ''}
              relative overflow-hidden
              transform transition-all duration-300
              ${selected ? 'scale-110 ring-2 md:ring-4 ring-offset-2 ring-indigo-500 z-10' : 'hover:scale-110'}
              ${isAttractor ? 'animate-bounce-subtle' : ''}
              select-none cursor-pointer
              shadow-[inset_-2px_-2px_4px_rgba(0,0,0,0.4),inset_1px_1px_2px_rgba(255,255,255,0.3),0_3px_6px_rgba(0,0,0,0.2)]
          `}
      >
        <div className="absolute top-[10%] left-[15%] w-[40%] h-[30%] bg-gradient-to-br from-white/60 to-transparent rounded-full blur-[1px] transform -rotate-45"></div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent"></div>
        <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] tracking-tighter">
          {number}
        </span>
      </div>

      {confidence > 0 && size !== 'sm' && (
          <div className="absolute -top-1 -right-1 bg-slate-900 text-indigo-400 text-[7px] md:text-[8px] font-black px-1 py-0.5 rounded-full border border-indigo-500/30 shadow-lg z-20">
              {confidence}%
          </div>
      )}
    </div>
  );
};
