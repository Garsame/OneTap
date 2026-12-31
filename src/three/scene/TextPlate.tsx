import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';

interface Props {
  text: string;
  width: number;
  height: number;
  color: string;
  weight?: number;
  align?: 'left' | 'center' | 'right';
  position?: [number, number, number];
  rotation?: [number, number, number];
}

/** Text drawn to a small texture, so the scene needs no remote font files. */
export function TextPlate({ text, width, height, color, weight = 500, align = 'center', position, rotation }: Props) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    const scale = 220;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    const draw = () => {
      const g = canvas.getContext('2d')!;
      g.clearRect(0, 0, canvas.width, canvas.height);
      const font = (px: number) => `${weight} ${px}px "IBM Plex Sans Variable", system-ui, sans-serif`;
      let px = canvas.height * 0.82;
      g.font = font(px);
      const w = g.measureText(text).width;
      if (w > canvas.width * 0.98) px *= (canvas.width * 0.98) / w;
      g.font = font(px);
      g.fillStyle = color;
      g.textAlign = align;
      g.textBaseline = 'middle';
      g.fillText(text, align === 'left' ? 0 : align === 'right' ? canvas.width : canvas.width / 2, canvas.height * 0.54);
      t.needsUpdate = true;
    };
    draw();
    document.fonts?.load(`${weight} 40px "IBM Plex Sans Variable"`).then(draw, () => undefined);
    return t;
  }, [text, width, height, color, weight, align]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={position} rotation={rotation} raycast={() => null}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}
