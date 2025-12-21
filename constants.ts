import type { Draw } from './types';

export const DRAW_SCHEDULE: Record<string, Record<string, string>> = {
  'Lundi': { 
    '10:00': 'Reveil', 
    '13:00': 'Etoile', 
    '16:00': 'Akwaba', 
    '18:15': 'Monday Special' 
  },
  'Mardi': { 
    '10:00': 'La Matinale', 
    '13:00': 'Emergence', 
    '16:00': 'Sika', 
    '18:15': 'Lucky Tuesday' 
  },
  'Mercredi': { 
    '10:00': 'Premiere Heure', 
    '13:00': 'Fortune', 
    '16:00': 'Baraka', 
    '18:15': 'Midweek' 
  },
  'Jeudi': { 
    '10:00': 'Kado', 
    '13:00': 'Privilege', 
    '16:00': 'Monni', 
    '18:15': 'Fortune Thursday' 
  },
  'Vendredi': { 
    '10:00': 'Cash', 
    '13:00': 'Solution', 
    '16:00': 'Wari', 
    '18:15': 'Friday Bonanza' 
  },
  'Samedi': { 
    '10:00': 'Soutra', 
    '13:00': 'Diamant', 
    '16:00': 'Moaye', 
    '18:15': 'National' 
  },
  'Dimanche': { 
    '10:00': 'Benediction', 
    '13:00': 'Prestige', 
    '16:00': 'Awale', 
    '18:15': 'Espoir' 
  },
};

export const ALL_DRAWS: Draw[] = Object.entries(DRAW_SCHEDULE).flatMap(([day, times]) =>
  Object.entries(times).map(([time, name]) => ({ day, time, name }))
);

export const getNumberColor = (num: number): { bg: string; text: string; border?: string } => {
  // Palette Glossy / 3D Gradients
  if (num >= 1 && num <= 9) return { 
      bg: 'bg-gradient-to-br from-gray-50 to-gray-300', 
      text: 'text-gray-900', 
      border: 'border-gray-300' 
  };
  if (num >= 10 && num <= 19) return { 
      bg: 'bg-gradient-to-br from-blue-500 to-blue-800', 
      text: 'text-white' 
  };
  if (num >= 20 && num <= 29) return { 
      bg: 'bg-gradient-to-br from-green-500 to-green-800', 
      text: 'text-white' 
  };
  if (num >= 30 && num <= 39) return { 
      bg: 'bg-gradient-to-br from-indigo-500 to-indigo-800', 
      text: 'text-white' 
  };
  if (num >= 40 && num <= 49) return { 
      bg: 'bg-gradient-to-br from-yellow-400 to-yellow-700', 
      text: 'text-white' 
  };
  if (num >= 50 && num <= 59) return { 
      bg: 'bg-gradient-to-br from-pink-500 to-pink-800', 
      text: 'text-white' 
  };
  if (num >= 60 && num <= 69) return { 
      bg: 'bg-gradient-to-br from-orange-500 to-orange-800', 
      text: 'text-white' 
  };
  if (num >= 70 && num <= 79) return { 
      bg: 'bg-gradient-to-br from-gray-500 to-gray-800', 
      text: 'text-white' 
  };
  if (num >= 80 && num <= 90) return { 
      bg: 'bg-gradient-to-br from-red-500 to-red-800', 
      text: 'text-white' 
  };
  return { bg: 'bg-gray-200', text: 'text-black' };
};
