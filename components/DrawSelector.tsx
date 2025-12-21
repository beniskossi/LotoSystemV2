import React, { useState } from 'react';
import { DRAW_SCHEDULE } from '../constants';
import type { Draw } from '../types';

interface DrawSelectorProps {
  onDrawSelect: (draw: Draw) => void;
}

export const DrawSelector: React.FC<DrawSelectorProps> = ({ onDrawSelect }) => {
  const days = Object.keys(DRAW_SCHEDULE);
  const [selectedDay, setSelectedDay] = useState<string>(days[0]);
  const [activeDrawName, setActiveDrawName] = useState<string | null>(null);

  const handleDayChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedDay(e.target.value);
    setActiveDrawName(null); 
  };

  const handleDrawClick = (time: string, name: string) => {
    onDrawSelect({ day: selectedDay, time, name });
    setActiveDrawName(name);
  };

  const drawsForDay = DRAW_SCHEDULE[selectedDay];

  return (
    <div>
      <div className="mb-6">
        <label htmlFor="day-select" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Choisissez un jour de la semaine</label>
        <select id="day-select" value={selectedDay} onChange={handleDayChange} className="block w-full p-3 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100">
          {days.map(day => <option key={day} value={day}>{day}</option>)}
        </select>
      </div>
      <div>
        <h3 className="text-lg font-semibold mb-3 text-gray-800 dark:text-gray-200">Tirages pour le {selectedDay}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(drawsForDay).map(([time, name]) => (
            <button
              key={name}
              onClick={() => handleDrawClick(time, name)}
              className={`p-4 rounded-lg text-left transition-all duration-300 transform focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-800 focus:ring-indigo-500 ${
                activeDrawName === name
                  ? 'bg-indigo-600 text-white shadow-xl hover:shadow-2xl'
                  : 'bg-gray-100 dark:bg-gray-700 hover:bg-indigo-100 dark:hover:bg-gray-600 hover:shadow-md hover:-translate-y-0.5'
              }`}
            >
              <span className="font-bold block text-sm">{time}</span>
              <span className="block text-md">{name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
