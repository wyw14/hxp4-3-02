export interface AnchorPoint {
  id: string;
  x: number;
  y: number;
  frequency: number;
  name?: string;
  baseBrightness?: number;
  size?: number;
}

export interface ConstellationEdge {
  from: string;
  to: string;
  frequencyRatio: [number, number];
}

export interface LevelData {
  id: number;
  name: string;
  creatureName: string;
  creatureDescription: string;
  anchorPoints: AnchorPoint[];
  edges: ConstellationEdge[];
  lightPollution: {
    baseIntensity: number;
    variability: number;
    speed: number;
  };
  rotationSpeed: number;
}

export interface BackgroundStar {
  x: number;
  y: number;
  z: number;
  size: number;
  baseBrightness: number;
  twinkleSpeed: number;
  twinkleOffset: number;
  color: string;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface CurvePoint extends ScreenPoint {
  t?: number;
}

export interface Connection {
  from: string;
  to: string;
  curve: CurvePoint[];
  valid: boolean;
  opacity: number;
  glowIntensity: number;
  errorInfo?: ConnectionErrorInfo;
}

export type ErrorCategory = 'both' | 'edge-only' | 'harmonic-only';

export interface ConnectionErrorInfo {
  category: ErrorCategory;
  isDefinedEdge: boolean;
  isHarmonic: boolean;
  fromName: string;
  toName: string;
  fromFrequency: number;
  toFrequency: number;
  actualRatioText: string;
  expectedRatioText: string | null;
  reason: string;
  detail: string;
}

export interface DrawState {
  isDrawing: boolean;
  startAnchorId: string | null;
  currentPos: ScreenPoint | null;
  points: CurvePoint[];
  lastSampleTime: number;
}

export interface GameState {
  currentLevel: number;
  levelData: LevelData | null;
  connections: Connection[];
  completedEdges: Set<string>;
  drawState: DrawState;
  rotationOffset: number;
  time: number;
  showFrequencies: boolean;
  isComplete: boolean;
  snapTargetId: string | null;
}

export interface VerifyResult {
  success: boolean;
  valid: boolean;
  isHarmonic: boolean;
  isDefinedEdge: boolean;
  frequencies?: Record<string, number>;
  ratio?: [number, number] | null;
  actualRatio?: [number, number] | null;
  expectedRatio?: [number, number] | null;
  names?: Record<string, string>;
  fromId?: string;
  toId?: string;
}
