import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { THEME_COLORS } from '../constants';

const PARTICLE_COUNT = 2000;
const EXPLOSION_CHANCE = 0.05; // Chance per frame to launch a new firework

export default function Fireworks() {
  const points = useRef<THREE.Points>(null);
  
  // CPU state for simulation
  const particles = useMemo(() => {
    return new Array(PARTICLE_COUNT).fill(0).map(() => ({
      visible: false,
      life: 0,
      maxLife: 0,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      baseColor: new THREE.Color()
    }));
  }, []);

  // Buffer attributes
  const { positions, colors } = useMemo(() => {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    return { positions, colors };
  }, []);

  useFrame(() => {
    if (!points.current) return;

    const geo = points.current.geometry;
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const colAttr = geo.attributes.color as THREE.BufferAttribute;

    // 1. Logic to launch new fireworks
    if (Math.random() < EXPLOSION_CHANCE) {
      // Find inactive particles to recycle
      const inactiveIndices = particles
        .map((p, i) => (p.visible ? -1 : i))
        .filter(i => i !== -1);
      
      // We need a chunk of particles for an explosion
      if (inactiveIndices.length > 50) {
        const count = Math.min(inactiveIndices.length, 60 + Math.random() * 40);
        
        // Random origin for the explosion
        const originX = (Math.random() - 0.5) * 25;
        const originY = (Math.random() - 0.5) * 12 + 4; // Higher up
        const originZ = (Math.random() - 0.5) * 10;
        
        // Pick a random theme color
        const colorKeys = Object.keys(THEME_COLORS) as Array<keyof typeof THEME_COLORS>;
        const colorKey = colorKeys[Math.floor(Math.random() * colorKeys.length)];
        const baseColor = new THREE.Color(THEME_COLORS[colorKey]);

        for (let i = 0; i < count; i++) {
          const idx = inactiveIndices[i];
          const p = particles[idx];
          
          p.visible = true;
          p.life = 0;
          p.maxLife = 50 + Math.random() * 40;
          p.x = originX;
          p.y = originY;
          p.z = originZ;
          p.baseColor.copy(baseColor);
          
          // Spherical velocity burst
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.random() * Math.PI;
          const speed = 0.1 + Math.random() * 0.3;
          
          p.vx = speed * Math.sin(phi) * Math.cos(theta);
          p.vy = speed * Math.sin(phi) * Math.sin(theta);
          p.vz = speed * Math.cos(phi);
        }
      }
    }

    // 2. Physics Update Loop
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i];
      
      if (p.visible) {
        p.life++;
        
        // Physics
        p.vy -= 0.005; // Gravity
        p.vx *= 0.96; // Air resistance
        p.vy *= 0.96;
        p.vz *= 0.96;
        
        p.x += p.vx;
        p.y += p.vy;
        p.z += p.vz;
        
        if (p.life >= p.maxLife) {
          p.visible = false;
        }

        // Update Position
        posAttr.setXYZ(i, p.x, p.y, p.z);
        
        // Update Color (Fade out to black/invisible)
        const alpha = Math.pow(1 - (p.life / p.maxLife), 2); // Non-linear fade
        colAttr.setXYZ(
          i, 
          p.baseColor.r * alpha, 
          p.baseColor.g * alpha, 
          p.baseColor.b * alpha
        );
      } else {
        // Reset inactive particles (optional, but good for cleanup)
        colAttr.setXYZ(i, 0, 0, 0);
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute 
          attach="attributes-position" 
          count={PARTICLE_COUNT} 
          array={positions} 
          itemSize={3} 
        />
        <bufferAttribute 
          attach="attributes-color" 
          count={PARTICLE_COUNT} 
          array={colors} 
          itemSize={3} 
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.2}
        vertexColors
        transparent
        opacity={1}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}