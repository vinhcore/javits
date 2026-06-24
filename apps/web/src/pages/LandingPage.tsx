import { useState } from 'react';
import { EntityCore } from '@/features/landing/EntityCore';
import { LearningProgressModal, FinanceModal, YoutubeModal, FacebookModal, TutorModal } from '@/features/landing/DemoModals';
import { AiCameraController } from '@/features/landing/AiCameraController';

export const LandingPage = () => {
  const [activePanels, setActivePanels] = useState<string[]>([]);
  const [youtubeQuery, setYoutubeQuery] = useState<string>('');
  const [aiCameraEnabled, setAiCameraEnabled] = useState(false);

  const handleIntentDetected = (intent: string | null) => {
    if (!intent) return;
    
    if (intent === 'toggle_camera_on') {
      setAiCameraEnabled(true);
      return;
    }
    
    if (intent === 'toggle_camera_off') {
      setAiCameraEnabled(false);
      return;
    }

    if (intent.startsWith('close:')) {
      const panelToClose = intent.split(':')[1];
      if (panelToClose === 'all') {
        setActivePanels([]);
      } else {
        setActivePanels(prev => prev.filter(p => p !== panelToClose));
      }
      return;
    }

    if (intent.startsWith('youtube:')) {
      const query = intent.split('youtube:')[1];
      setYoutubeQuery(query || '');
      setActivePanels(prev => {
        if (prev.includes('youtube')) return prev;
        return [...prev, 'youtube'];
      });
      return;
    }
    
    setActivePanels(prev => {
      if (prev.includes(intent)) return prev;
      return [...prev, intent];
    });
  };
  
  const closePanel = (intent: string) => {
    setActivePanels(prev => prev.filter(p => p !== intent));
  };

  return (
    <div className={`h-screen w-screen flex flex-col font-sans selection:bg-cyan-500/30 overflow-hidden relative ${aiCameraEnabled ? 'bg-transparent' : 'bg-slate-950'}`}>
      {/* Header / Nav */}
      <header className="absolute top-0 left-0 w-full z-20 p-6 flex justify-between items-center pointer-events-none">
        <div className="text-xl font-bold tracking-widest text-cyan-400 pointer-events-auto drop-shadow-[0_0_10px_rgba(34,211,238,0.8)] uppercase flex items-center gap-4">
          <span>J.A.V.I.T.S <span className="text-white/50 text-sm">SYS</span></span>
          <button 
            onClick={() => setAiCameraEnabled(!aiCameraEnabled)}
            className={`text-[10px] px-3 py-1 rounded-full border transition-colors flex items-center gap-2 ${
              aiCameraEnabled 
                ? 'bg-cyan-900/50 border-cyan-400 text-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.5)]' 
                : 'bg-slate-900 border-slate-700 text-slate-500 hover:text-slate-300'
            }`}
          >
            <div className={`w-2 h-2 rounded-full ${aiCameraEnabled ? 'bg-cyan-400 animate-pulse' : 'bg-slate-600'}`}></div>
            {aiCameraEnabled ? 'AI CAMERA: ON' : 'AI CAMERA: OFF'}
          </button>
        </div>
      </header>

      {aiCameraEnabled && <AiCameraController onClose={() => setAiCameraEnabled(false)} />}

      {/* Hero Section with Interactive Core */}
      <main className="flex-1 w-full h-full relative z-0">
        <EntityCore onIntentDetected={handleIntentDetected} />
      </main>

      {/* HUD Panels layer (Non-blocking background) */}
      <div className="absolute inset-0 pointer-events-none z-10 p-6 flex justify-between pt-20 pb-10">
        
        {/* Left Side Panels */}
        <div className="flex flex-col gap-6 justify-start">
          {activePanels.includes('youtube') && (
            <div className="pointer-events-auto animate-in fade-in slide-in-from-left-8 duration-500">
              <YoutubeModal query={youtubeQuery} onClose={() => closePanel('youtube')} />
            </div>
          )}
          {activePanels.includes('finance') && (
            <div className="pointer-events-auto animate-in fade-in slide-in-from-left-8 duration-500">
              <FinanceModal onClose={() => closePanel('finance')} />
            </div>
          )}
        </div>

        {/* Center Panel (for wide modals) */}
        {activePanels.includes('tutor') && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto animate-in zoom-in-95 duration-500 z-50">
            <TutorModal onClose={() => closePanel('tutor')} />
          </div>
        )}

        {/* Right Side Panels */}
        <div className="flex flex-col gap-6 justify-start">
          {activePanels.includes('learning') && (
            <div className="pointer-events-auto animate-in fade-in slide-in-from-right-8 duration-500">
              <LearningProgressModal onClose={() => closePanel('learning')} />
            </div>
          )}
          {activePanels.includes('facebook') && (
            <div className="pointer-events-auto animate-in fade-in slide-in-from-right-8 duration-500">
              <FacebookModal onClose={() => closePanel('facebook')} />
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
