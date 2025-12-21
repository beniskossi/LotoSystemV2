import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';
import { Mic, MicOff, Waves, X, Brain, Radio, MessageSquare, ShieldCheck, Zap } from 'lucide-react';
import { useToast } from './ui/Toast';

interface OracleLiveAssistantProps {
    drawName: string;
    contextSummary: string;
}

export const OracleLiveAssistant: React.FC<OracleLiveAssistantProps> = ({ drawName, contextSummary }) => {
    const { showToast } = useToast();
    const [isActive, setIsActive] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [currentTranscription, setCurrentTranscription] = useState('');
    
    const sessionRef = useRef<any>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const microphoneStreamRef = useRef<MediaStream | null>(null);
    const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
    const nextStartTimeRef = useRef<number>(0);
    const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

    const decodeBase64 = (base64: string) => {
        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
        return bytes;
    };

    const encodeBase64 = (bytes: Uint8Array) => {
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
        return btoa(binary);
    };

    const decodeAudioData = async (data: Uint8Array, ctx: AudioContext): Promise<AudioBuffer> => {
        const dataInt16 = new Int16Array(data.buffer);
        const buffer = ctx.createBuffer(1, dataInt16.length, 24000);
        const channelData = buffer.getChannelData(0);
        for (let i = 0; i < dataInt16.length; i++) channelData[i] = dataInt16[i] / 32768.0;
        return buffer;
    };

    const stopSession = () => {
        if (sessionRef.current) { 
            try { sessionRef.current.close(); } catch(e) {}
            sessionRef.current = null; 
        }
        activeSourcesRef.current.forEach(source => { try { source.stop(); } catch(e) {} });
        activeSourcesRef.current.clear();
        if (processorNodeRef.current) {
            processorNodeRef.current.disconnect();
            processorNodeRef.current = null;
        }
        if (microphoneStreamRef.current) {
            microphoneStreamRef.current.getTracks().forEach(t => t.stop());
            microphoneStreamRef.current = null;
        }
        if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        setIsActive(false); 
        setIsConnecting(false); 
        nextStartTimeRef.current = 0;
        setCurrentTranscription('');
    };

    const startSession = async () => {
        setIsConnecting(true);
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            microphoneStreamRef.current = stream;
            
            const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            audioContextRef.current = outputCtx;

            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                config: {
                    responseModalities: [Modality.AUDIO],
                    outputAudioTranscription: {},
                    systemInstruction: `Tu es l'Oracle de LotoPro, un expert en mathématiques stochastiques. Ton ton est calme, professionnel et rassurant. Tu analyses le tirage ${drawName}. Contexte technique : ${contextSummary}. Réponds aux questions de l'utilisateur avec expertise et brièveté.`,
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } }
                },
                callbacks: {
                    onopen: () => {
                        setIsConnecting(false); 
                        setIsActive(true);
                        showToast("Liaison Oracle établie.", "success");
                        
                        const source = inputCtx.createMediaStreamSource(stream);
                        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
                        processorNodeRef.current = processor;
                        
                        processor.onaudioprocess = (e) => {
                            const inputData = e.inputBuffer.getChannelData(0);
                            const pcm = new Int16Array(inputData.length);
                            for (let i = 0; i < inputData.length; i++) {
                                pcm[i] = Math.max(-1, Math.min(1, inputData[i])) * 32767;
                            }
                            sessionPromise.then(s => {
                                if (s) s.sendRealtimeInput({ 
                                    media: { 
                                        data: encodeBase64(new Uint8Array(pcm.buffer)), 
                                        mimeType: 'audio/pcm;rate=16000' 
                                    } 
                                });
                            });
                        };
                        source.connect(processor); 
                        processor.connect(inputCtx.destination);
                    },
                    onmessage: async (msg: LiveServerMessage) => {
                        if (msg.serverContent?.interrupted) {
                            activeSourcesRef.current.forEach(s => { try { s.stop(); } catch(e) {} });
                            activeSourcesRef.current.clear(); 
                            nextStartTimeRef.current = 0; 
                            return;
                        }
                        
                        if (msg.serverContent?.modelTurn?.parts) {
                            const audioPart = msg.serverContent.modelTurn.parts.find(p => p.inlineData);
                            const audioBase64 = audioPart?.inlineData?.data;
                            
                            if (audioBase64 && audioContextRef.current) {
                                const ctx = audioContextRef.current;
                                const audioBuffer = await decodeAudioData(decodeBase64(audioBase64), ctx);
                                
                                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                                const source = ctx.createBufferSource();
                                source.buffer = audioBuffer; 
                                source.connect(ctx.destination);
                                
                                source.onended = () => activeSourcesRef.current.delete(source);
                                activeSourcesRef.current.add(source);
                                
                                source.start(nextStartTimeRef.current);
                                nextStartTimeRef.current += audioBuffer.duration;
                            }
                        }

                        if (msg.serverContent?.outputTranscription) {
                            setCurrentTranscription(prev => (prev + ' ' + msg.serverContent?.outputTranscription?.text).slice(-150));
                        }
                    },
                    onerror: (e) => { 
                        console.error("Oracle Live Error:", e);
                        showToast("Liaison Oracle interrompue.", "error"); 
                        stopSession(); 
                    },
                    onclose: () => stopSession()
                }
            });
            sessionRef.current = await sessionPromise;
        } catch (err) { 
            console.error("Mic Error:", err);
            showToast("Accès microphone requis pour l'Oracle Live.", "error"); 
            setIsConnecting(false); 
        }
    };

    return (
        <div className="fixed bottom-6 right-6 z-[60] flex flex-col items-end gap-4">
            {isActive && (
                <div className="bg-slate-900 border-2 border-indigo-500/50 p-6 rounded-[2.5rem] shadow-2xl w-80 animate-slide-up overflow-hidden relative group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-125 transition-transform"><Zap className="text-indigo-400" /></div>
                    <div className="flex justify-between items-center mb-6 relative z-10">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center animate-pulse">
                                <Brain size={16} className="text-white" />
                            </div>
                            <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">
                                Nexus Voice Link
                            </span>
                        </div>
                        <button onClick={stopSession} className="p-1 text-slate-500 hover:text-white transition-colors bg-slate-800 rounded-full"><X size={16}/></button>
                    </div>
                    
                    <div className="h-20 flex items-center justify-center gap-1.5 mb-6 bg-black/40 rounded-3xl border border-white/5">
                        {[...Array(16)].map((_, i) => (
                            <div 
                                key={i} 
                                className="w-1 bg-indigo-500 rounded-full animate-bounce" 
                                style={{ 
                                    height: `${Math.random() * 70 + 10}%`, 
                                    animationDelay: `${i * 0.04}s`,
                                    animationDuration: `${0.4 + Math.random() * 0.4}s`
                                }}
                            ></div>
                        ))}
                    </div>

                    <div className="p-4 bg-indigo-950/40 rounded-2xl border border-indigo-500/20 shadow-inner">
                        <div className="flex items-center gap-2 mb-2">
                            <MessageSquare size={12} className="text-indigo-400" />
                            <span className="text-[9px] font-black text-indigo-400 uppercase tracking-tighter">Transcription Cloud</span>
                        </div>
                        <p className="text-xs text-indigo-100 font-medium italic min-h-[2.5rem] leading-relaxed">
                            {currentTranscription || "Dites quelque chose..."}
                        </p>
                    </div>

                    <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-between text-[8px] font-black text-slate-500 uppercase tracking-widest">
                        <span className="flex items-center gap-1.5"><ShieldCheck size={10} className="text-emerald-500"/> Secure Quantum Stream</span>
                        <span className="text-indigo-500 opacity-60">Zephyr Engine</span>
                    </div>
                </div>
            )}
            
            <button
                onClick={isActive ? stopSession : startSession}
                disabled={isConnecting}
                className={`
                    w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all transform hover:scale-110 active:scale-95 relative group
                    ${isActive ? 'bg-red-500 ring-4 ring-red-500/20' : 'bg-indigo-600 ring-4 ring-indigo-600/20'}
                    ${isConnecting ? 'cursor-not-allowed opacity-80' : ''}
                `}
                title={isActive ? "Déconnecter l'Oracle" : "Parler à l'Oracle"}
            >
                {isConnecting ? (
                    <Waves className="animate-spin text-white w-7 h-7" />
                ) : isActive ? (
                    <MicOff className="text-white w-7 h-7" />
                ) : (
                    <>
                        <div className="absolute inset-0 rounded-full bg-indigo-500 animate-ping opacity-20"></div>
                        <Mic className="text-white relative z-10 w-7 h-7" />
                    </>
                )}
            </button>
        </div>
    );
};
