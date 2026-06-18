import { ColorTheme } from '../types';

export const COLOR_THEMES: ColorTheme[] = [
  {
    id: 'cosmic-dusk',
    name: 'Cosmic Dusk',
    colors: ['#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e'],
    category: 'cosmic'
  },
  {
    id: 'solar-flare',
    name: 'Solar Flare',
    colors: ['#ff0055', '#ff5500', '#ffaa00', '#ffee00'],
    category: 'vibrant'
  },
  {
    id: 'neon-aurora',
    name: 'Neon Aurora',
    colors: ['#10b981', '#06b6d4', '#6366f1', '#a855f7'],
    category: 'ambient'
  },
  {
    id: 'deep-ocean',
    name: 'Deep Ocean',
    colors: ['#0f172a', '#1e3a8a', '#0d9488', '#34d399'],
    category: 'ambient'
  },
  {
    id: 'volcanic-ash',
    name: 'Volcanic Ash',
    colors: ['#18181b', '#dc2626', '#f97316', '#fbbf24'],
    category: 'vibrant'
  }
];

export const GESTURE_INSTRUCTIONS = [
  {
    type: 'OPEN_PALM',
    name: 'Open Palm',
    action: 'Zen Cosmic Cloud',
    description: 'Spread your hand flat. Releases large, gentle clouds of beautiful expanding smoke waves that float slowly across the canvas.',
    icon: '✋'
  },
  {
    type: 'CLOSED_FIST',
    name: 'Closed Fist',
    action: 'Supernova Charge & Release',
    description: 'Fold your fingers together. Charges all active smoke into a highly concentrated glowing ball. Open your hand wide to release a giant puff blast!',
    icon: '✊'
  },
  {
    type: 'RAISED_FINGERS',
    name: 'Pointer Finger(s)',
    action: 'Fluid Ribbon Ribbon Ink',
    description: 'Raise your index (or index + middle). Acts as fine paintbrush tip emitting trailing streams of high-velocity neon ink lines.',
    icon: '☝️'
  },
  {
    type: 'PINCH',
    name: 'Finger Pinch',
    action: 'Singularity Gravity Vortex',
    description: 'Pinch thumb and index together. Attracts all loose particles to your fingertips, shaping them into incredibly tight, high-intensity neon orbits.',
    icon: '🤏'
  }
];
