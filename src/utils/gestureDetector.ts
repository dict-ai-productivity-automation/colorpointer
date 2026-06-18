import { Landmark, GestureType, DetectedGesture, Coordinates } from '../types';

// Calculate Euclidean distance in 3D
export function calcDistance(a: Landmark | Coordinates, b: Landmark | Coordinates): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = ('z' in a && 'z' in b) ? (a.z - b.z) : 0;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// Low-pass filter for smooth coordinate tracking
export class SmoothFilter {
  private current: Coordinates | null = null;

  reset() {
    this.current = null;
  }

  // coefficient: 0.01 (extremely smooth/laggy) to 1.0 (raw tracking)
  update(target: Coordinates, coefficient: number): Coordinates {
    // Clamp coefficient between 0.01 and 1.0
    const alpha = Math.max(0.01, Math.min(1.0, coefficient));
    
    if (!this.current) {
      this.current = { ...target };
      return this.current;
    }

    this.current.x = this.current.x + (target.x - this.current.x) * alpha;
    this.current.y = this.current.y + (target.y - this.current.y) * alpha;
    
    return { ...this.current };
  }

  getCurrent(): Coordinates | null {
    return this.current;
  }
}

/**
 * Detect hand gestures based on the 21 hand landmarks provided by MediaPipe
 */
export function analyzeHandGestures(landmarks: Landmark[]): DetectedGesture {
  if (!landmarks || landmarks.length < 21) {
    return {
      type: GestureType.NONE,
      confidence: 0,
      gestureLabel: 'No Hand Detected',
      details: 'Bring your hand into the frame',
      fingersRaised: { thumb: false, index: false, middle: false, ring: false, pinky: false },
      point: { x: 0.5, y: 0.5 }
    };
  }

  // Ref joints for distance calculations
  const wrist = landmarks[0];
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const middleTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];

  const indexPip = landmarks[6];
  const middlePip = landmarks[10];
  const ringPip = landmarks[14];
  const pinkyPip = landmarks[18];

  // Palm size (Wrist to Middle Finger Knuckle/MCP - joint 9) used as normalizer
  const palmSize = calcDistance(wrist, landmarks[9]);
  const safePalmSize = palmSize > 0.001 ? palmSize : 0.1;

  // Detect individual finger extension using wrist distance comparison
  // A finger is extended if the tip is further from the wrist than the PIP joint
  const indexExtended = calcDistance(indexTip, wrist) > calcDistance(indexPip, wrist) * 1.05;
  const middleExtended = calcDistance(middleTip, wrist) > calcDistance(middlePip, wrist) * 1.05;
  const ringExtended = calcDistance(ringTip, wrist) > calcDistance(ringPip, wrist) * 1.05;
  const pinkyExtended = calcDistance(pinkyTip, wrist) > calcDistance(pinkyPip, wrist) * 1.05;

  // Thumb is extended if its distance to the pinky knuckle (joint 17) or index knuckle (joint 5) is wide
  const thumbBase = landmarks[2];
  const thumbExtended = calcDistance(thumbTip, landmarks[5]) > calcDistance(thumbBase, landmarks[5]) * 1.15;

  // Core touchpoint (mirrored coordinates so movement matches screen)
  // MediaPipe X is mirrored where left is 1 and right is 0 from client camera perspective of mirrored feeds.
  // We mirror X coordinates: mirrored_x = 1 - current_x
  const rawX = (indexTip.x + thumbTip.x + middleTip.x) / 3;
  const rawY = (indexTip.y + thumbTip.y + middleTip.y) / 3;
  const point = { x: 1 - rawX, y: rawY };

  // Calculate Pinch Metric using thumb tip to index tip normalized by palm size
  const pinchDist = calcDistance(thumbTip, indexTip);
  const pinchRatio = pinchDist / safePalmSize;
  const isPinching = pinchRatio < 0.28;

  // Check counts
  const fingersExtendedCount = 
    (indexExtended ? 1 : 0) + 
    (middleExtended ? 1 : 0) + 
    (ringExtended ? 1 : 0) + 
    (pinkyExtended ? 1 : 0);

  // Classify Gestures
  let type = GestureType.NONE;
  let confidence = 0.9;
  let gestureLabel = 'Relaxed Hand';
  let details = 'Move your fingers to trigger shapes';

  if (isPinching) {
    type = GestureType.PINCH;
    gestureLabel = 'Pinch Vortex';
    details = 'Holding paint. Creates a pulling gravity force!';
    confidence = Math.max(0.7, 1.0 - (pinchRatio / 0.3));
  } else if (fingersExtendedCount === 0 && !thumbExtended) {
    type = GestureType.CLOSED_FIST;
    gestureLabel = 'Closed Fist';
    details = 'Charging vacuum energy density. Release for a smoke blast!';
    confidence = 0.95;
  } else if (fingersExtendedCount === 4 && thumbExtended) {
    type = GestureType.OPEN_PALM;
    gestureLabel = 'Open Palm';
    details = 'Emitting high-dispersion aesthetic smoke wave!';
    confidence = 0.92;
  } else if (indexExtended && !ringExtended && !pinkyExtended) {
    type = GestureType.RAISED_FINGERS;
    const isDouble = middleExtended;
    gestureLabel = isDouble ? 'Dual Ribbon Brush' : 'Precision Ink Brush';
    details = isDouble ? 'Drawing twin fluid ribbon lines' : 'Drawing high-velocity precision smoke lines';
    confidence = 0.88;
  }

  return {
    type,
    confidence,
    gestureLabel,
    details,
    fingersRaised: {
      thumb: thumbExtended,
      index: indexExtended,
      middle: middleExtended,
      ring: ringExtended,
      pinky: pinkyExtended
    },
    point
  };
}
