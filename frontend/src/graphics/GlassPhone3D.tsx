import React, { useEffect, useMemo, useState } from 'react';
import { Environment, Lightformer, RoundedBox } from '@react-three/drei';
import { ThreeCanvas } from '@remotion/three';
import { AbsoluteFill, useCurrentFrame, useDelayRender, useVideoConfig } from 'remotion';
import { CanvasTexture, DoubleSide, Euler, Path, PerspectiveCamera, Shape, Vector3 } from 'three';
import { glassPhoneMotion, type GlassPhoneEntrance } from './glassPhoneMotion';
import { createGlassPhoneScreen } from './glassPhoneScreen';

export interface GlassPhone3DProps {
  title?: string;
  metric?: string;
  subtitle?: string;
  glassTint?: string;
  accentColor?: string;
  backgroundColor?: string;
  screenImageUrl?: string;
  startRotationY?: number;
  endRotationY?: number;
  tiltX?: number;
  scale?: number;
  floatIntensity?: number;
  entranceStyle?: GlassPhoneEntrance;
}

type ScreenResource = { texture: CanvasTexture; release: () => void };

function usePhoneScreen(title: string, metric: string, subtitle: string, accentColor: string, imageUrl: string) {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [resource, setResource] = useState<ScreenResource | null>(null);

  useEffect(() => {
    const handle = delayRender('Preparing the glass phone screen', { timeoutInMilliseconds: 15000 });
    let active = true;
    let released = false;
    let texture: CanvasTexture | undefined;
    let image: HTMLImageElement | undefined;
    let timeout: number | undefined;
    const release = () => {
      if (!released) {
        released = true;
        continueRender(handle);
      }
    };
    const finish = (loadedImage?: HTMLImageElement) => {
      if (!active || texture) return;
      if (timeout !== undefined) window.clearTimeout(timeout);
      try {
        texture = createGlassPhoneScreen({ title, metric, subtitle, accentColor }, loadedImage);
        setResource({ texture, release });
      } catch (error) {
        cancelRender(error instanceof Error ? error : new Error(String(error)));
        release();
      }
    };

    if (imageUrl) {
      image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => finish(image);
      image.onerror = () => {
        console.warn('Phone screen image could not be loaded; using the generated screen.');
        finish();
      };
      timeout = window.setTimeout(() => {
        console.warn('Phone screen image timed out; using the generated screen.');
        finish();
      }, 8000);
      image.src = imageUrl;
    } else {
      finish();
    }

    return () => {
      active = false;
      if (timeout !== undefined) window.clearTimeout(timeout);
      if (image) {
        image.onload = null;
        image.onerror = null;
      }
      texture?.dispose();
      release();
    };
  }, [title, metric, subtitle, accentColor, imageUrl, delayRender, continueRender, cancelRender]);

  useEffect(() => {
    resource?.release();
  }, [resource]);

  return resource?.texture;
}

function roundedPath(path: Shape | Path, halfWidth: number, halfHeight: number, radius: number, reverse = false) {
  path.moveTo(-halfWidth + radius, -halfHeight);
  if (reverse) {
    path.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth, -halfHeight + radius);
    path.lineTo(-halfWidth, halfHeight - radius);
    path.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth + radius, halfHeight);
    path.lineTo(halfWidth - radius, halfHeight);
    path.quadraticCurveTo(halfWidth, halfHeight, halfWidth, halfHeight - radius);
    path.lineTo(halfWidth, -halfHeight + radius);
    path.quadraticCurveTo(halfWidth, -halfHeight, halfWidth - radius, -halfHeight);
  } else {
    path.lineTo(halfWidth - radius, -halfHeight);
    path.quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + radius);
    path.lineTo(halfWidth, halfHeight - radius);
    path.quadraticCurveTo(halfWidth, halfHeight, halfWidth - radius, halfHeight);
    path.lineTo(-halfWidth + radius, halfHeight);
    path.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - radius);
    path.lineTo(-halfWidth, -halfHeight + radius);
    path.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + radius, -halfHeight);
  }
  path.closePath();
}

