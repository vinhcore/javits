import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

interface AiCameraControllerProps {
  onClose?: () => void;
}

export const AiCameraController: React.FC<AiCameraControllerProps> = ({ onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number>();
  const [cursorPos, setCursorPos] = useState({ x: -100, y: -100 });
  const [isPinching, setIsPinching] = useState(false);
  const wasPinchingRef = useRef(false);
  const lastEventTargetRef = useRef<EventTarget | null>(null);

  // Initialize MediaPipe
  useEffect(() => {
    let active = true;

    const initMediaPipe = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
        );
        const handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 2
        });

        if (active) {
          handLandmarkerRef.current = handLandmarker;
          startCamera();
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Lỗi khởi tạo AI');
      }
    };

    initMediaPipe();

    return () => {
      active = false;
      if (handLandmarkerRef.current) {
        handLandmarkerRef.current.close();
      }
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 320, height: 240, facingMode: 'user' } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          setIsLoaded(true);
          requestRef.current = requestAnimationFrame(predictWebcam);
        };
      }
    } catch (err) {
      setError('Không thể truy cập camera. Vui lòng cấp quyền.');
    }
  };

  const lastVideoTimeRef = useRef(-1);
  const lastResultsRef = useRef<any>(null);
  const pinchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Swipe detection refs
  const lastXRef = useRef<number | null>(null);
  const velocityHistoryRef = useRef<number[]>([]);
  const swipeCooldownRef = useRef(false);
  
  // Gesture debounce refs
  const claspFramesRef = useRef(0);
  const fistCooldownRef = useRef(false);
  const isFistNowRef = useRef(false);
  const openPalmCooldownRef = useRef(false);
  const isOpenPalmRef = useRef(false);
  
  // Smoothing and stabilization refs
  const smoothedPosRef = useRef({ x: -100, y: -100 });
  const frozenPosRef = useRef<{ x: number, y: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  const predictWebcam = () => {
    if (!handLandmarkerRef.current || !videoRef.current || videoRef.current.readyState < 2) {
      requestRef.current = requestAnimationFrame(predictWebcam);
      return;
    }

    const startTimeMs = performance.now();
    
    // Only detect if video has a new frame
    if (lastVideoTimeRef.current !== videoRef.current.currentTime) {
      lastVideoTimeRef.current = videoRef.current.currentTime;
      try {
        lastResultsRef.current = handLandmarkerRef.current.detectForVideo(videoRef.current, startTimeMs);
      } catch (err) {
        console.error(err);
      }
    }

    const results = lastResultsRef.current;
    let currentPinch = wasPinchingRef.current;

    if (results && results.landmarks && results.landmarks.length > 0) {
      // Check for two hands clasped in the center to turn off vision
      if (results.landmarks.length >= 2) {
        const palm1 = results.landmarks[0][9];
        const palm2 = results.landmarks[1][9];
        
        const centerDist1X = Math.abs(palm1.x - 0.5);
        const centerDist1Y = Math.abs(palm1.y - 0.5);
        
        const handDx = palm1.x - palm2.x;
        const handDy = palm1.y - palm2.y;
        const handDz = palm1.z - palm2.z;
        const handDistance = Math.sqrt(handDx * handDx + handDy * handDy + handDz * handDz);
        
        // If hands are close to each other (Clap / Clasp)
        if (handDistance < 0.2) {
          claspFramesRef.current += 1;
          if (claspFramesRef.current > 5) {
            if (onClose) {
              onClose();
              return;
            }
          }
        } else {
          claspFramesRef.current = 0;
        }
      } else {
        claspFramesRef.current = 0;
      }

      const landmarks = results.landmarks[0];
      
      // Index 8 is Index Finger Tip, Index 4 is Thumb Tip
      const indexFinger = landmarks[8];
      const thumb = landmarks[4];
      
      const wrist = landmarks[0];
      const getDist = (p1: any, p2: any) => Math.hypot(p1.x - p2.x, p1.y - p2.y, p1.z - p2.z);
      
      // Fist Detection
      const isFistNow = getDist(landmarks[8], wrist) < getDist(landmarks[6], wrist) &&
                        getDist(landmarks[12], wrist) < getDist(landmarks[10], wrist) &&
                        getDist(landmarks[16], wrist) < getDist(landmarks[14], wrist) &&
                        getDist(landmarks[20], wrist) < getDist(landmarks[18], wrist);
      isFistNowRef.current = isFistNow;

      if (isFistNow && !fistCooldownRef.current) {
        window.dispatchEvent(new CustomEvent('aigesture_fist'));
        fistCooldownRef.current = true;
        setTimeout(() => { fistCooldownRef.current = false; }, 2000);
      }
      
      // Open Palm Detection
      const isAllExtended = getDist(landmarks[8], wrist) > getDist(landmarks[6], wrist) &&
                            getDist(landmarks[12], wrist) > getDist(landmarks[10], wrist) &&
                            getDist(landmarks[16], wrist) > getDist(landmarks[14], wrist) &&
                            getDist(landmarks[20], wrist) > getDist(landmarks[18], wrist);
      
      const palmSize = getDist(landmarks[0], landmarks[9]);
      const thumbToPinky = getDist(landmarks[4], landmarks[20]);
      // Finger spread check: distance from thumb to pinky should be wide
      const isOpenPalmNow = isAllExtended && (thumbToPinky > palmSize * 1.5);
      isOpenPalmRef.current = isOpenPalmNow;

      if (isOpenPalmNow && !openPalmCooldownRef.current) {
        window.dispatchEvent(new CustomEvent('aigesture_open_palm'));
        openPalmCooldownRef.current = true;
        setTimeout(() => { openPalmCooldownRef.current = false; }, 2000);
      }
      
      // Video is mirrored, so we mirror X
      const targetX = (1 - indexFinger.x) * window.innerWidth;
      const targetY = indexFinger.y * window.innerHeight;
      
      // Calculate distance between thumb and index finger to detect pinch
      const dx = indexFinger.x - thumb.x;
      const dy = indexFinger.y - thumb.y;
      const dz = indexFinger.z - thumb.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      
      const isPinchingNow = distance < 0.05;
      
      let emitMove = true;

      if (isPinchingNow) {
         currentPinch = true;
         frozenPosRef.current = null; // Clear frozen position
         if (pinchTimeoutRef.current) clearTimeout(pinchTimeoutRef.current);
         pinchTimeoutRef.current = null;
      } else {
         // Finger opened. 
         if (currentPinch) {
            // We are in the 150ms "forgiveness" window.
            // FREEZE the cursor to prevent the "jerk" when opening fingers.
            emitMove = false;
            if (!frozenPosRef.current) {
              frozenPosRef.current = { ...smoothedPosRef.current };
            }
            
            if (!pinchTimeoutRef.current) {
               pinchTimeoutRef.current = setTimeout(() => {
                  currentPinch = false;
                  setIsPinching(false);
                  wasPinchingRef.current = false;
                  
                  // Dispatch Release Event at the FROZEN position
                  const releaseX = frozenPosRef.current ? frozenPosRef.current.x : smoothedPosRef.current.x;
                  const releaseY = frozenPosRef.current ? frozenPosRef.current.y : smoothedPosRef.current.y;
                  
                  const eventDetail = { clientX: releaseX, clientY: releaseY };
                  window.dispatchEvent(new CustomEvent('aicursor_up', { detail: eventDetail }));
                  
                  if (lastEventTargetRef.current) {
                    lastEventTargetRef.current.dispatchEvent(new MouseEvent('mouseup', {
                      view: window, bubbles: true, cancelable: true, clientX: releaseX, clientY: releaseY
                    }));
                    lastEventTargetRef.current.dispatchEvent(new MouseEvent('click', {
                      view: window, bubbles: true, cancelable: true, clientX: releaseX, clientY: releaseY
                    }));
                    lastEventTargetRef.current = null;
                  }
                  
                  frozenPosRef.current = null;
               }, 150);
            }
         }
      }

      // Adaptive EMA Smoothing for cursor
      if (smoothedPosRef.current.x === -100) {
        smoothedPosRef.current = { x: targetX, y: targetY };
      } else if (!frozenPosRef.current) {
        const moveDist = Math.hypot(targetX - smoothedPosRef.current.x, targetY - smoothedPosRef.current.y);
        
        // Dynamic alpha: fast movement = low lag, slow movement = high stability
        let alpha = 0.35;
        if (moveDist > 60) alpha = 0.85;
        else if (moveDist > 20) alpha = 0.6;
        
        // 1px deadzone to avoid micro-stutters
        if (moveDist > 1) {
           smoothedPosRef.current.x += (targetX - smoothedPosRef.current.x) * alpha;
           smoothedPosRef.current.y += (targetY - smoothedPosRef.current.y) * alpha;
        }
      }
      
      // Use frozen position if in release transition, else use smoothed
      const finalX = frozenPosRef.current ? frozenPosRef.current.x : smoothedPosRef.current.x;
      const finalY = frozenPosRef.current ? frozenPosRef.current.y : smoothedPosRef.current.y;

      // Swipe Detection
      if (!currentPinch) {
        if (lastXRef.current !== null) {
          const dx = finalX - lastXRef.current;
          velocityHistoryRef.current.push(dx);
          if (velocityHistoryRef.current.length > 5) velocityHistoryRef.current.shift();
          const avgDx = velocityHistoryRef.current.reduce((a, b) => a + b, 0) / velocityHistoryRef.current.length;
          
          if (!swipeCooldownRef.current) {
            if (avgDx < -30) { // Swipe Left
              window.dispatchEvent(new CustomEvent('aiswipe_left', { detail: { x: finalX, y: finalY } }));
              swipeCooldownRef.current = true;
              setTimeout(() => { swipeCooldownRef.current = false; }, 800);
            } else if (avgDx > 30) { // Swipe Right
              window.dispatchEvent(new CustomEvent('aiswipe_right', { detail: { x: finalX, y: finalY } }));
              swipeCooldownRef.current = true;
              setTimeout(() => { swipeCooldownRef.current = false; }, 800);
            }
          }
        }
        lastXRef.current = finalX;
      } else {
        lastXRef.current = null;
        velocityHistoryRef.current = [];
      }

      // Update Cursor DOM directly to bypass React state lag
      if (cursorRef.current) {
        cursorRef.current.style.left = `${finalX}px`;
        cursorRef.current.style.top = `${finalY}px`;
        cursorRef.current.style.opacity = '1';
      }

      setIsPinching(prev => prev !== currentPinch ? currentPinch : prev);

      // Dispatch Custom Events
      const eventDetail = { clientX: finalX, clientY: finalY };
      
      if (currentPinch && !wasPinchingRef.current) {
        // Just started pinching
        const event = new CustomEvent('aicursor_down', { detail: eventDetail });
        window.dispatchEvent(event);
        
        const targetElement = document.elementFromPoint(finalX, finalY);
        if (targetElement) {
          targetElement.dispatchEvent(new MouseEvent('mousedown', {
            view: window, bubbles: true, cancelable: true, clientX: finalX, clientY: finalY
          }));
          lastEventTargetRef.current = targetElement;
        }
      } else if (currentPinch && wasPinchingRef.current && emitMove) {
        // Moving while pinching
        const event = new CustomEvent('aicursor_move', { detail: eventDetail });
        window.dispatchEvent(event);
        
        if (lastEventTargetRef.current) {
          lastEventTargetRef.current.dispatchEvent(new MouseEvent('mousemove', {
            view: window, bubbles: true, cancelable: true, clientX: finalX, clientY: finalY
          }));
        }
      }

      if (!pinchTimeoutRef.current) {
        wasPinchingRef.current = currentPinch;
      }

    } else if (results) {
      // No hands detected
      smoothedPosRef.current = { x: -100, y: -100 };
      frozenPosRef.current = null;
      if (cursorRef.current) {
        cursorRef.current.style.opacity = '0';
      }
      
      if (wasPinchingRef.current) {
        // Release if lost track
        if (pinchTimeoutRef.current) clearTimeout(pinchTimeoutRef.current);
        const eventDetail = { clientX: smoothedPosRef.current.x, clientY: smoothedPosRef.current.y };
        const event = new CustomEvent('aicursor_up', { detail: eventDetail });
        window.dispatchEvent(event);
        
        if (lastEventTargetRef.current) {
          lastEventTargetRef.current.dispatchEvent(new MouseEvent('mouseup', {
            view: window, bubbles: true, cancelable: true, clientX: smoothedPosRef.current.x, clientY: smoothedPosRef.current.y
          }));
          lastEventTargetRef.current = null;
        }
        
        wasPinchingRef.current = false;
        setIsPinching(prev => prev !== false ? false : prev);
      }
    }

    // --- DRAW LANDMARKS ON CANVAS (SCI-FI HUD STYLE) ---
    const canvasCtx = canvasRef.current?.getContext('2d');
    if (canvasCtx && canvasRef.current && videoRef.current && videoRef.current.videoWidth > 0) {
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      const w = canvasRef.current.width;
      const h = canvasRef.current.height;
      
      canvasCtx.clearRect(0, 0, w, h);
      
      if (results && results.landmarks && results.landmarks.length > 0) {
        for (const landmarks of results.landmarks) {
          // 1. Draw connections (Sharper lines)
          canvasCtx.shadowBlur = 5; // Reduced from 15 for sharpness
          canvasCtx.shadowColor = currentPinch ? '#10b981' : '#22d3ee'; // Emerald or Cyan
          canvasCtx.strokeStyle = currentPinch ? 'rgba(16, 185, 129, 0.9)' : 'rgba(34, 211, 238, 0.9)';
          canvasCtx.lineWidth = 1.5; // Reduced from 2
          
          const connections = [
            [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
            [0, 5], [5, 6], [6, 7], [7, 8], // Index
            [5, 9], [9, 10], [10, 11], [11, 12], // Middle
            [9, 13], [13, 14], [14, 15], [15, 16], // Ring
            [13, 17], [0, 17], [17, 18], [18, 19], [19, 20] // Pinky
          ];

          canvasCtx.beginPath();
          for (const [start, end] of connections) {
             const p1 = landmarks[start];
             const p2 = landmarks[end];
             canvasCtx.moveTo(p1.x * w, p1.y * h);
             canvasCtx.lineTo(p2.x * w, p2.y * h);
          }
          canvasCtx.stroke();

          // 2. Draw joints and tech nodes
          for (let i = 0; i < landmarks.length; i++) {
            const point = landmarks[i];
            const cx = point.x * w;
            const cy = point.y * h;
            
            // Core node - sharper
            canvasCtx.fillStyle = 'rgba(255, 255, 255, 1)';
            canvasCtx.shadowBlur = 3;
            canvasCtx.shadowColor = '#ffffff';
            canvasCtx.beginPath();
            canvasCtx.arc(cx, cy, 2, 0, 2 * Math.PI); // Radius 2 instead of 3
            canvasCtx.fill();
            
            // Draw small crosshairs on key points (fingertips and wrist)
            if (i === 0 || i === 4 || i === 8 || i === 12 || i === 16 || i === 20) {
               canvasCtx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
               canvasCtx.lineWidth = 1;
               canvasCtx.shadowBlur = 0;
               const size = 5;
               canvasCtx.beginPath();
               canvasCtx.moveTo(cx - size, cy);
               canvasCtx.lineTo(cx + size, cy);
               canvasCtx.moveTo(cx, cy - size);
               canvasCtx.lineTo(cx, cy + size);
               canvasCtx.stroke();
            }
          }
          
          // 3. Draw Target Circle / Radar around Palm (approx at landmark 9)
          const palmX = landmarks[9].x * w;
          const palmY = landmarks[9].y * h;
          canvasCtx.strokeStyle = currentPinch ? '#10b981' : '#22d3ee';
          canvasCtx.lineWidth = 1;
          canvasCtx.shadowBlur = 5;
          
          const time = performance.now() / 1000;
          const radius = 25 + Math.sin(time * 5) * 3; // Pulsing effect
          
          canvasCtx.beginPath();
          canvasCtx.arc(palmX, palmY, radius, time, time + Math.PI * 1.5); // Broken circle rotating
          canvasCtx.stroke();
          
          // Inner target lines
          canvasCtx.beginPath();
          canvasCtx.moveTo(palmX - radius - 5, palmY);
          canvasCtx.lineTo(palmX - radius + 5, palmY);
          canvasCtx.moveTo(palmX + radius - 5, palmY);
          canvasCtx.lineTo(palmX + radius + 5, palmY);
          canvasCtx.moveTo(palmX, palmY - radius - 5);
          canvasCtx.lineTo(palmX, palmY - radius + 5);
          canvasCtx.moveTo(palmX, palmY + radius - 5);
          canvasCtx.lineTo(palmX, palmY + radius + 5);
          canvasCtx.stroke();
          
          // 4. Draw HUD Text Readout (connected via line to palm)
          const textX = palmX + 40;
          const textY = palmY - 20;
          
          // Connector line
          canvasCtx.beginPath();
          canvasCtx.moveTo(palmX, palmY);
          canvasCtx.lineTo(textX - 5, textY);
          canvasCtx.lineTo(textX + 10, textY);
          canvasCtx.stroke();
          
          // Text block - smaller
          canvasCtx.shadowBlur = 0;
          canvasCtx.font = "bold 8px monospace";
          
          let gestureColor = '#22d3ee'; // default cyan
          if (currentPinch) gestureColor = '#10b981'; // emerald
          else if (isFistNowRef.current) gestureColor = '#d946ef'; // fuchsia
          else if (isOpenPalmRef.current) gestureColor = '#ef4444'; // red
          
          canvasCtx.fillStyle = gestureColor;
          
          let gestureText = 'OPEN_PALM';
          if (currentPinch) gestureText = 'PINCH_ACTIVE';
          else if (isFistNowRef.current) gestureText = 'FIST_DETECTED (VOICE)';
          else if (isOpenPalmRef.current) gestureText = 'HALT_DETECTED (STOP)';
          
          canvasCtx.fillText(`GESTURE: ${gestureText}`, textX, textY - 10);
          canvasCtx.fillStyle = 'rgba(255, 255, 255, 0.7)';
          canvasCtx.font = "7px monospace";
          canvasCtx.fillText(`BIOMETRIC: HAND_DETECTED`, textX, textY);
          canvasCtx.fillText(`COORD_X: ${palmX.toFixed(1)}`, textX, textY + 9);
          canvasCtx.fillText(`COORD_Y: ${palmY.toFixed(1)}`, textX, textY + 18);
          
          // Link thumb and index heavily if pinching
          if (currentPinch) {
            canvasCtx.strokeStyle = 'rgba(16, 185, 129, 0.9)';
            canvasCtx.lineWidth = 2.5; // Reduced from 4
            canvasCtx.beginPath();
            canvasCtx.moveTo(landmarks[8].x * w, landmarks[8].y * h);
            canvasCtx.lineTo(landmarks[4].x * w, landmarks[4].y * h);
            canvasCtx.stroke();
          }
        }
      } else {
        // Draw Scanning Idle UI when no hands detected
        const time = performance.now() / 1000;
        const lineY = ((time * 0.5) % 1) * h; // Scanline moving down
        
        // Scanline
        canvasCtx.fillStyle = 'rgba(34, 211, 238, 0.15)';
        canvasCtx.fillRect(0, lineY, w, 4);
        canvasCtx.fillStyle = 'rgba(34, 211, 238, 0.8)';
        canvasCtx.fillRect(0, lineY + 1, w, 1);
        
        // Corner brackets
        canvasCtx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
        canvasCtx.lineWidth = 2;
        const s = 15;
        canvasCtx.beginPath();
        canvasCtx.moveTo(10, 10 + s); canvasCtx.lineTo(10, 10); canvasCtx.lineTo(10 + s, 10); // TL
        canvasCtx.moveTo(w - 10 - s, 10); canvasCtx.lineTo(w - 10, 10); canvasCtx.lineTo(w - 10, 10 + s); // TR
        canvasCtx.moveTo(10, h - 10 - s); canvasCtx.lineTo(10, h - 10); canvasCtx.lineTo(10 + s, h - 10); // BL
        canvasCtx.moveTo(w - 10 - s, h - 10); canvasCtx.lineTo(w - 10, h - 10); canvasCtx.lineTo(w - 10, h - 10 - s); // BR
        canvasCtx.stroke();
        
        // Idle text
        canvasCtx.font = "10px monospace";
        canvasCtx.fillStyle = 'rgba(34, 211, 238, 0.8)';
        canvasCtx.fillText("SYSTEM STATUS: STANDBY", 15, 25);
        canvasCtx.fillText("AWAITING BIOMETRICS...", 15, 40);
      }
    }

    requestRef.current = requestAnimationFrame(predictWebcam);
  };

  return (
    <>
      {/* Full Screen Video Feed with Skeleton Overlay */}
      <div className="fixed inset-0 w-screen h-screen bg-slate-950 overflow-hidden z-[0] pointer-events-none flex items-center justify-center">
        
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          muted
          className={`absolute inset-0 w-full h-full object-cover transform -scale-x-100 opacity-50 ${!isLoaded ? 'opacity-0' : ''}`} 
        />
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full object-cover transform -scale-x-100 pointer-events-none ${!isLoaded ? 'opacity-0' : ''}`}
        />

        {error ? (
          <div className="text-rose-400 text-sm p-4 text-center z-10 bg-black/50 backdrop-blur rounded-xl border border-rose-500/50 pointer-events-auto">{error}</div>
        ) : !isLoaded ? (
          <div className="flex flex-col items-center gap-4 z-10 bg-black/50 p-6 rounded-2xl backdrop-blur-sm border border-cyan-500/30">
            <div className="w-10 h-10 border-2 border-t-cyan-400 border-cyan-900 rounded-full animate-spin"></div>
            <div className="text-cyan-400 text-sm animate-pulse font-mono tracking-widest">INIT_AI_VISION...</div>
          </div>
        ) : (
          <>
            {/* Visual indicators */}
            <div className="absolute top-24 left-6 flex items-center gap-2 z-10">
              <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.8)]"></div>
              <span className="text-xs text-white font-mono bg-black/60 backdrop-blur-sm px-2 py-1 rounded border border-white/10">AI_VISION_ACTIVE</span>
            </div>
            {isPinching && (
              <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-sm text-emerald-400 font-mono font-bold bg-emerald-950/80 backdrop-blur-md px-4 py-2 rounded-full border border-emerald-500/50 z-10 animate-in fade-in zoom-in duration-100 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
                LOCKED (PINCH)
              </div>
            )}
          </>
        )}
        {onClose && (
           <button 
             onClick={onClose}
             className="absolute top-2 right-2 w-6 h-6 rounded-full bg-cyan-950/80 text-cyan-400 flex items-center justify-center hover:bg-cyan-900 hover:text-cyan-300 transition-colors z-20 border border-cyan-800"
           >
             <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
           </button>
        )}
      </div>

      {/* AI Cursor Overlay */}
      <div 
        ref={cursorRef}
        className="fixed pointer-events-none z-[1000] rounded-full opacity-0"
        style={{ 
          transform: 'translate(-50%, -50%)',
          width: isPinching ? '16px' : '24px',
          height: isPinching ? '16px' : '24px',
          backgroundColor: isPinching ? 'rgba(16, 185, 129, 0.6)' : 'rgba(6, 182, 212, 0.4)',
          border: isPinching ? '2px solid rgb(52, 211, 153)' : '2px solid rgb(34, 211, 238)',
          boxShadow: isPinching ? '0 0 15px rgba(16, 185, 129, 0.8)' : '0 0 10px rgba(6, 182, 212, 0.6)',
          transition: 'width 0.1s, height 0.1s, background-color 0.1s, border 0.1s, box-shadow 0.1s' // Removed positional transition to eliminate CSS lag
        }}
      >
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white"></div>
      </div>
    </>
  );
};
