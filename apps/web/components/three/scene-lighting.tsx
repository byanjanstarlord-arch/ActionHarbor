'use client';
import { Environment, Lightformer } from '@react-three/drei';
export function SceneLighting({ simplified = false }: { simplified?: boolean }) {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[-3, 5, 4]} intensity={4} color="#fff3e6" />
      <directionalLight position={[4, 1, -2]} intensity={3} color="#ec5e27" />
      <Environment resolution={simplified ? 64 : 128} frames={1}>
        <Lightformer
          intensity={5}
          position={[-4, 3, 3]}
          rotation={[0, Math.PI / 4, 0]}
          scale={[3, 6, 1]}
          color="#fff3e6"
        />
        <Lightformer
          intensity={3}
          position={[4, 2, 1]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={[2, 5, 1]}
          color="#ffbc90"
        />
        <Lightformer
          intensity={2}
          position={[0, 5, -3]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[6, 3, 1]}
          color="#f5ebd0"
        />
      </Environment>
    </>
  );
}