function PhoneModel({ tint, texture, screenOpacity }: { tint: string; texture?: CanvasTexture; screenOpacity: number }) {
  const rim = useMemo(() => {
    const shape = new Shape();
    roundedPath(shape, 1.04, 2.09, 0.21);
    const inner = new Path();
    roundedPath(inner, 1.01, 2.06, 0.19, true);
    shape.holes.push(inner);
    return shape;
  }, []);

  return (
    <group>
      <RoundedBox args={[2.08, 4.18, 0.3]} radius={0.2} smoothness={8}>
        <meshPhysicalMaterial
          color={tint}
          transmission={0.92}
          thickness={0.35}
          roughness={0.12}
          ior={1.5}
          metalness={0.05}
          clearcoat={1}
          clearcoatRoughness={0.08}
        />
      </RoundedBox>
      {[0.153, -0.153].map((z) => (
        <mesh key={z} position={[0, 0, z]}>
          <shapeGeometry args={[rim]} />
          <meshStandardMaterial color="#bfd2d8" metalness={0.85} roughness={0.22} side={DoubleSide} />
        </mesh>
      ))}
      <RoundedBox args={[1.91, 4.01, 0.045]} radius={0.16} smoothness={6} position={[0, 0, 0.164]}>
        <meshStandardMaterial color="#101a21" metalness={0.48} roughness={0.28} />
      </RoundedBox>
      {texture && (
        <mesh position={[0, 0, 0.19]}>
          <planeGeometry args={[1.8, 3.87]} />
          <meshBasicMaterial map={texture} transparent opacity={screenOpacity} toneMapped={false} />
        </mesh>
      )}
      <RoundedBox args={[0.52, 0.09, 0.025]} radius={0.04} smoothness={4} position={[0, 1.83, 0.205]}>
        <meshStandardMaterial color="#10161b" metalness={0.5} roughness={0.26} />
      </RoundedBox>
      <RoundedBox args={[0.86, 0.86, 0.09]} radius={0.17} smoothness={6} position={[-0.52, 1.43, -0.18]}>
        <meshPhysicalMaterial color="#9cbac6" metalness={0.45} roughness={0.2} clearcoat={1} />
      </RoundedBox>
      {[[-0.73, 1.64], [-0.31, 1.64], [-0.73, 1.23]].map(([x, y]) => (
        <group key={`${x}:${y}`} position={[x, y, -0.235]} rotation={[0, Math.PI, 0]}>
          <mesh>
            <circleGeometry args={[0.155, 32]} />
            <meshPhysicalMaterial color="#07131e" metalness={0.38} roughness={0.1} clearcoat={1} />
          </mesh>
          <mesh position={[0, 0, 0.004]}>
            <torusGeometry args={[0.142, 0.018, 12, 32]} />
            <meshStandardMaterial color="#d4e7ec" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0, 0.008]}>
            <circleGeometry args={[0.09, 32]} />
            <meshPhysicalMaterial color="#244555" metalness={0.1} roughness={0.08} clearcoat={1} />
          </mesh>
        </group>
      ))}
      <RoundedBox args={[0.055, 0.42, 0.12]} radius={0.025} smoothness={4} position={[1.055, 0.62, 0]}>
        <meshStandardMaterial color="#b5cbd1" metalness={0.86} roughness={0.25} />
      </RoundedBox>
      {[-0.12, 0.35].map((y) => (
        <RoundedBox key={y} args={[0.055, 0.3, 0.12]} radius={0.025} smoothness={4} position={[-1.055, y, 0]}>
          <meshStandardMaterial color="#b5cbd1" metalness={0.86} roughness={0.25} />
        </RoundedBox>
      ))}
    </group>
  );
}

function projectedPhoneBounds(width: number, height: number, pose: ReturnType<typeof glassPhoneMotion>) {
  const camera = new PerspectiveCamera(32, width / height, 0.1, 100);
  camera.position.set(0, 0, 9);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const rotation = new Euler(pose.rotationX, pose.rotationY, 0);
  const points: Vector3[] = [];
  for (const x of [-1.1, 1.1]) for (const y of [-2.12, 2.12]) for (const z of [-0.3, 0.22]) {
    points.push(new Vector3(x, y, z).multiplyScalar(pose.scale).applyEuler(rotation).add(new Vector3(0, pose.y, 0)).project(camera));
  }
  const xs = points.map((point) => (point.x + 1) * width / 2);
  const ys = points.map((point) => (1 - point.y) * height / 2);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

const StudioEnvironment = React.memo(function StudioEnvironment() {
  return (
    <Environment resolution={128} frames={1}>
      <Lightformer form="rect" intensity={3} position={[-4, 2, 2]} scale={[3, 6, 1]} />
      <Lightformer form="rect" intensity={2.5} position={[4, 1, -2]} rotation={[0, Math.PI / 2, 0]} scale={[3, 6, 1]} />
      <Lightformer form="rect" intensity={1.5} position={[0, 5, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[4, 2, 1]} />
    </Environment>
  );
});

const finite = (value: number, fallback: number) => Number.isFinite(value) ? value : fallback;

export const GlassPhone3D: React.FC<GlassPhone3DProps> = ({
  title = 'Your product, in focus',
  metric = '98.4%',
  subtitle = 'Performance at a glance',
  glassTint = '#d8f3ff',
  accentColor = '#10b981',
  backgroundColor = 'transparent',
  screenImageUrl = '',
  startRotationY = -28,
  endRotationY = 16,
  tiltX = -6,
  scale = 1,
  floatIntensity = 0.06,
  entranceStyle = 'spring-up',
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const texture = usePhoneScreen(String(title), String(metric), String(subtitle), accentColor, String(screenImageUrl ?? '').trim());
  const pose = glassPhoneMotion({
    frame, fps, durationInFrames,
    startRotationY: finite(startRotationY, -28),
    endRotationY: finite(endRotationY, 16),
    tiltX: finite(tiltX, -6),
    scale: finite(scale, 1),
    floatIntensity: finite(floatIntensity, 0.06),
    entranceStyle,
  });
  const bounds = projectedPhoneBounds(width, height, pose);

  return (
    <AbsoluteFill style={{ backgroundColor, opacity: pose.opacity }}>
      <ThreeCanvas width={width} height={height} camera={{ position: [0, 0, 9], fov: 32, near: 0.1, far: 100 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.65} />
        <directionalLight position={[-4, 5, 6]} intensity={2.2} />
        <directionalLight position={[5, -2, -4]} intensity={1.8} />
        <StudioEnvironment />
        <group position={[0, pose.y, 0]} rotation={[pose.rotationX, pose.rotationY, 0]} scale={pose.scale}>
          <PhoneModel tint={glassTint} texture={texture} screenOpacity={pose.screenOpacity} />
        </group>
      </ThreeCanvas>
      <div data-vce-bounds="true" style={{ position: 'absolute', ...bounds, pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};
