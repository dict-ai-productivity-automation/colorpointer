import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { 
  Camera, 
  CameraOff,
  Sliders, 
  Settings, 
  Sparkles, 
  RefreshCw, 
  ArrowLeft, 
  Info, 
  Maximize2, 
  Palette,
  Check,
  Zap,
  Cpu,
  MonitorPlay,
  RotateCcw,
  Eye,
  EyeOff,
  HelpCircle
} from 'lucide-react';
import { COLOR_THEMES, GESTURE_INSTRUCTIONS } from '../constants/themes';
import { StudioSettings, DetectedGesture, GestureType, Coordinates } from '../types';
import { analyzeHandGestures, SmoothFilter } from '../utils/gestureDetector';
import ArtCanvas from './ArtCanvas';

// Connect type references for dynamically imported scripts
declare global {
  interface Window {
    Hands: any;
    Camera: any;
  }
}

interface ArtStudioProps {
  onBackToHome: () => void;
}

export default function ArtStudio({ onBackToHome }: ArtStudioProps) {
  // 1. App Configuration & Settings
  const [settings, setSettings] = useState<StudioSettings>({
    sensitivity: 0.35, // 0.1 to 1.0 (Alpha coefficient)
    particleCount: 220,
    brushSize: 10,
    themeId: 'cosmic-dusk',
    showSkeleton: true,
    gravity: 0.1, // upward environmental draft speed
    friction: 0.97, // visual trail delay
    useWebcam: false // default starting on mouse mode so frame loads instantly without warning
  });

  const [activeGesture, setActiveGesture] = useState<DetectedGesture>({
    type: GestureType.NONE,
    confidence: 0,
    gestureLabel: 'Interactive Standby',
    details: 'Move your mouse inside the canvas or connect camera',
    fingersRaised: { thumb: false, index: false, middle: false, ring: false, pinky: false },
    point: { x: 0.5, y: 0.5 }
  });

  const [fps, setFps] = useState<number>(60);
  const [mediaPipeStatus, setMediaPipeStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [simulatedSelectedGesture, setSimulatedSelectedGesture] = useState<GestureType>(GestureType.OPEN_PALM);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRef = useRef<any>(null);
  const handsRef = useRef<any>(null);
  const artCanvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const skeletonCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const coordinateFilterRef = useRef(new SmoothFilter());
  
  // Mouse mapping details
  const [isMouseDown, setIsMouseDown] = useState(false);
  const mousePointRef = useRef<Coordinates>({ x: 0.5, y: 0.5 });

  // Select current colors
  const currentTheme = COLOR_THEMES.find(t => t.id === settings.themeId) || COLOR_THEMES[0];

  // 2. Load MediaPipe dependencies dynamically if camera mode is turned on
  useEffect(() => {
    let active = true;

    if (!settings.useWebcam) {
      stopCameraAndHandlers();
      return;
    }

    const initMediaPipe = async () => {
      setMediaPipeStatus('loading');
      setErrorMessage(null);

      // Verify CDNs loaded successfully from index.html (window.Hands and window.Camera)
      let attempts = 0;
      const verifyGlobals = () => {
        if (window.Hands && window.Camera) {
          return true;
        }
        attempts++;
        if (attempts > 30) {
          return false;
        }
        return new Promise(resolve => setTimeout(resolve, 200)).then(verifyGlobals);
      };

      const loaded = await verifyGlobals();
      if (!loaded || !active) {
        setMediaPipeStatus('error');
        setErrorMessage('Failed to load Computer Vision modules from CDN. Check connection.');
        setSettings(prev => ({ ...prev, useWebcam: false }));
        return;
      }

      try {
        // Initialize MediaPipe Hands class
        const hands = new window.Hands({
          locateFile: (file: string) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
          }
        });

        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.55,
          minTrackingConfidence: 0.55
        });

        hands.onResults((results: any) => {
          if (!active || !settings.useWebcam) return;
          
          let rawGesture: DetectedGesture;

          if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];
            rawGesture = analyzeHandGestures(landmarks);

            // Draw PIP Skeletal Overlay in real time
            drawSkeletalOverlay(landmarks);
          } else {
            // No hands found
            rawGesture = {
              type: GestureType.NONE,
              confidence: 0,
              gestureLabel: 'Searching for hand...',
              details: 'Bring your forearm and palm clearly into camera viewport',
              fingersRaised: { thumb: false, index: false, middle: false, ring: false, pinky: false },
              point: mousePointRef.current // retain last point
            };
            clearSkeletalCanvas();
          }

          // Apply sensitivity low pass coordinate smoothing
          const alpha = settings.sensitivity * 0.9 + 0.1; // mapping 0.1 to 1.0 safely
          const smoothedPoint = coordinateFilterRef.current.update(rawGesture.point, alpha);
          
          setActiveGesture({
            ...rawGesture,
            point: smoothedPoint
          });
        });

        handsRef.current = hands;
        setMediaPipeStatus('loaded');

        // Capture webcam stream
        await startWebcam(hands);

      } catch (err: any) {
        console.error("Camera startup crashed", err);
        stopCameraAndHandlers(); // Clean up other states first
        setMediaPipeStatus('error');
        setErrorMessage(err.message || 'Webcam permission denied or camera occupied.');
      }
    };

    initMediaPipe();

    return () => {
      active = false;
    };
  }, [settings.useWebcam]);

  // Handle webcam capture stream
  const startWebcam = async (handsInstance: any) => {
    if (!videoRef.current) return;

    try {
      // Prompt for camera access
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false
      });

      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      videoRef.current.play();

      // Setup Camera Utility
      const cameraObj = new window.Camera(videoRef.current, {
        onFrame: async () => {
          if (videoRef.current && settings.useWebcam) {
            await handsInstance.send({ image: videoRef.current });
          }
        },
        width: 640,
        height: 480
      });

      cameraObj.start();
      cameraRef.current = cameraObj;
    } catch (err: any) {
      throw new Error('Webcam access was blocked. Verify permissions in iframe/browser settings.');
    }
  };

  const stopCameraAndHandlers = () => {
    clearSkeletalCanvas();
    
    if (cameraRef.current) {
      try { cameraRef.current.stop(); } catch(e){}
      cameraRef.current = null;
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    if (handsRef.current) {
      try { handsRef.current.close(); } catch(e){}
      handsRef.current = null;
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setMediaPipeStatus('idle');
  };

  // Turn off streams on unmount
  useEffect(() => {
    return () => {
      stopCameraAndHandlers();
    };
  }, []);

  // 3. Drawing MediaPipe points on tiny overlay PIP canvas
  const drawSkeletalOverlay = (landmarks: any[]) => {
    const canvas = skeletonCanvasRef.current;
    if (!canvas || !settings.showSkeleton) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw hand skeleton lines
    const connections = [
      // Wrist to pinky base
      [0, 1], [1, 2], [2, 3], [3, 4],
      // Index finger
      [0, 5], [5, 6], [6, 7], [7, 8],
      // Middle finger
      [9, 10], [10, 11], [11, 12],
      // Ring finger
      [13, 14], [14, 15], [15, 16],
      // Pinky finger
      [17, 18], [18, 19], [19, 20],
      // Knuckle connections
      [5, 9], [9, 13], [13, 17], [0, 17]
    ];

    ctx.strokeStyle = '#22c55e'; // green skeleton lines
    ctx.lineWidth = 2;
    
    // Draw joints
    connections.forEach(([from, to]) => {
      const ptFrom = landmarks[from];
      const ptTo = landmarks[to];
      if (ptFrom && ptTo) {
        // Since camera feed is mirrored, we invert X (1 - x) to draw aligned landmarks
        ctx.beginPath();
        ctx.moveTo((1 - ptFrom.x) * canvas.width, ptFrom.y * canvas.height);
        ctx.lineTo((1 - ptTo.x) * canvas.width, ptTo.y * canvas.height);
        ctx.stroke();
      }
    });

    // Draw joint particles
    landmarks.forEach((joint, idx) => {
      ctx.beginPath();
      ctx.arc((1 - joint.x) * canvas.width, joint.y * canvas.height, 3, 0, Math.PI * 2);
      ctx.fillStyle = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20 ? '#ef4444' : '#3b82f6';
      ctx.fill();
    });
  };

  const clearSkeletalCanvas = () => {
    const canvas = skeletonCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  // 4. Mouse interaction fallback controllers (Simulation mechanics)
  const handleMouseInteraction = (type: 'move' | 'down' | 'up' | 'leave', e?: React.MouseEvent) => {
    if (settings.useWebcam) return; // ignore mouse inputs model tracking runs on webcam

    if (type === 'leave') {
      setActiveGesture(prev => ({
        ...prev,
        type: GestureType.NONE,
        gestureLabel: 'Interactive Standby',
        details: 'Move mouse over canvas to paint'
      }));
      return;
    }

    const wrapper = artCanvasWrapperRef.current;
    if (!wrapper) return;

    if (e) {
      const rect = wrapper.getBoundingClientRect();
      // Raw tracking mapped 0 to 1
      const mx = (e.clientX - rect.left) / rect.width;
      const my = (e.clientY - rect.top) / rect.height;
      mousePointRef.current = { x: mx, y: my };
    }

    if (type === 'down') {
      setIsMouseDown(true);
    } else if (type === 'up') {
      setIsMouseDown(false);
    }

    // Determine target mock physical gesture
    let resolvedGesture = simulatedSelectedGesture;
    let label = 'Moving brush';
    let details = 'Emitting fluid dust lanes';

    if (type === 'down' || (type === 'move' && isMouseDown)) {
      resolvedGesture = GestureType.CLOSED_FIST;
      label = 'Closed Fist (Charging)';
      details = 'Charging vacuum force center. Release mouse click to BLAST!';
    } else {
      // Retrieve toolbar options
      if (simulatedSelectedGesture === GestureType.OPEN_PALM) {
        label = 'Simulated Open Palm';
        details = 'Releasing grand expanding linear space fog.';
      } else if (simulatedSelectedGesture === GestureType.PINCH) {
        label = 'Simulated Pinch Vortex';
        details = 'Shaping a strong suction coordinate orbit.';
      } else if (simulatedSelectedGesture === GestureType.RAISED_FINGERS) {
        label = 'Simulated Precision Paintbrush';
        details = 'Emitting tight streams of high-intensity ribbon ink.';
      } else if (simulatedSelectedGesture === GestureType.NONE) {
        label = 'Simulated Idle Hand';
        details = 'Waiting in frame... Hover to track coords.';
      }
    }

    // Smooth movement mapping sensitivity slider
    const alpha = settings.sensitivity * 0.9 + 0.1;
    const smoothedPoint = coordinateFilterRef.current.update(mousePointRef.current, alpha);

    setActiveGesture({
      type: resolvedGesture,
      confidence: 1.0,
      gestureLabel: label,
      details,
      fingersRaised: {
        thumb: resolvedGesture === GestureType.OPEN_PALM,
        index: resolvedGesture === GestureType.RAISED_FINGERS || resolvedGesture === GestureType.OPEN_PALM,
        middle: resolvedGesture === GestureType.OPEN_PALM,
        ring: resolvedGesture === GestureType.OPEN_PALM,
        pinky: resolvedGesture === GestureType.OPEN_PALM
      },
      point: smoothedPoint
    });
  };

  return (
    <div className="min-h-screen bg-[#050505] text-[#E0E0E0] flex flex-col md:flex-row h-screen overflow-hidden font-sans">
      
      {/* LEFT DRAWER CONTROL PANEL */}
      <aside className="w-full md:w-[350px] bg-[#0B0B0B] border-b md:border-b-0 md:border-r border-white/5 flex flex-col justify-between shrink-0 h-[40%] md:h-full z-20 shadow-2xl relative">
        
        {/* Upper Side: Tools */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          
          {/* Header row */}
          <div className="flex items-center justify-between pb-4 border-b border-white/5">
            <button 
              id="back-btn"
              onClick={onBackToHome}
              className="text-xs text-slate-400 hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Landing Hub
            </button>
            <div className="flex items-center gap-1.5 text-xs text-cyan-400 font-mono tracking-wider font-bold uppercase">
              <Sparkles className="w-3.5 h-3.5" /> Studio active
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="font-serif italic text-xl text-slate-100 tracking-tight">Kinetics Art Space</h2>
            <p className="text-[11px] text-slate-500">Configure parameters of real-time particle fluid dynamics.</p>
          </div>

          {/* Controller Mode Toggles */}
          <div className="space-y-2">
            <label className="text-xs font-mono font-medium text-slate-400 block">Input Source:</label>
            <div className="grid grid-cols-2 gap-2 bg-black p-1 rounded-lg border border-white/5">
              <button
                id="toggle-mouse-mode"
                onClick={() => setSettings(p => ({ ...p, useWebcam: false }))}
                className={`py-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all text-center cursor-pointer ${!settings.useWebcam ? 'bg-white text-black shadow' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <MonitorPlay className="w-3.5 h-3.5" />
                Mouse Brush
              </button>
              <button
                id="toggle-webcam-mode"
                onClick={() => setSettings(p => ({ ...p, useWebcam: true }))}
                className={`py-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all text-center cursor-pointer ${settings.useWebcam ? 'bg-cyan-400 text-black shadow' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Camera className="w-3.5 h-3.5" />
                Webcam Rig
              </button>
            </div>
          </div>

          {/* Calibration / Sensitivity Controls */}
          <div className="space-y-4 pt-1">
            <div className="flex justify-between items-center text-xs">
              <span className="font-mono text-slate-400 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" /> Viscosity (Smoothing)
              </span>
              <span className="font-mono font-bold text-cyan-300">{Math.round((1 - settings.sensitivity) * 100)}%</span>
            </div>
            <div className="space-y-1">
              {/* Higher sensitivity index = lower actual coefficient (more average smoothing) */}
              <input 
                id="viscosity-range"
                type="range"
                min="0.05"
                max="0.85"
                step="0.05"
                value={1 - settings.sensitivity}
                onChange={(e) => setSettings(p => ({ ...p, sensitivity: 1 - parseFloat(e.target.value) }))}
                className="w-full h-1 bg-black rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
              <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                <span>IMMEDIATE SNAP</span>
                <span>DREAMY LAG</span>
              </div>
            </div>
          </div>

          {/* Color Presets */}
          <div className="space-y-3">
            <label className="text-xs font-mono font-medium text-slate-400 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-cyan-400" /> Active Color Theme
            </label>
            
            <div className="grid grid-cols-1 gap-2">
              {COLOR_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  onClick={() => setSettings(p => ({ ...p, themeId: theme.id }))}
                  className={`flex items-center justify-between p-2 rounded-lg border text-left transition-all cursor-pointer ${settings.themeId === theme.id ? 'bg-black border-cyan-400/50' : 'bg-black/40 border-white/5 hover:bg-black/75 hover:border-white/10'}`}
                >
                  <div className="space-y-0.5">
                    <span className="text-xs font-medium text-slate-200 block">{theme.name}</span>
                    <span className="text-[9px] text-slate-500 uppercase tracking-widest font-mono">{theme.category}</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <div className="flex gap-0.5">
                      {theme.colors.map(col => (
                        <span key={col} className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: col }} />
                      ))}
                    </div>
                    {settings.themeId === theme.id ? (
                      <Check className="w-3.5 h-3.5 text-cyan-400" />
                    ) : (
                      <span className="w-3.5" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Physics configuration */}
          <div className="space-y-4 pt-2 border-t border-white/5">
            <span className="text-xs font-mono font-medium text-slate-400 block flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-cyan-400" /> Physics Engine Tuner
            </span>

            {/* Particle Limit */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-[11px] text-slate-400">
                <span>Maximum Particle Limit:</span>
                <span className="font-mono font-bold text-slate-200">{settings.particleCount} smoke puffs</span>
              </div>
              <input 
                id="particlecount-range"
                type="range"
                min="50"
                max="450"
                step="25"
                value={settings.particleCount}
                onChange={(e) => setSettings(p => ({ ...p, particleCount: parseInt(e.target.value) }))}
                className="w-full h-1 bg-black rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            {/* Upward Drift (Gravity) */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-[11px] text-slate-400">
                <span>Environmental Upward Drift:</span>
                <span className="font-mono font-bold text-slate-300">{Math.round(settings.gravity * 100)}% drift</span>
              </div>
              <input 
                id="gravity-range"
                type="range"
                min="-0.1"
                max="0.5"
                step="0.05"
                value={settings.gravity}
                onChange={(e) => setSettings(p => ({ ...p, gravity: parseFloat(e.target.value) }))}
                className="w-full h-1 bg-black rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            {/* Friction */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-[11px] text-slate-400">
                <span>Smoke Viscous Friction:</span>
                <span className="font-mono font-bold text-slate-300">{Math.round((1 - settings.friction) * 1000) / 10}%</span>
              </div>
              <input 
                id="friction-range"
                type="range"
                min="0.91"
                max="0.99"
                step="0.01"
                value={settings.friction}
                onChange={(e) => setSettings(p => ({ ...p, friction: parseFloat(e.target.value) }))}
                className="w-full h-1 bg-black rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            {/* Brush Size */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-[11px] text-slate-400">
                <span>Emanating Brush Size:</span>
                <span className="font-mono font-bold text-slate-300">{settings.brushSize * 4}px</span>
              </div>
              <input 
                id="brushsize-range"
                type="range"
                min="4"
                max="25"
                step="1"
                value={settings.brushSize}
                onChange={(e) => setSettings(p => ({ ...p, brushSize: parseInt(e.target.value) }))}
                className="w-full h-1 bg-black rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>
            
            {/* Show skeleton skeletal tracking overlay toggle */}
            {settings.useWebcam && (
              <div className="flex justify-between items-center text-xs py-1">
                <span className="font-mono text-slate-400">Show computer vision overlay:</span>
                <button
                  id="toggle-skeleton-overlay"
                  onClick={() => setSettings(p => ({ ...p, showSkeleton: !p.showSkeleton }))}
                  className={`p-1 px-2.5 rounded text-xs font-mono font-medium flex items-center gap-1 transition-all cursor-pointer ${settings.showSkeleton ? 'bg-[#0F1E24] border border-cyan-800 text-cyan-300' : 'bg-black border border-white/5 text-slate-500'}`}
                >
                  {settings.showSkeleton ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {settings.showSkeleton ? 'ACTIVE' : 'MUTED'}
                </button>
              </div>
            )}
          </div>

        </div>

        {/* Lower Side: Camera PIP feedback */}
        <div className="p-4 bg-black border-t border-white/5 space-y-4">
          
          {/* If webcam is disabled, show simulated click helper */}
          {!settings.useWebcam ? (
            <div className="bg-[#0C0C0C] p-2.5 rounded-lg border border-white/5 space-y-2 text-center">
              <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1 font-mono uppercase tracking-wider">
                <MonitorPlay className="w-3.5 h-3.5 text-cyan-450 animate-pulse" />
                Mouse Sandbox Simulation
              </div>
              <p className="text-[10px] text-slate-500 leading-tight">Click and hold on canvas to simulate **Fist Charge**. Choose current hover brush:</p>
              
              <div className="grid grid-cols-3 gap-1 pt-1 bg-black p-1 rounded border border-white/5">
                <button
                  id="sim-gesture-palm"
                  onClick={() => setSimulatedSelectedGesture(GestureType.OPEN_PALM)}
                  className={`py-1.5 rounded text-[10px] uppercase font-mono font-bold hover:text-white transition-all cursor-pointer ${simulatedSelectedGesture === GestureType.OPEN_PALM ? 'bg-cyan-950 border border-cyan-800 text-cyan-300' : 'text-slate-500 bg-[#0B0B0B]'}`}
                >
                  ✋ Palm
                </button>
                <button
                  id="sim-gesture-brush"
                  onClick={() => setSimulatedSelectedGesture(GestureType.RAISED_FINGERS)}
                  className={`py-1.5 rounded text-[10px] uppercase font-mono font-bold hover:text-white transition-all cursor-pointer ${simulatedSelectedGesture === GestureType.RAISED_FINGERS ? 'bg-cyan-950 border border-cyan-800 text-cyan-300' : 'text-slate-500 bg-[#0B0B0B]'}`}
                >
                  ☝️ Brush
                </button>
                <button
                  id="sim-gesture-pinch"
                  onClick={() => setSimulatedSelectedGesture(GestureType.PINCH)}
                  className={`py-1.5 rounded text-[10px] uppercase font-mono font-bold hover:text-white transition-all cursor-pointer ${simulatedSelectedGesture === GestureType.PINCH ? 'bg-cyan-950 border border-cyan-800 text-cyan-300' : 'text-slate-500 bg-[#0B0B0B]'}`}
                >
                  🤏 Pinch
                </button>
              </div>
            </div>
          ) : (
            /* If webcam is enabled, draw skeleton overlay on top of webcam feed! */
            <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden border border-white/5 shadow-xl">
              
              {mediaPipeStatus === 'loading' && (
                <div className="absolute inset-0 z-30 bg-black/90 flex flex-col items-center justify-center p-4 text-center space-y-3">
                  <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                  <span className="text-[11px] font-mono text-slate-300">Loading CV scripts...</span>
                  <p className="text-[9px] text-slate-500">Checking system models, this may take a few seconds.</p>
                </div>
              )}

              {mediaPipeStatus === 'error' && (
                <div className="absolute inset-0 z-30 bg-black/95 flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <CameraOff className="w-6 h-6 text-red-500 animate-pulse" />
                  <span className="text-[10px] font-mono text-red-400 font-bold uppercase tracking-wider">Webcam Access Blocked</span>
                  <p className="text-[11px] text-zinc-300 leading-relaxed max-w-[280px]">
                    {errorMessage || 'Webcam access was blocked. Verify permissions in iframe/browser settings.'}
                  </p>
                  <div className="text-[10px] text-zinc-500 bg-white/5 p-2 rounded border border-white/5 max-w-[280px] leading-snug">
                    💡 <span className="font-bold text-zinc-400">AI Studio Tip:</span> If your browser restricts camera access inside the iframe preview, click the <span className="text-white font-medium">“Open in New Tab”</span> button at the top-right of your screen, then try starting the camera.
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button 
                      onClick={() => {
                        setSettings(p => ({ ...p, useWebcam: false }));
                        setTimeout(() => {
                          setSettings(p => ({ ...p, useWebcam: true }));
                        }, 50);
                      }}
                      className="text-[10px] bg-cyan-400 hover:bg-cyan-300 text-black px-3 py-1.5 rounded-full font-bold uppercase transition cursor-pointer"
                    >
                      Retry Connection
                    </button>
                    <button 
                      onClick={() => setSettings(p => ({ ...p, useWebcam: false }))}
                      className="text-[10px] bg-zinc-900 hover:bg-zinc-800 text-zinc-350 px-3 py-1.5 rounded-full border border-white/5 font-medium transition cursor-pointer"
                    >
                      Use Mouse fallback
                    </button>
                  </div>
                </div>
              )}

              {/* Mirror webcam preview feed */}
              <video 
                ref={videoRef} 
                className="w-full h-full object-cover transform -scale-x-100 opacity-60 pointer-events-none" 
                playsInline 
                muted
              />

              {/* Skeletal rendering overlays alignment with mirroring */}
              <canvas 
                ref={skeletonCanvasRef} 
                width="280"
                height="210"
                className="absolute inset-0 w-full h-full pointer-events-none z-10" 
              />

              {mediaPipeStatus === 'loaded' && (
                <div className="absolute bottom-2 left-2 z-20 px-2 py-1 bg-[#0F241F] border border-emerald-800 rounded flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[9px] font-mono text-emerald-300 uppercase tracking-widest font-bold">Cam Live</span>
                </div>
              )}
            </div>
          )}

        </div>
      </aside>

      {/* RIGHT CANVAS VISUALIZATION PORT */}
      <main className="flex-1 relative h-[60%] md:h-full flex flex-col overflow-hidden">
        
        {/* TOP FLOATING CONTEXT HEADER PANEL */}
        <div className="absolute top-4 left-4 right-4 z-10 pointer-events-none flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
          
          {/* Active Status Display Card */}
          <div className="bg-black/85 backdrop-blur-md px-4 py-3 rounded-xl border border-white/10 pointer-events-auto flex items-center gap-4 max-w-sm md:max-w-md shadow-2xl">
            <span className="text-3xl filter drop-shadow">
              {activeGesture.type === GestureType.OPEN_PALM && '✋'}
              {activeGesture.type === GestureType.CLOSED_FIST && '✊'}
              {activeGesture.type === GestureType.RAISED_FINGERS && '☝️'}
              {activeGesture.type === GestureType.PINCH && '🤏'}
              {activeGesture.type === GestureType.NONE && '⏳'}
            </span>
            <div className="space-y-0.5 min-w-[150px]">
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-serif italic font-bold text-slate-100 tracking-tight leading-none">
                  {activeGesture.gestureLabel}
                </h3>
                {activeGesture.confidence > 0 && (
                  <span className="text-[9px] font-mono bg-cyan-950 border border-cyan-800 text-cyan-300 px-1 py-0.2 rounded font-bold leading-none">
                    {Math.round(activeGesture.confidence * 100)}%
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-400 leading-tight">
                {activeGesture.details}
              </p>
            </div>
          </div>

          {/* Performance & Toggle Tools */}
          <div className="flex gap-2 pointer-events-auto self-end md:self-auto">
            {/* FPS Meter */}
            <div className="bg-black/85 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-white/10 flex items-center gap-3 font-mono text-xs shadow-2xl">
              <div className="flex flex-col items-end leading-none space-y-1">
                <span className="text-[9px] text-slate-500 tracking-wider">COMPUTATION</span>
                <span className="text-slate-205 font-bold">{fps} FPS</span>
              </div>
            </div>

            {/* Clear Canvas Action */}
            <button
              id="clear-canvas-btn"
              onClick={() => {
                // To trigger a canvas clear we can click, wait, or temporarily cycle the settings rendering stack size
                const currentCount = settings.particleCount;
                setSettings(p => ({ ...p, particleCount: 0 }));
                setTimeout(() => {
                  setSettings(p => ({ ...p, particleCount: currentCount }));
                }, 50);
              }}
              className="bg-black/85 hover:bg-zinc-900 border border-white/10 p-2.5 rounded-xl text-slate-350 hover:text-white transition-all shadow-2xl flex items-center justify-center cursor-pointer"
              title="Clear Canvas Particles"
            >
              <RotateCcw className="w-4 h-4 text-cyan-400" />
            </button>
          </div>

        </div>

        {/* INNER FULL PORT ART CANVAS */}
        <div 
          ref={artCanvasWrapperRef} 
          className="w-full h-full flex-1 relative bg-[#050505]"
          onMouseMove={(e) => handleMouseInteraction('move', e)}
          onMouseDown={(e) => handleMouseInteraction('down', e)}
          onMouseUp={(e) => handleMouseInteraction('up', e)}
          onMouseLeave={() => handleMouseInteraction('leave')}
        >
          <ArtCanvas 
            activeGesture={activeGesture}
            settings={settings}
            fpsCallback={(val) => setFps(val)}
          />

          {/* Watermark brand detail bottom-right corner */}
          <div className="absolute bottom-4 right-4 pointer-events-none text-[10px] text-slate-600 font-mono flex items-center gap-1">
            <span>AETHERIA LABS</span>
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-800" />
            <span>MODEL GP V4.0</span>
          </div>

          {/* Quick UI prompt warning if hovering when webcam disconnected */}
          {!settings.useWebcam && (
            <div className="absolute bottom-4 left-4 pointer-events-none bg-black/60 backdrop-blur-sm p-2 rounded border border-white/5 text-[10px] text-slate-400 font-mono tracking-wide max-w-[200px] leading-tight">
              ⚠️ Simulated fallback active. Connect webcam inside the left panel for authentic touchless tracking.
            </div>
          )}

        </div>

      </main>
    </div>
  );
}
