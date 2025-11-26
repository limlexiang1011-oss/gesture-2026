
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { HandLandmarkerResult, CountdownStage } from './types';
import HandTracker from './components/HandTracker';
import ParticleSystem from './components/ParticleSystem';
import Fireworks from './components/Fireworks';
import { Sparkles, Loader, Hand } from 'lucide-react';
import { generateNewYearWish } from './services/geminiService';

// Helper to count fingers
const getFingerCount = (landmarks: { x: number; y: number; z: number }[]) => {
  const wrist = landmarks[0];
  const tips = [8, 12, 16, 20]; // Index, Middle, Ring, Pinky
  const pips = [6, 10, 14, 18]; // PIP Joints

  let count = 0;

  // Check 4 fingers (Tip further from wrist than PIP)
  tips.forEach((tipIdx, index) => {
    const tip = landmarks[tipIdx];
    const pip = landmarks[pips[index]];
    const distTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
    const distPip = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
    
    // Threshold: Tip must be clearly extended
    if (distTip > distPip * 1.1) {
      count++;
    }
  });

  // Check Thumb
  // Compare distance of Thumb Tip(4) to Pinky Base(17) vs Thumb Joint(3) to Pinky Base(17)
  const thumbTip = landmarks[4];
  const thumbIp = landmarks[3];
  const pinkyMcp = landmarks[17];
  
  const distThumbTip = Math.hypot(thumbTip.x - pinkyMcp.x, thumbTip.y - pinkyMcp.y);
  const distThumbIp = Math.hypot(thumbIp.x - pinkyMcp.x, thumbIp.y - pinkyMcp.y);
  
  // Thumb is considered open if tip is significantly further from pinky base
  if (distThumbTip > distThumbIp * 1.1) {
    count++;
  }

  return count;
};

// Helper to detect open palm (reuse specific logic or just use getFingerCount >= 5)
const isHandOpen = (landmarks: { x: number; y: number; z: number }[]) => {
  return getFingerCount(landmarks) === 5;
};

