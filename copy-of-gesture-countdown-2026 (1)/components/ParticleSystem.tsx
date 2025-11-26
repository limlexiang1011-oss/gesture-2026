
import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CANVAS_HEIGHT, CANVAS_WIDTH, PARTICLE_COUNT, PARTICLE_SIZE, THEME_COLORS } from '../constants';

interface ParticleSystemProps {
  displayText: string;
  handPosition: { x: number; y: number } | null; // Normalized 0-1
}

const ParticleSystem: React.FC<ParticleSystemProps> = ({ displayText, handPosition }) => {
  const pointsRef = useRef<THREE.Points>(null);
  
  // Offscreen canvas for text analysis
  const { particleTargets, colors } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    const ctx = canvas.getContext('2d');

    if (!ctx) return { particleTargets: [], colors: [] };

    // Clear and draw text
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // Dynamic font size based on text length to prevent cutting off "Happy New Year"
    // Adjusted for higher resolution (256 width)
    let fontSize = 72;
    if (displayText.length > 10) {
      fontSize = 32; // "Happy New Year"
    } else if (displayText.length > 5) {
      fontSize = 44;
    }
    
    ctx.font = `bold ${fontSize}px "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Gradient fill for text
    const gradient = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, 0);
    gradient.addColorStop(0, THEME_COLORS.primary);
    gradient.addColorStop(0.5, THEME_COLORS.secondary);
    gradient.addColorStop(1, THEME_COLORS.gold);
    ctx.fillStyle = gradient;
    
    ctx.fillText(displayText, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);

    const imageData = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const data = imageData.data;
    
    const targets: THREE.Vector3[] = [];
    const colorData: number[] = [];
    
    // Scan pixels
    const tempParticles = [];
    // Skip less pixels for higher density (step 1 instead of implicit step)
    for (let y = 0; y < CANVAS_HEIGHT; y += 1) { 
      for (let x = 0; x < CANVAS_WIDTH; x += 1) {
        const i = (y * CANVAS_WIDTH + x) * 4;
        const alpha = data[i + 3];
        
        // Higher threshold for sharper edges
        if (alpha > 200) {
          // Map 2D canvas coordinates to 3D world space
          // Canvas: 0,0 is top left. World: 0,0 is center.
          // Scale factor adjusted for 256px width to keep world size reasonable
          const scale = 0.07; 
          const px = (x - CANVAS_WIDTH / 2) * scale;
          const py = -(y - CANVAS_HEIGHT / 2) * scale;
          const pz = 0;
          
          tempParticles.push({
            pos: new THREE.Vector3(px, py, pz),
            col: [data[i]/255, data[i+1]/255, data[i+2]/255]
          });
        }
      }
    }
    
    // We need exactly PARTICLE_COUNT points.
    // If text has fewer points, random scatter extra ones.
    // If text has more, sample them.
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        let target: THREE.Vector3;
        let col: number[];

        if (i < tempParticles.length) {
            // Use text particle
            // Random sampling to avoid sequential lines if we have fewer slots than pixels
            const idx = Math.floor((i / PARTICLE_COUNT) * tempParticles.length);
            target = tempParticles[idx].pos;
            col = tempParticles[idx].col;
        } else {
            // Extra particles float in background
            target = new THREE.Vector3(
                (Math.random() - 0.5) * 20,
                (Math.random() - 0.5) * 10,
                (Math.random() - 0.5) * 5
            );
            col = [0.1, 0.1, 0.2]; // Dim background particles
        }
        targets.push(target);
        colorData.push(...col);
    }

    return { particleTargets: targets, colors: new Float32Array(colorData) };
  }, [displayText]);

  // Initial setup of geometry
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    
    // Start randomly
    for (let i = 0; i < PARTICLE_COUNT * 3; i++) {
      positions[i] = (Math.random() - 0.5) * 30;
    }
    
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [colors]);

  useFrame(() => {
    if (!pointsRef.current) return;

    const positions = pointsRef.current.geometry.attributes.position.array as Float32Array;
    const count = PARTICLE_COUNT;

    // Determine attraction center
    // Map normalized hand (0..1) to World coords.
    let centerX = 0;
    let centerY = 0;

    if (handPosition) {
        // Hand coordinates: x (0 to 1, left to right), y (0 to 1, top to bottom)
        // ThreeJS Screen: x (-9 to 9), y (5 to -5) approx
        centerX = (handPosition.x - 0.5) * 15;
        centerY = -(handPosition.y - 0.5) * 10;
    }

    const damp = 0.1; // Smoothness

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const iy = i * 3 + 1;
      const iz = i * 3 + 2;

      // Current position
      const cx = positions[ix];
      const cy = positions[iy];
      const cz = positions[iz];

      // Base target (text formation)
      const tx = particleTargets[i].x;
      const ty = particleTargets[i].y;
      const destZ = particleTargets[i].z;

      // Final target includes the hand offset
      const destX = tx + centerX;
      const destY = ty + centerY;

      // Seek behavior
      positions[ix] += (destX - cx) * damp;
      positions[iy] += (destY - cy) * damp;
      positions[iz] += (destZ - cz) * damp;

      // Add some noise for "life", but reduced for clarity
      positions[ix] += (Math.random() - 0.5) * 0.01;
      positions[iy] += (Math.random() - 0.5) * 0.01;
      positions[iz] += (Math.random() - 0.5) * 0.01;
    }

    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        size={PARTICLE_SIZE}
        vertexColors
        transparent
        opacity={0.9}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
};

export default ParticleSystem;
