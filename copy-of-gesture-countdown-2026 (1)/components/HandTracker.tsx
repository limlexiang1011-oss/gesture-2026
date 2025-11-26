import React, { useEffect, useRef } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { HandLandmarkerResult } from '../types';

interface HandTrackerProps {
  onHandUpdate: (result: HandLandmarkerResult | null) => void;
  isReady: boolean;
  setIsReady: (ready: boolean) => void;
}

const HandTracker: React.FC<HandTrackerProps> = ({ onHandUpdate, setIsReady }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number>();
  
  // Store the latest callback in a ref to avoid stale closures in the animation loop
  const onHandUpdateRef = useRef(onHandUpdate);

  useEffect(() => {
    onHandUpdateRef.current = onHandUpdate;
  }, [onHandUpdate]);

  useEffect(() => {
    const initHandLandmarker = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
        );
        handLandmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 1
        });
        
        startWebcam();
      } catch (error) {
        console.error("Error initializing hand landmarker:", error);
      }
    };

    initHandLandmarker();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startWebcam = async () => {
    if (!videoRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 }
      });
      videoRef.current.srcObject = stream;
      videoRef.current.addEventListener("loadeddata", predictWebcam);
      setIsReady(true);
    } catch (err) {
      console.error("Webcam access denied", err);
    }
  };

  const predictWebcam = () => {
    if (handLandmarkerRef.current && videoRef.current) {
      if (videoRef.current.videoWidth > 0 && videoRef.current.videoHeight > 0) {
        const startTimeMs = performance.now();
        const result = handLandmarkerRef.current.detectForVideo(videoRef.current, startTimeMs);
        
        if (result.landmarks && result.landmarks.length > 0) {
           onHandUpdateRef.current({ 
             landmarks: result.landmarks, 
             worldLandmarks: result.worldLandmarks 
           });
        } else {
           onHandUpdateRef.current(null);
        }
      }
    }
    requestRef.current = requestAnimationFrame(predictWebcam);
  };

  return (
    <div className="absolute top-4 right-4 z-50 opacity-80 pointer-events-none border border-white/20 rounded-lg overflow-hidden shadow-lg shadow-cyan-500/20">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="w-32 h-24 object-cover transform -scale-x-100" // Mirror effect
      />
      <div className="absolute bottom-1 left-2 text-[10px] text-white/70 font-mono">
        Hand Tracking Active
      </div>
    </div>
  );
};

export default HandTracker;