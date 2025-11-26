export interface HandLandmarkerResult {
  landmarks: Array<Array<{ x: number; y: number; z: number }>>;
  worldLandmarks: Array<Array<{ x: number; y: number; z: number }>>;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  color: { r: number; g: number; b: number };
}

export type CountdownStage = 'IDLE' | 'COUNTDOWN' | 'CELEBRATION';

export interface ParticleConfig {
  text: string;
  size: number;
  color: string;
}
