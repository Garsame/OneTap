import type { ReactNode } from 'react';
import { NodeInspector } from '@/features/infrastructure/NodeInspector';
import { useMedia } from '@/hooks/useMedia';
import { useUi } from '@/store/ui';
import type { SceneData } from '@/three/scene/useSceneState';
import { SceneView } from '@/three/scene/SceneView';

/** The 3D model of a laboratory page, with the inspector and room for overlays. */
export function SceneFrame({ data, className, children }: { data: SceneData; className: string; children?: ReactNode }) {
  const selected = useUi((s) => s.selected);
  const wide = useMedia('(min-width: 1100px)');
  const here = selected && data.scene.nodes.some((n) => n.id === selected) ? selected : null;
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <SceneView compact data={data} inset={{ right: here && wide ? 372 : 0, bottom: 0 }} />
      {children}
      {here && <div className={wide ? 'absolute top-3 right-3 bottom-3 z-20 w-[356px]' : 'absolute inset-x-3 bottom-3 z-20 h-[62%]'}><NodeInspector key={here} id={here} scene={data.scene} /></div>}
    </div>
  );
}
