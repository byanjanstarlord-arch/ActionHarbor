'use client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox, Line } from '@react-three/drei';
import { Suspense, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Group, MathUtils } from 'three';
import { BrandMonogram3D } from './brand-monogram';
import { SceneLighting } from './scene-lighting';
import { SceneFallback } from './scene-fallback';
import type { SceneMotion, SceneVariant } from '@/lib/three/scene-types';
interface Props {
  motion: MutableRefObject<SceneMotion>;
  variant: SceneVariant;
  onFailure: () => void;
  onReady: () => void;
}
function FloatingWorkflowNodes({ stage }: { stage: number }) {
  const positions: [number, number, number][] = [
    [-2.05, 0.85, 0],
    [2.05, 0.85, 0],
    [2.05, -1.05, 0],
    [-2.05, -1.05, 0],
  ];
  return (
    <group>
      {positions.map((position, i) => (
        <group key={i} position={position}>
          <RoundedBox args={[0.48, 0.22, 0.4]} radius={0.07} smoothness={3}>
            <meshStandardMaterial
              color={i === stage ? '#EC5E27' : '#b58e9b'}
              metalness={0.4}
              roughness={0.3}
            />
          </RoundedBox>
        </group>
      ))}
      <Line
        points={[positions[0]!, positions[1]!, positions[2]!, positions[3]!]}
        color="#9a7185"
        lineWidth={1}
      />
    </group>
  );
}
function ScrollCameraController({ motion }: { motion: MutableRefObject<SceneMotion> }) {
  const camera = useThree((s) => s.camera);
  useFrame((_state, delta) => {
    camera.position.setZ(
      MathUtils.damp(
        camera.position.z,
        7.4 - motion.current.progress * 0.6,
        5,
        Math.min(delta, 0.05),
      ),
    );
  });
  return null;
}
function Sculpture({
  motion,
  variant,
  simplified,
}: {
  motion: MutableRefObject<SceneMotion>;
  variant: SceneVariant;
  simplified: boolean;
}) {
  const group = useRef<Group>(null);
  const { invalidate } = useThree();
  useEffect(() => {
    return motion.current.bindRenderer(invalidate);
  }, [motion, invalidate]);
  useFrame((_state, delta) => {
    const node = group.current;
    if (!node) return;
    const m = motion.current;
    const t = Math.min(delta, 0.05);
    const x = -0.14 + m.pointerY * 0.12 + m.progress * 0.15;
    const y = -0.35 + m.pointerX * 0.18 + m.progress * 0.8;
    const z = -0.08 - m.pointerX * 0.035 + m.progress * 0.06;
    node.rotation.x = MathUtils.damp(node.rotation.x, x, 5, t);
    node.rotation.y = MathUtils.damp(node.rotation.y, y, 5, t);
    node.rotation.z = MathUtils.damp(node.rotation.z, z, 5, t);
    if (
      Math.abs(node.rotation.x - x) +
        Math.abs(node.rotation.y - y) +
        Math.abs(node.rotation.z - z) >
      0.0005
    )
      invalidate();
  });
  return (
    <>
      <group
        ref={group}
        rotation={[-0.14, -0.35, -0.08]}
        scale={variant === 'workflow' ? 0.78 : simplified ? 0.88 : 1}
      >
        <BrandMonogram3D simplified={simplified} />
        {variant === 'workflow' && <FloatingWorkflowNodes stage={motion.current.stage} />}
      </group>
      <ScrollCameraController motion={motion} />
    </>
  );
}
function ContextMonitor({ onFailure, onReady }: { onFailure: () => void; onReady: () => void }) {
  const { gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      onFailure();
    };
    canvas.addEventListener('webglcontextlost', lost);
    onReady();
    return () => canvas.removeEventListener('webglcontextlost', lost);
  }, [gl, onFailure, onReady]);
  return null;
}
export default function HeroScene({ motion, variant, onFailure, onReady }: Props) {
  const [simplified] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  return (
    <Canvas
      frameloop="demand"
      dpr={simplified ? 1 : [1, 1.5]}
      camera={{ position: [0, 0, 7.4], fov: 32 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      fallback={<SceneFallback />}
      onPointerMissed={() => {
        motion.current.setPointer(0, 0);
      }}
    >
      <Suspense fallback={null}>
        <SceneLighting simplified={simplified} />
        <Sculpture motion={motion} variant={variant} simplified={simplified} />
        <ContextMonitor onFailure={onFailure} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
