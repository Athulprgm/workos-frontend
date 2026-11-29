import React, { useState } from 'react';
import { Sparkles, Play, CheckCircle2 } from 'lucide-react';
import { VoiceState } from '../types/voice';
import { TrawbitDynamicIsland } from './TrawbitDynamicIsland';
import { TrawbitOrb } from './TrawbitOrb';
import { TrawbitVoiceWaveform } from './TrawbitVoiceWaveform';
import { TrawbitIcon } from './TrawbitIcon';

export const TrawbitStateGallery: React.FC = () => {
    const [previewAudioLevel, setPreviewAudioLevel] = useState(0.65);
    const [selectedTestState, setSelectedTestState] = useState<VoiceState>('LISTENING');

    const states: { id: VoiceState; label: string; desc: string }[] = [
        { id: 'IDLE', label: '1. IDLE', desc: 'Siri-style glowing orb with Juju logo & microphone' },
        { id: 'LISTENING', label: '2. LISTENING', desc: 'Audio spectrum equalizer with Stop control' },
        { id: 'THINKING', label: '3. THINKING', desc: 'Mini luminous AI orb with animated pulsing dots' },
        { id: 'SPEAKING', label: '4. SPEAKING', desc: 'Smooth flowing fluid wavy ribbon waveform' },
        { id: 'MUTED', label: '5. MUTED', desc: 'Muted microphone indicator with dim state' },
        { id: 'ERROR', label: '6. ERROR', desc: 'Compact error warning with retry action' },
    ];

    return (
        <div className="rounded-[28px] bg-[#080d1a] border border-white/10 p-6 sm:p-7 shadow-2xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                    <TrawbitIcon className="w-6 h-6" />
                    <div>
                        <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                            Juju AI Live Voice Chat — Design Reference Gallery
                        </h3>
                        <p className="text-xs text-white/50 mt-0.5">
                            Recreation of all 6 Dynamic Island voice states and the luminous expanded AI Orb.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-xs text-white/50">Simulated Audio Amplitude:</span>
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={previewAudioLevel}
                        onChange={(e) => setPreviewAudioLevel(parseFloat(e.target.value))}
                        className="w-24 accent-cyan-400 cursor-pointer"
                    />
                    <span className="text-xs font-mono text-cyan-300 w-8">
                        {Math.round(previewAudioLevel * 100)}%
                    </span>
                </div>
            </div>

            {/* TOP ROW: THE 6 DYNAMIC ISLAND STATES EXACTLY MATCHING DESIGN REFERENCE */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {states.map((st) => (
                    <div
                        key={st.id}
                        className={`flex flex-col items-center justify-between p-4 rounded-2xl border transition-all ${
                            selectedTestState === st.id
                                ? 'bg-white/[0.06] border-cyan-400/40 shadow-[0_0_20px_rgba(56,189,248,0.15)]'
                                : 'bg-white/[0.02] border-white/5 hover:border-white/15'
                        }`}
                    >
                        <div className="text-center mb-3">
                            <span className="text-[11px] font-bold text-cyan-300 font-mono tracking-wider">
                                {st.label}
                            </span>
                        </div>

                        {/* Standalone embedded preview of this state */}
                        <div className="my-2 py-1 flex items-center justify-center">
                            <div className="relative">
                                <TrawbitDynamicIsland
                                    state={st.id}
                                    audioLevel={previewAudioLevel}
                                    isOpen={false}
                                    onToggleOpen={() => setSelectedTestState(st.id)}
                                    onMicClick={() => {}}
                                    onStopClick={() => {}}
                                />
                            </div>
                        </div>

                        <p className="text-[10px] text-white/40 text-center mt-3 leading-tight">
                            {st.desc}
                        </p>
                    </div>
                ))}
            </div>

            {/* EXPANDED ORB & WAVEFORM PREVIEW */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 rounded-2xl bg-white/[0.02] border border-white/5">
                    <span className="text-xs font-semibold text-white/70 mb-3">
                        Luminous AI Orb ({selectedTestState})
                    </span>
                    <TrawbitOrb
                        state={selectedTestState}
                        audioLevel={previewAudioLevel}
                        size="compact"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-4 justify-center">
                        {states.map((s) => (
                            <button
                                key={s.id}
                                type="button"
                                onClick={() => setSelectedTestState(s.id)}
                                className={`text-[10px] font-mono px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                                    selectedTestState === s.id
                                        ? 'bg-cyan-500 text-black font-bold'
                                        : 'bg-white/5 text-white/60 hover:bg-white/10'
                                }`}
                            >
                                {s.id}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="lg:col-span-7 flex flex-col justify-center p-6 rounded-2xl bg-white/[0.02] border border-white/5">
                    <span className="text-xs font-semibold text-white/70 mb-2">
                        Symmetrical Voice Waveform
                    </span>
                    <p className="text-xs text-white/40 mb-4">
                        Tapered spectrum reacts dynamically to speech frequency and microphone audio amplitude.
                    </p>
                    <div className="py-4 bg-[#050811] rounded-2xl border border-white/5 flex justify-center">
                        <TrawbitVoiceWaveform
                            state={selectedTestState}
                            audioLevel={previewAudioLevel}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
