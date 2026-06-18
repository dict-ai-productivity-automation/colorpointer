export enum GestureType {
  NONE = 'NONE',
  OPEN_PALM = 'OPEN_PALM',
  CLOSED_FIST = 'CLOSED_FIST',
  PINCH = 'PINCH',
  RAISED_FINGERS = 'RAISED_FINGERS'
}

export interface Coordinates {
  x: number;
  y: number;
}

export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export interface ColorTheme {
  id: string;
  name: string;
  colors: string[]; // Gradient colors, e.g., ["#ff0055", "#00ffcc"]
  category: 'vibrant' | 'ambient' | 'cosmic';
}

export interface StudioSettings {
  sensitivity: number; // 0.1 to 1.0 (smoothing coefficient: higher means less smoothing, faster response; lower means more smoothing)
  particleCount: number; // Max particles allowed
  brushSize: number; // Emission size multiplier
  themeId: string;
  showSkeleton: boolean;
  gravity: number; // upward drift speed (-0.5 to 0.5)
  friction: number; // smoke deceleration (0.90 to 0.99)
  useWebcam: boolean;
}

export interface DetectedGesture {
  type: GestureType;
  confidence: number; // 0.0 to 1.0
  gestureLabel: string;
  details: string;
  fingersRaised: {
    thumb: boolean;
    index: boolean;
    middle: boolean;
    ring: boolean;
    pinky: boolean;
  };
  point: Coordinates; // Screen space coordinates of the active hand core (usually pinch point or index finger tip or palm center)
}
