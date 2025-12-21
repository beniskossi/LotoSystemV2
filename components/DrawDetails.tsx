import React, { useState, Suspense, lazy, useEffect } from 'react';
import type { Draw } from '../types';
import { Database, Activity, Share2, Sparkles, GraduationCap, Calculator, BrainCircuit, ShieldCheck, Zap, RefreshCw } from 'lucide-react';
import { SmartInsights } from './SmartInsights';
import { LocalErrorBoundary } from './ui/LocalErrorBoundary';

const FluxHub = lazy(() => import('./tabs/FluxHub').then(m => ({ default: m.FluxHub })));
const SignalHub = lazy(() => import('./tabs/SignalHub').then(m => ({ default: m.SignalHub })));
const TopologyHub = lazy(() => import('./tabs/TopologyHub').then(m => ({ default: m.TopologyHub })));
const OracleHub = lazy(() => import('./tabs/OracleHub').then(m => ({ default: m.OracleHub })));
const SystemsHub = lazy(() => import('./tabs/ConsultTab').then(m => ({ default: m.ConsultTab })));
const NeuroLab = lazy(() => import('./tabs/TrainingTab').then(m => ({ default: m.TrainingTab })));

interface DrawDetailsProps { draw: Draw; }
type TabHub = 'Flux' | 'Signaux' | 'Topologie' | 'Oracle' | 'Systemes' | 'NeuroLab';

export const DrawDetails: React.FC<DrawDetailsProps> = ({ draw }) => {
  const [activeTab, setActiveTab] = useState<TabHub>('Flux'); 
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', handleScroll);
    const handleSwitch = (e: any) => { if (e.detail?.tab) setActiveTab(e.detail.tab as TabHub); };
    window.addEventListener('SWITCH_DRAW_TAB', handleSwitch);
    return () => {
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener('SWITCH_DRAW_TAB', handleSwitch);
    };
  }, []);

  const hubs: { id: TabHub; label: string; icon: React.ReactNode; color: string; hot?: boolean }[] = [
    { id: 'Flux', label: 'Flux', icon: <Database size={16}/>, color: 'text-blue-500' },
    { id: 'Signaux', label: 'Analyse', icon: <Activity size={16}/>, color: 'text-emerald-500' },
    { id: 'Oracle', label: 'Oracle', icon: <Sparkles size={16}/>, color: 'text-indigo-500', hot: true },
    { id: 'Topologie', label: 'Résea', icon: <Share2 size={16}/>, color: 'text-purple-500' },
    { id: 'Systemes', label: 'Studio', icon: <Calculator size={16}/>, color: 'text-pink-500' },
    { id: 'NeuroLab', label: 'IA Lab', icon: <GraduationCap size={16}/>, color: 'text-amber-500' },
  ];

  const renderHub = () => {
    switch (activeTab) {
      case 'Flux': return <FluxHub drawName={draw.name} />;
      case 'Signaux': return <SignalHub drawName={draw.name} />;
      case 'Topologie': return <TopologyHub drawName={draw.name} />;
      case 'Oracle': return <OracleHub drawName={draw.name} />;
      case 'Systemes': return <SystemsHub drawName={draw.name} />;
      case 'NeuroLab': return <NeuroLab drawName={draw.name} />;
      default: return null;
    }
  };

  return (
    <div className="bg-transparent min-h-screen">
      <div className={`px-4 py-6 md:p-8 bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-700 transition-all duration-500 ${scrolled ? 'h-0 py-0 opacity-0 scale-y-0 overflow-hidden mb-0' : 'h-auto mb-6'}`}>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-500/20"><Zap size={20} /></div>
                    <h2 className="text-2xl md:text-4xl font-black tracking-tighter">{draw.name}</h2>
                </div>
                <div className="flex items-center gap-3 mt-3">
                    <span className="text-[8px] font-black text-indigo-500 uppercase tracking-widest">Nexus Pro v5.2</span>
                    <div className="flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 rounded-full text-[7px] font-black border border-emerald-100/50">
                        <ShieldCheck size={8} /> SECURE
                    </div>
                </div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-900/50 px-4 py-2 rounded-2xl border border-slate-100 dark:border-slate-800">
                <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest block">Fréquence</span>
                <span className="text-sm font-black text-indigo-600">{draw.time}</span>
            </div>
        </div>
      </div>
      
      <div className={`sticky top-[64px] md:top-[72px] z-40 transition-all duration-300 ${scrolled ? 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl py-2 border-b border-indigo-500/10 shadow-lg' : 'bg-transparent py-4'}`}>
        <div className="container mx-auto px-2">
            <nav className="flex space-x-2 overflow-x-auto scrollbar-hide mask-linear-fade pb-1 px-1" role="tablist">
            {hubs.map((hub) => (
                <button
                    key={hub.id}
                    onClick={() => { setActiveTab(hub.id); window.scrollTo({top: scrolled ? 120 : 0, behavior: 'smooth'}); }}
                    className={`
                        whitespace-nowrap py-3 px-6 rounded-2xl font-black text-[9px] md:text-[11px] transition-all duration-300 flex items-center gap-2.5 flex-shrink-0 uppercase tracking-widest relative
                        ${activeTab === hub.id 
                            ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-xl scale-105 z-10' 
                            : 'bg-white dark:bg-slate-800 text-slate-400 border border-slate-100 dark:border-slate-700'
                        }
                    `}
                >
                    <span className={activeTab === hub.id ? 'text-white' : hub.color}>{hub.icon}</span>
                    {hub.label}
                    {hub.hot && <span className="absolute -top-1 -right-1 flex h-2 w-2"><span className="animate-ping absolute h-full w-full rounded-full bg-indigo-400 opacity-75"></span><span className="relative h-2 w-2 rounded-full bg-indigo-500"></span></span>}
                </button>
            ))}
            </nav>
        </div>
      </div>

      <div className="px-2 md:px-6 py-4 animate-fade-in max-w-6xl mx-auto">
        <SmartInsights drawName={draw.name} />
        <LocalErrorBoundary>
          <Suspense fallback={<div className="flex flex-col items-center justify-center py-24 gap-4 animate-pulse"><RefreshCw className="animate-spin text-indigo-500" /><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Chargement du Hub...</p></div>}>
              <div className="animate-slide-up">{renderHub()}</div>
          </Suspense>
        </LocalErrorBoundary>
      </div>
    </div>
  );
};
