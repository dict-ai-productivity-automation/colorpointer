import { useEffect, useRef, useState } from 'react';
import { DetectedGesture, StudioSettings, GestureType, Coordinates } from '../types';
import { COLOR_THEMES } from '../constants/themes';

interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  maxSize: number;
  alpha: number;
  decay: number;
  color1: string;
  color2: string;
  rotation: number;
  rotationSpeed: number;
  growth: number;
  type: 'smoke' | 'ember' | 'ribbon';
}

interface ArtCanvasProps {
  activeGesture: DetectedGesture;
  settings: StudioSettings;
  fpsCallback?: (fps: number) => void;
}

export default function ArtCanvas({ activeGesture, settings, fpsCallback }: ArtCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<SmokeParticle[]>([]);
  const prevGestureRef = useRef<GestureType>(GestureType.NONE);
  const fistChargeRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);
  
  // To track frame rate
  const lastTimeRef = useRef<number>(performance.now());
  const frameCountRef = useRef<number>(0);

  // Background gradient coordinates for smooth transitions
  const bgGradXRef = useRef<number>(0.5);
  const bgGradYRef = useRef<number>(0.5);

  const activeTheme = COLOR_THEMES.find(t => t.id === settings.themeId) || COLOR_THEMES[0];

  // Resize handler
  useEffect(() => {
    const handleResize = () => {
      if (!canvasRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      canvasRef.current.width = rect.width;
      canvasRef.current.height = rect.height;
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Smoke Canvas Simulation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const spawnSmokeParticle = (
      x: number, 
      y: number, 
      vx: number, 
      vy: number, 
      size: number, 
      type: 'smoke' | 'ember' | 'ribbon' = 'smoke'
    ) => {
      const colors = activeTheme.colors;
      // Select two adjacent colors from theme for custom inner gradient
      const colorIndex = Math.floor(Math.random() * (colors.length - 1));
      const color1 = colors[colorIndex];
      const color2 = colors[colorIndex + 1] || colors[0];

      // Custom adjustments based on settings.brushSize
      const finalSize = size * (0.5 + settings.brushSize / 20);
      const maxSize = finalSize * (4 + Math.random() * 3);
      const growth = type === 'smoke' ? (0.6 + Math.random() * 0.8) : (0.1 + Math.random() * 0.2);
      
      const decayBase = type === 'smoke' ? 0.004 : 0.015;
      const decay = decayBase + (Math.random() * 0.006);

      particlesRef.current.push({
        x,
        y,
        vx,
        vy,
        size: finalSize,
        maxSize,
        alpha: 1.0,
        decay,
        color1,
        color2,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.05,
        growth,
        type
      });
    };

    const triggerExplosion = (x: number, y: number, charge: number) => {
      // Create a smoking ring outburst!
      const particleMultiplier = Math.min(2.5, 0.5 + charge / 40); 
      const loopCount = Math.floor(settings.particleCount * 0.45 * particleMultiplier);
      const colors = activeTheme.colors;

      for (let i = 0; i < loopCount; i++) {
        const angle = (i / loopCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
        const velocityMagnitude = (3 + Math.random() * 6) * (1 + charge / 60);
        const vx = Math.cos(angle) * velocityMagnitude;
        const vy = Math.sin(angle) * velocityMagnitude;

        const size = 15 + Math.random() * 15;
        spawnSmokeParticle(x, y, vx, vy, size, 'smoke');

        // And some glowing sparks/embers
        if (Math.random() > 0.4) {
          const sparkAngle = Math.random() * Math.PI * 2;
          const sparkSpeed = (2 + Math.random() * 8) * (1 + charge / 50);
          particlesRef.current.push({
            x,
            y,
            vx: Math.cos(sparkAngle) * sparkSpeed,
            vy: Math.sin(sparkAngle) * sparkSpeed,
            size: 2 + Math.random() * 4,
            maxSize: 6,
            alpha: 1.0,
            decay: 0.01 + Math.random() * 0.02,
            color1: '#ffffff',
            color2: colors[Math.floor(Math.random() * colors.length)],
            rotation: 0,
            rotationSpeed: 0,
            growth: 0.05,
            type: 'ember'
          });
        }
      }
    };

    const renderLoop = () => {
      // Calculate delta metrics
      const now = performance.now();
      frameCountRef.current++;
      if (now > lastTimeRef.current + 1000) {
        if (fpsCallback) {
          fpsCallback(Math.round((frameCountRef.current * 1000) / (now - lastTimeRef.current)));
        }
        frameCountRef.current = 0;
        lastTimeRef.current = now;
      }

      const w = canvas.width;
      const h = canvas.height;

      // 1. Draw dynamically waving full screen dark gradient backdrop
      bgGradXRef.current += (bgGradXRef.current > 1 || bgGradXRef.current < 0) ? -0.002 : 0.002;
      
      // Interpolate background focus towards the active hand point
      const targetBgX = activeGesture.type !== GestureType.NONE ? activeGesture.point.x : 0.5;
      const targetBgY = activeGesture.type !== GestureType.NONE ? activeGesture.point.y : 0.5;
      bgGradXRef.current = bgGradXRef.current + (targetBgX - bgGradXRef.current) * 0.03;
      bgGradYRef.current = bgGradYRef.current + (targetBgY - bgGradYRef.current) * 0.03;

      const radialGrad = ctx.createRadialGradient(
        w * bgGradXRef.current, h * bgGradYRef.current, 10,
        w * bgGradXRef.current, h * bgGradYRef.current, Math.max(w, h) * 0.8
      );

      // Create rich ambient dark background showing soft aura colors
      const themeColors = activeTheme.colors;
      radialGrad.addColorStop(0, 'rgba(5, 5, 5, 0.95)'); // super dark charcoal
      radialGrad.addColorStop(0.3, 'rgba(3, 3, 3, 0.97)');
      radialGrad.addColorStop(0.7, 'rgba(0, 0, 0, 1.0)'); // absolute black edge

      ctx.fillStyle = radialGrad;
      ctx.fillRect(0, 0, w, h);

      // Render a subtle overlay spotlight behind hand coordinates
      if (activeGesture.type !== GestureType.NONE) {
        const spotGrad = ctx.createRadialGradient(
          w * activeGesture.point.x, h * activeGesture.point.y, 0,
          w * activeGesture.point.x, h * activeGesture.point.y, 250
        );
        spotGrad.addColorStop(0, `${themeColors[0]}1a`); // 10% opacity hex
        spotGrad.addColorStop(0.5, `${themeColors[1]}08`); // 3% opacity hex
        spotGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = spotGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // 2. Map coordinates & Handle current gestures
      const handX = activeGesture.point.x * w;
      const handY = activeGesture.point.y * h;

      const isWebcamRunning = settings.useWebcam;
      const gestureType = activeGesture.type;

      // Handle transitions (e.g. Release Fist -> Supernova explosion)
      if (prevGestureRef.current === GestureType.CLOSED_FIST && gestureType !== GestureType.CLOSED_FIST) {
        // Explode!
        triggerExplosion(handX, handY, fistChargeRef.current);
        fistChargeRef.current = 0;
      }
      prevGestureRef.current = gestureType;

      // Active gesture emissions
      if (gestureType === GestureType.OPEN_PALM) {
        // Open Palm: emits gentle floating volumetric smoke clouds!
        // Gentle stream
        for (let i = 0; i < 4; i++) {
          const angle = Math.random() * Math.PI * 2;
          const r = Math.random() * 40 * (settings.brushSize / 20);
          const px = handX + Math.cos(angle) * r;
          const py = handY + Math.sin(angle) * r;
          
          const vx = (Math.random() - 0.5) * 2;
          const vy = (Math.random() - 0.5) * 2 - 1.2; // slight upward drift

          const sz = 25 + Math.random() * 20;
          spawnSmokeParticle(px, py, vx, vy, sz, 'smoke');
        }
      } 
      else if (gestureType === GestureType.CLOSED_FIST) {
        // Closed Fist: Charges and sucks everything back to core
        fistChargeRef.current = Math.min(100, fistChargeRef.current + 1.2);
        
        // Let some glowing embers escape the dense ball
        if (Math.random() > 0.4) {
          const angle = Math.random() * Math.PI * 2;
          const r = 10 + Math.random() * 30;
          particlesRef.current.push({
            x: handX + Math.cos(angle) * r,
            y: handY + Math.sin(angle) * r,
            vx: -Math.cos(angle) * (1.5 + Math.random() * 2), // pull inward
            vy: -Math.sin(angle) * (1.5 + Math.random() * 2),
            size: 3 + Math.random() * 4,
            maxSize: 6,
            alpha: 1.0,
            decay: 0.02 + Math.random() * 0.03,
            color1: themeColors[0],
            color2: '#ffffff',
            rotation: 0,
            rotationSpeed: 0,
            growth: -0.05,
            type: 'ember'
          });
        }
      } 
      else if (gestureType === GestureType.RAISED_FINGERS) {
        // Precision Ribbon brushes!
        const pointsToEmit: {x: number, y: number}[] = [];
        
        // Single versus twin pointer emitters!
        const isDouble = activeGesture.gestureLabel.includes('Dual');
        
        if (isDouble) {
          pointsToEmit.push({ x: handX - 18, y: handY });
          pointsToEmit.push({ x: handX + 18, y: handY });
        } else {
          pointsToEmit.push({ x: handX, y: handY });
        }

        pointsToEmit.forEach(pt => {
          for (let i = 0; i < 2; i++) {
            const vx = (Math.random() - 0.5) * 1.5;
            const vy = (Math.random() - 0.5) * 1.5 - 0.8;
            spawnSmokeParticle(pt.x, pt.y, vx, vy, 10 + Math.random() * 6, 'ribbon');
          }
        });
      } 
      else if (gestureType === GestureType.PINCH) {
        // Pinching: Continuous cosmic vortex emission pulling particles
        for (let i = 0; i < 2; i++) {
          const angle = Math.random() * Math.PI * 2;
          const r = 120 + Math.random() * 80;
          const px = handX + Math.cos(angle) * r;
          const py = handY + Math.sin(angle) * r;
          
          // Orbital velocity component + inward component
          const speed = 2 + Math.random() * 3;
          const vx = -Math.cos(angle) * speed + Math.sin(angle) * 1.5; 
          const vy = -Math.sin(angle) * speed - Math.cos(angle) * 1.5;

          particlesRef.current.push({
            x: px,
            y: py,
            vx,
            vy,
            size: 5 + Math.random() * 6,
            maxSize: 12,
            alpha: 0.9,
            decay: 0.008 + Math.random() * 0.01,
            color1: themeColors[2] || themeColors[0],
            color2: '#ffffff',
            rotation: 0,
            rotationSpeed: 0,
            growth: 0.1,
            type: 'ember'
          });
        }
      }

      // 3. Process + Update Physics on all active particles
      let particles = particlesRef.current;
      const finalParticles: SmokeParticle[] = [];

      ctx.save();
      // Ensure smooth compositing (lighter overlay yields brilliant glowing effects)
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Apply friction
        p.vx *= settings.friction;
        p.vy *= settings.friction;

        // Apply upward environmental drift (simulating rising smoke / gravity settings)
        p.vy += settings.gravity * -0.15; // negative gravity is upward

        // Dynamic Forces based on Active Gestures
        if (gestureType === GestureType.CLOSED_FIST) {
          // Absolute pull towards core vacuum
          const dx = handX - p.x;
          const dy = handY - p.y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          if (dist > 15) {
            const pullFactor = Math.min(2.0, 450 / dist);
            p.vx += (dx / dist) * pullFactor;
            p.vy += (dy / dist) * pullFactor;
            // Shifty circular swirl
            p.vx += (-dy / dist) * 0.55;
            p.vy += (dx / dist) * 0.55;
          } else {
            // Decelerate if close to knuckle to lock in compact size
            p.vx *= 0.45;
            p.vy *= 0.45;
          }
        } 
        else if (gestureType === GestureType.PINCH) {
          // Pull into pinch vortex
          const dx = handX - p.x;
          const dy = handY - p.y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          if (dist > 10) {
            const dragFactor = Math.min(1.5, 300 / dist);
            p.vx += (dx / dist) * dragFactor;
            p.vy += (dy / dist) * dragFactor;
            // Force quick spiral orbit
            p.vx += (-dy / dist) * 1.8;
            p.vy += (dx / dist) * 1.8;
          }
        }

        // Apply velocities
        p.x += p.vx;
        p.y += p.vy;

        // Smoke growth & decay
        p.size += p.growth;
        if (p.size > p.maxSize) p.size = p.maxSize;
        if (p.size < 0.5) p.size = 0.5;

        p.alpha -= p.decay;
        p.rotation += p.rotationSpeed;

        // Skip dead particles
        if (p.alpha <= 0) continue;

        // Draw particle
        ctx.beginPath();
        
        // Select drawing methodology
        if (p.type === 'smoke' || p.type === 'ribbon') {
          // Creating Volumetric linear/radial smoking fluid puffs!
          // Soft radial glow gives the luxurious fuzzy smoke puffs
          const gradient = ctx.createRadialGradient(
            p.x, p.y, p.size * 0.05,
            p.x, p.y, p.size
          );
          
          const opac1 = p.alpha * 0.35;
          const opac2 = p.alpha * 0.12;
          const opac3 = 0;

          gradient.addColorStop(0, `rgba(${hexToRgb(p.color1)}, ${opac1})`);
          gradient.addColorStop(0.4, `rgba(${hexToRgb(p.color2)}, ${opac2})`);
          gradient.addColorStop(1, `rgba(${hexToRgb(p.color2)}, ${opac3})`);

          ctx.fillStyle = gradient;
          ctx.arc(p.x, p.y, p.size * 1.2, 0, Math.PI * 2);
          ctx.fill();
        } 
        else if (p.type === 'ember') {
          // Tiny glowing laser sparks
          const gradient = ctx.createRadialGradient(
            p.x, p.y, 0,
            p.x, p.y, p.size * 2
          );
          gradient.addColorStop(0, '#ffffff');
          gradient.addColorStop(0.3, `rgba(${hexToRgb(p.color2)}, ${p.alpha * 0.8})`);
          gradient.addColorStop(1, 'rgba(0,0,0,0)');

          ctx.fillStyle = gradient;
          ctx.arc(p.x, p.y, p.size * 2, 0, Math.PI * 2);
          ctx.fill();
        }

        finalParticles.push(p);
      }

      // Trim array if exceeds limits to protect system threads
      const maxAl = settings.particleCount;
      particlesRef.current = finalParticles.slice(-maxAl);
      ctx.restore();

      // 4. Draw fist energy ball overlay if charging fist
      if (gestureType === GestureType.CLOSED_FIST && fistChargeRef.current > 1) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        
        const coreRadius = (10 + fistChargeRef.current * 0.4) * (0.5 + settings.brushSize / 20);
        const pulse = Math.sin(performance.now() * 0.04) * 4;
        
        // Draw fuzzy Outer Core Aura with dynamic gradient
        const suctionGrad = ctx.createRadialGradient(
          handX, handY, 2,
          handX, handY, coreRadius * 2.8 + pulse
        );
        suctionGrad.addColorStop(0, '#ffffff');
        suctionGrad.addColorStop(0.3, `${themeColors[0]}ea`);
        suctionGrad.addColorStop(0.6, `${themeColors[1]}aa`);
        suctionGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.beginPath();
        ctx.fillStyle = suctionGrad;
        ctx.arc(handX, handY, coreRadius * 3 + pulse, 0, Math.PI * 2);
        ctx.fill();

        // Inner glowing electric ring
        ctx.beginPath();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.arc(handX, handY, coreRadius + pulse * 0.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }

      // Draw hand coordinate tracking indicator
      if (gestureType !== GestureType.NONE) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(handX, handY, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.shadowBlur = 10;
        ctx.shadowColor = themeColors[0];
        ctx.fill();
        ctx.restore();
      }

      animationFrameRef.current = requestAnimationFrame(renderLoop);
    };

    // Helper functions
    function hexToRgb(hex: string): string {
      // Strips # if clean
      const rHex = hex.replace('#', '');
      const r = parseInt(rHex.substring(0, 2), 16);
      const g = parseInt(rHex.substring(2, 4), 16);
      const b = parseInt(rHex.substring(4, 6), 16);
      return `${isNaN(r) ? 255 : r}, ${isNaN(g) ? 255 : g}, ${isNaN(b) ? 255 : b}`;
    }

    renderLoop();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [activeGesture, settings, activeTheme]);

  return (
    <div id="art-canvas-container" ref={containerRef} className="relative w-full h-full bg-slate-950 overflow-hidden select-none">
      <canvas 
        id="art-canvas"
        ref={canvasRef} 
        className="block w-full h-full cursor-none z-10"
      />
    </div>
  );
}