const App: React.FC = () => {
  const [handPosition, setHandPosition] = useState<{ x: number; y: number } | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [stage, setStage] = useState<CountdownStage>('IDLE');
  const [displayText, setDisplayText] = useState("Ready?");
  const [aiWish, setAiWish] = useState<string | null>(null);
  const [generatingWish, setGeneratingWish] = useState(false);
  
  // Progress states for gestures
  const [startProgress, setStartProgress] = useState(0);

  // Refs for gesture holding logic
  const startHoldStart = useRef<number | null>(null);
  const launchHoldStart = useRef<number | null>(null);
  
  const START_HOLD_DURATION = 600; // ms to start
  const LAUNCH_DEBOUNCE = 300; // Short debounce to prevent flickering when transitioning 1->0

  const startCountdownMode = useCallback(() => {
    setStage('COUNTDOWN');
    setDisplayText("5");
    setAiWish(null);
    setStartProgress(0);
    startHoldStart.current = null;
  }, []);

  const triggerCelebration = useCallback(() => {
    setStage('CELEBRATION');
    setDisplayText("Happy New Year");
    launchHoldStart.current = null;
    // Sequence: Happy New Year -> 2026
    setTimeout(() => setDisplayText("2026"), 3000);
  }, []);

  const handleGenerateWish = async () => {
    setGeneratingWish(true);
    const wish = await generateNewYearWish();
    setAiWish(wish);
    setGeneratingWish(false);
  };

  const restart = () => {
    setStage('IDLE');
    setDisplayText("Ready?");
    setAiWish(null);
  };

  // Hand tracking callback
  const handleHandUpdate = useCallback((result: HandLandmarkerResult | null) => {
    // Stop interaction during celebration text display
    if (stage === 'CELEBRATION') {
      if (handPosition !== null) setHandPosition(null);
      return;
    }

    if (result && result.landmarks.length > 0) {
      const landmarks = result.landmarks[0];
      const point = landmarks[9]; // Middle finger knuckle
      setHandPosition({ x: point.x, y: point.y });

      const fingers = getFingerCount(landmarks);

      // --- IDLE STAGE: Wait for Open Hand (5) ---
      if (stage === 'IDLE') {
        if (fingers === 5) {
          if (startHoldStart.current === null) startHoldStart.current = Date.now();
          const elapsed = Date.now() - startHoldStart.current;
          setStartProgress(Math.min(elapsed / START_HOLD_DURATION, 1));

          if (elapsed > START_HOLD_DURATION) {
            startCountdownMode();
          }
        } else {
          startHoldStart.current = null;
          setStartProgress(0);
        }
      }

      // --- COUNTDOWN STAGE: Mirror Gestures & Detect Fist (0) ---
      if (stage === 'COUNTDOWN') {
        // Update display text to match finger count immediately (1-5)
        if (fingers > 0) {
           setDisplayText(fingers.toString());
           // Reset launch timer if they open hand
           launchHoldStart.current = null;
        } else {
           // Finger count is 0 (Fist) -> Trigger Celebration
           // We do NOT show "0". We just check for stability then fire.
           
           if (launchHoldStart.current === null) launchHoldStart.current = Date.now();
           const elapsed = Date.now() - launchHoldStart.current;

           if (elapsed > LAUNCH_DEBOUNCE) {
             triggerCelebration();
           }
        }
      }

    } else {
       // Lost hand
       startHoldStart.current = null;
       launchHoldStart.current = null;
       setStartProgress(0);
    }
  }, [stage, startCountdownMode, triggerCelebration, handPosition]);

  return (
    <div className="w-full h-screen bg-black text-white overflow-hidden relative font-sans selection:bg-cyan-500/30">
      {/* 3D Scene */}
      <div className="absolute inset-0 z-0">
        <Canvas camera={{ position: [0, 0, 10], fov: 45 }}>
          <color attach="background" args={['#050505']} />
          <ambientLight intensity={0.5} />
          
          <ParticleSystem 
            displayText={displayText} 
            handPosition={handPosition}
          />

          {stage === 'CELEBRATION' && <Fireworks />}
          
          <EffectComposer>
             <Bloom luminanceThreshold={0.2} luminanceSmoothing={0.9} intensity={1.5} radius={0.5} />
          </EffectComposer>
        </Canvas>
      </div>

      {/* Hand Tracker */}
      <HandTracker 
        onHandUpdate={handleHandUpdate} 
        isReady={isReady} 
        setIsReady={setIsReady} 
      />

      {/* UI Overlay */}
      <div className="absolute inset-0 z-10 pointer-events-none flex flex-col items-center justify-end pb-12">
        
        <div className="pointer-events-auto text-center space-y-4">
          
          {/* Loading State */}
          {!isReady && (
            <div className="flex items-center gap-2 text-cyan-400 animate-pulse bg-black/50 px-4 py-2 rounded-full border border-cyan-500/30 backdrop-blur-md">
              <Loader className="w-4 h-4 animate-spin" />
              <span>Initializing Vision System...</span>
            </div>
          )}

          {/* IDLE Instructions */}
          {isReady && stage === 'IDLE' && (
            <div className="bg-black/40 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-2xl max-w-md mx-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-500 mb-2">
                Gesture 2026
              </h1>
              <div className="flex flex-col items-center gap-4">
                <div className="flex flex-col items-center gap-2">
                   <div className={`relative flex items-center justify-center w-16 h-16 rounded-full border-2 transition-all duration-300 ${startProgress > 0 ? 'border-cyan-400 bg-cyan-900/20 scale-110' : 'border-white/20'}`}>
                      <Hand className={`w-8 h-8 transition-colors ${startProgress > 0 ? 'text-cyan-400' : 'text-white/50'}`} />
                      {startProgress > 0 && (
                        <svg className="absolute inset-0 -rotate-90 w-full h-full p-0.5">
                          <circle cx="30" cy="30" r="28" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="176" strokeDashoffset={176 - (176 * startProgress)} className="text-cyan-400" />
                        </svg>
                      )}
                   </div>
                   <p className="text-cyan-300 font-bold tracking-wider text-sm uppercase animate-pulse">
                     {startProgress > 0 ? "Hold Steady..." : "Show Open Palm 🖐️ to Start"}
                   </p>
                </div>
              </div>
            </div>
          )}

          {/* COUNTDOWN Instructions */}
          {stage === 'COUNTDOWN' && (
            <div className="flex flex-col items-center gap-4 animate-in fade-in slide-in-from-bottom-2">
               <div className="bg-black/40 backdrop-blur-md px-6 py-3 rounded-full border border-white/10 flex items-center gap-4">
                  <span className="text-gray-300 text-sm">Use fingers to count down:</span>
                  <div className="flex gap-2 font-mono text-cyan-400 font-bold">
                    <span>5</span><span>4</span><span>3</span><span>2</span><span>1</span>
                  </div>
               </div>
               
               {/* Quick Instruction for Launch */}
               <div className="animate-pulse">
                 <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-red-900/30 border border-red-500/30 text-red-300">
                    <span className="font-bold tracking-wider text-xs uppercase">
                      Clench Fist ✊ for New Year!
                    </span>
                 </div>
               </div>
            </div>
          )}

          {/* CELEBRATION UI */}
          {stage === 'CELEBRATION' && displayText === "2026" && (
            <div className="animate-in fade-in zoom-in duration-500 flex flex-col items-center gap-4">
              {aiWish ? (
                <div className="bg-black/60 backdrop-blur-xl p-6 rounded-xl border border-gold/30 max-w-lg mx-4 text-center shadow-[0_0_30px_rgba(255,215,0,0.1)]">
                   <Sparkles className="w-6 h-6 text-yellow-400 mx-auto mb-2" />
                   <p className="text-lg font-light text-yellow-100 leading-relaxed italic">
                     "{aiWish}"
                   </p>
                   <button 
                    onClick={restart}
                    className="mt-6 text-xs text-white/50 hover:text-white underline transition"
                   >
                     Restart
                   </button>
                </div>
              ) : (
                <button
                  onClick={handleGenerateWish}
                  disabled={generatingWish}
                  className="pointer-events-auto px-6 py-2 bg-gradient-to-r from-yellow-600 to-yellow-800 text-yellow-100 rounded-full border border-yellow-500/50 hover:border-yellow-400 transition flex items-center gap-2 shadow-lg shadow-yellow-900/20"
                >
                  {generatingWish ? <Loader className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Make a Wish for 2026
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;
