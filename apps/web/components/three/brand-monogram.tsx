'use client';
import { useMemo } from 'react';
import { Shape, Path } from 'three';
export function BrandMonogram3D({ simplified = false }: { simplified?: boolean }) {
  const shape = useMemo(() => {
    const a = new Shape();
    a.moveTo(-1.35, -1.4);
    a.lineTo(-0.36, 1.4);
    a.quadraticCurveTo(0, 1.46, 0.36, 1.4);
    a.lineTo(1.35, -1.4);
    a.lineTo(0.62, -1.4);
    a.lineTo(0.35, -0.65);
    a.lineTo(-0.35, -0.65);
    a.lineTo(-0.62, -1.4);
    a.closePath();
    const aperture = new Path();
    aperture.moveTo(-0.24, -0.08);
    aperture.lineTo(0.24, -0.08);
    aperture.lineTo(0, 0.65);
    aperture.closePath();
    a.holes.push(aperture);
    return a;
  }, []);
  const settings = useMemo(
    () => ({
      depth: 0.5,
      bevelEnabled: true,
      bevelSegments: simplified ? 3 : 5,
      steps: 1,
      bevelSize: 0.095,
      bevelThickness: 0.095,
      curveSegments: 8,
    }),
    [simplified],
  );
  return (
    <group position={[0, 0, -0.25]}>
      <mesh castShadow receiveShadow>
        <extrudeGeometry args={[shape, settings]} />
        <meshPhysicalMaterial
          color="#ed8655"
          metalness={0.25}
          roughness={0.23}
          clearcoat={0.8}
          clearcoatRoughness={0.18}
          transmission={simplified ? 0 : 0.16}
          thickness={0.7}
          ior={1.45}
          envMapIntensity={1.7}
        />
      </mesh>
      <mesh position={[0, 0, -0.12]} scale={[1.02, 1.02, 0.45]}>
        <extrudeGeometry args={[shape, settings]} />
        <meshStandardMaterial
          color="#bc9381"
          metalness={0.88}
          roughness={0.3}
          envMapIntensity={1.3}
        />
      </mesh>
    </group>
  );
}
