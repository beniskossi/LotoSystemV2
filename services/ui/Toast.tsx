import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

type ToastType = 'success' | 'error' | 'info';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider');
  return context;
};

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed top-20 right-4 z-[100] flex flex-col gap-3 pointer-events-none max-w-sm w-full">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`
                pointer-events-auto p-4 rounded-[1.2rem] shadow-2xl border-l-4 text-sm font-bold animate-slide-up transform transition-all backdrop-blur-xl
                ${toast.type === 'success' ? 'bg-emerald-50/90 dark:bg-emerald-900/90 border-emerald-500 text-emerald-900 dark:text-emerald-100' :
                  toast.type === 'error' ? 'bg-red-50/90 dark:bg-red-900/90 border-red-500 text-red-900 dark:text-red-100' : 
                  'bg-white/90 dark:bg-slate-800/90 border-indigo-500 text-slate-900 dark:text-slate-100'
                }
            `}
          >
            <div className="flex items-center gap-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-lg ${
                    toast.type === 'success' ? 'bg-emerald-500 text-white' :
                    toast.type === 'error' ? 'bg-red-500 text-white' :
                    'bg-indigo-500 text-white'
                }`}>
                    {toast.type === 'success' ? '✓' : toast.type === 'error' ? '!' : 'i'}
                </div>
                <p className="flex-1 leading-tight">{toast.message}</p>
                <button 
                    onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                    className="text-slate-400 hover:text-slate-600 transition"
                >
                    ✕
                </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
