import { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { 
  Sparkles, 
  Wind, 
  Play, 
  Sliders, 
  Hand, 
  Camera, 
  MousePointer, 
  Palette, 
  Info,
  ChevronRight,
  Shield,
  Zap
} from 'lucide-react';
import { GESTURE_INSTRUCTIONS, COLOR_THEMES } from '../constants/themes';

interface HomeViewProps {
  onEnterStudio: () => void;
}

export default function HomeView({ onEnterStudio }: HomeViewProps) {
  const [activeTab, setActiveTab] = useState<'gestures' | 'philosophy' | 'presets'>('gestures');
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [demoColorTheme, setDemoColorTheme] = useState(COLOR_THEMES[0]);
  const previewParticlesRef = useRef<{ x: number, y: number, vx: number, vy: number, alpha: number, size: number, color: string }[]>([]);

  // Small demo simulation for the landing page interactive widget
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvas.parentElement?.clientWidth || 500;
    canvas.height = 300;

    const spawnDemoParticle = (x: number, y: number) => {
      const colors = demoColorTheme.colors;
      const color = colors[Math.floor(Math.random() * colors.length)];
      previewParticlesRef.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 3,
        vy: (Math.random() - 0.5) * 3 - 0.5,
        alpha: 1.0,
        size: 15 + Math.random() * 20,
        color
      });
    };

    // Auto spawn some items to keep the demo dynamic
    let autoTimer = 0;

    const render = () => {
      ctx.fillStyle = 'rgba(10, 15, 30, 0.15)'; // partial clear for trail effect
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      autoTimer++;
      if (autoTimer % 15 === 0) {
        const x = canvas.width / 2 + Math.sin(autoTimer * 0.05) * (canvas.width * 0.3);
        const y = canvas.height / 2 + Math.cos(autoTimer * 0.08) * 30;
        spawnDemoParticle(x, y);
      }

      const particles = previewParticlesRef.current;
      const alive: typeof particles = [];

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.98;
        p.vy *= 0.98;
        p.vy -= 0.01; // upward float
        p.size += 0.3;
        p.alpha -= 0.008;

        if (p.alpha <= 0) continue;

        // Draw fuzzy radial smoke puff
        const grad = ctx.createRadialGradient(p.x, p.y, p.size * 0.1, p.x, p.y, p.size);
        grad.addColorStop(0, p.color + '4d'); // 30% opacity
        grad.addColorStop(0.5, p.color + '1a'); // 10% opacity
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        alive.push(p);
      }

      previewParticlesRef.current = alive.slice(-100);
      ctx.restore();

      requestAnimationFrame(render);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      for (let i = 0; i < 2; i++) {
        spawnDemoParticle(x, y);
      }
    };

    canvas.addEventListener('mousemove', handleMouseMove);
    const animId = requestAnimationFrame(render);

    return () => {
      canvas.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animId);
    };
  }, [demoColorTheme]);

  return (
    <div className="min-h-screen bg-[#050505] text-[#E0E0E0] font-sans selection:bg-cyan-500 selection:text-black flex flex-col justify-between">
      
      {/* 1. Header Navigation */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-black/60 border-b border-white/10 px-8 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-gradient-to-tr from-cyan-500 to-purple-600 p-[1px] flex items-center justify-center animate-pulse">
              <span className="w-full h-full rounded-full bg-black flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              </span>
            </span>
            <span className="font-serif text-2xl italic tracking-tighter text-white">
              Aetheria
            </span>
          </div>
          
          <nav className="hidden md:flex items-center gap-8 text-[11px] uppercase tracking-widest text-zinc-400 font-medium">
            <a href="#how-it-works" className="hover:text-white transition-colors">Framework</a>
            <a href="#interactive-playground" className="hover:text-white transition-colors">Playground</a>
            <a href="#philosophy" className="hover:text-white transition-colors">Philosophy</a>
          </nav>

          <button 
            id="nav-enter-studio-btn"
            onClick={onEnterStudio}
            className="px-5 py-2 bg-white hover:bg-cyan-400 text-black text-xs font-bold uppercase tracking-tighter rounded-full transition-all flex items-center gap-1.5 group cursor-pointer"
          >
            Launch Studio
            <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </header>

      {/* 2. Main Content */}
      <main className="flex-1 max-w-7xl mx-auto px-8 py-12 md:py-24 w-full space-y-32">
        
        {/* Hero Landing Frame */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">
          <div className="lg:col-span-7 space-y-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] uppercase tracking-widest font-bold text-zinc-400">
              <Zap className="w-3.5 h-3.5 text-cyan-400" /> Kinetic Art Installation — v1.5
            </div>
            
            <h1 className="font-serif text-5xl md:text-6xl tracking-tight leading-[1.1] text-white">
              Translate body movement <br />
              into <span className="italic text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-amber-300">fluid digital smoke</span> and organic light fields.
            </h1>
            
            <p className="text-zinc-400 text-base leading-relaxed max-w-xl">
              A sensory-rich touchless art installation powered by real-time computer vision. Shape, pull, and explode shimmering linear gradients simply by holding, pinching, and relaxing your palms in front of your camera.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 pt-2">
              <button 
                id="hero-enter-studio-btn"
                onClick={onEnterStudio}
                className="px-7 py-3.5 rounded-full bg-white text-black hover:bg-cyan-400 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_4px_20px_rgba(255,255,255,0.08)]"
              >
                <Camera className="w-4 h-4" />
                Start Webcam Studio
              </button>
              <a 
                href="#interactive-playground"
                className="px-7 py-3.5 rounded-full bg-transparent border border-white/10 hover:border-white/30 text-white font-bold text-xs uppercase tracking-wider transition-all text-center flex items-center justify-center gap-2"
              >
                Try Online Sandbox
              </a>
            </div>

            <div className="flex items-center gap-6 pt-4 text-xs text-zinc-500">
              <div className="flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-400" /> 100% Private tracking (Local GPU)
              </div>
              <div className="flex items-center gap-1.5">
                <MousePointer className="w-4 h-4 text-cyan-400" /> Fallback mouse controller included
              </div>
            </div>
          </div>

          {/* Large Hero Card - Interactive Playground Widget */}
          <div id="interactive-playground" className="lg:col-span-5 bg-[#0C0C0C] border border-white/5 rounded-2xl p-6 backdrop-blur-md shadow-2xl relative space-y-6">
            <div className="absolute top-4 right-4 z-20 flex gap-1 bg-black/80 p-1.5 rounded-lg border border-white/10">
              {COLOR_THEMES.map(theme => (
                <button
                  key={theme.id}
                  onClick={() => setDemoColorTheme(theme)}
                  className={`w-4 h-4 rounded-full transition-transform ${demoColorTheme.id === theme.id ? 'scale-125 ring-2 ring-cyan-400/80' : 'opacity-60 hover:opacity-100'}`}
                  style={{ background: `linear-gradient(135deg, ${theme.colors[0]}, ${theme.colors[1]})` }}
                  title={theme.name}
                />
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-[10px] uppercase tracking-widest font-bold text-zinc-400">Interactive Sandbox</span>
                <span className="text-xs font-mono text-cyan-400">Drag/Wiggle inside</span>
              </div>
              <p className="text-[11px] text-zinc-500">Brush across the panel to preview the custom fluid smoke generator.</p>
            </div>

            {/* Simulated Live Canvas Container */}
            <div className="w-full h-[260px] bg-black rounded-xl relative overflow-hidden border border-white/5 shadow-inner group">
              <canvas ref={previewCanvasRef} className="w-full h-full block cursor-crosshair" />
              <div className="absolute inset-0 bg-black/40 pointer-events-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-radial from-transparent to-black/80">
                <span className="text-[10px] tracking-widest uppercase bg-zinc-900 border border-white/10 px-3.5 py-2 rounded-full text-zinc-200 font-bold pointer-events-none">
                  Paint fluid trails
                </span>
              </div>
            </div>

            <div className="flex justify-between items-center text-[10px] text-zinc-500 font-mono uppercase tracking-wider">
              <span>Theme: <span className="text-zinc-300 font-bold">{demoColorTheme.name}</span></span>
              <span>Viscous friction filter active</span>
            </div>
          </div>
        </div>

        {/* 3. Interaction Mechanics (How to gesture) */}
        <div id="how-it-works" className="space-y-16">
          <div className="text-center max-w-2xl mx-auto space-y-4">
            <h2 className="font-serif text-3xl md:text-4xl text-white">
              The Digital Art Control Rig
            </h2>
            <p className="text-zinc-400 text-sm leading-relaxed">
              Our gesture classifier measures the distances between knuckles, wrist nodes, and finger extensions. Try executing these four beautiful kinetic maneuvers:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {GESTURE_INSTRUCTIONS.map((gesture, i) => (
              <div key={gesture.type} className="bg-[#0A0A0A] border border-white/5 hover:border-white/10 p-6 rounded-2xl transition-all space-y-4 hover:-translate-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-4xl">{gesture.icon}</span>
                  <span className="text-xs font-mono text-zinc-650 font-bold">0{i+1}</span>
                </div>
                <div className="space-y-2">
                  <h3 className="font-serif text-lg text-white font-medium">{gesture.name}</h3>
                  <div className="text-[9px] font-mono text-cyan-400 font-bold uppercase tracking-widest bg-cyan-950/40 border border-cyan-850/50 px-2 py-0.5 rounded inline-block">
                    {gesture.action}
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed pt-2">
                    {gesture.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Philosophy Section */}
        <div id="philosophy" className="p-8 md:p-12 rounded-2xl bg-[#090909] border border-white/5 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div className="space-y-6">
            <h2 className="font-serif text-3xl text-white leading-tight">
              Bridging environmental mechanics with color physics.
            </h2>
            <p className="text-zinc-400 text-sm leading-relaxed">
              In real space, atmospheric fog conforms to thermal convection current equations and continuous wind drag. Our code accurately models these physics rules. Each recognized gesture updates the environmental vector drift arrays, particle charge indices, and canvas coordinates.
            </p>
            
            <div className="space-y-5 pt-3">
              <div className="flex gap-4">
                <span className="w-10 h-10 rounded-xl bg-black flex items-center justify-center shrink-0 border border-white/10">
                  <Wind className="w-4 h-4 text-cyan-400" />
                </span>
                <div>
                  <h4 className="font-serif text-[#E0E0E0] text-sm italic">Atmospheric Decelerator drag</h4>
                  <p className="text-xs text-zinc-500">Smoothly interpolates particle speeds down over time, matching the natural texture/viscosity of atmospheric fog clouds.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <span className="w-10 h-10 rounded-xl bg-black flex items-center justify-center shrink-0 border border-white/10">
                  <Sliders className="w-4 h-4 text-purple-400" />
                </span>
                <div>
                  <h4 className="font-serif text-[#E0E0E0] text-sm italic">Adjustable Viscosity Ratio</h4>
                  <p className="text-xs text-zinc-500">Allows you to tune mathematical coordinate filters. Lower values create a dreamlike floatiness, while higher values provide rapid responsive tracks.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-black p-6 rounded-2xl border border-white/5 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10 text-[10px] uppercase tracking-widest font-bold text-zinc-400">
              <Palette className="w-4 h-4 text-cyan-400" /> Color Shift Profiles
            </div>
            
            {/* Displaying Color Presets beautifully */}
            <div className="space-y-3">
              {COLOR_THEMES.slice(0, 3).map(theme => (
                <div key={theme.id} className="flex justify-between items-center bg-[#0C0C0C] p-3 rounded-xl border border-white/5">
                  <span className="text-xs font-serif text-zinc-300 italic">{theme.name}</span>
                  <div className="flex gap-1 bg-black/40 p-1 rounded-md border border-white/5">
                    {theme.colors.map(col => (
                      <span key={col} className="w-5 h-5 rounded-sm" style={{ backgroundColor: col }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center pt-2">
              <button 
                id="philosophy-enter-studio"
                onClick={onEnterStudio}
                className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors font-mono font-medium flex items-center gap-1 mx-auto cursor-pointer"
              >
                Open client art space to view all preset options <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

      </main>

      {/* 5. Footer */}
      <footer className="border-t border-white/5 px-8 py-8 mt-24 text-center text-zinc-650 text-[11px] font-mono uppercase tracking-wider bg-black/20">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <p>© 2026 Aetheria Labs. Created for Touchless Digital Art Installations.</p>
          <p className="text-zinc-500">Machine learning processing is 100% localized on client GPU compute. No video feeds transit via server pipelines.</p>
        </div>
      </footer>
    </div>
  );
}
