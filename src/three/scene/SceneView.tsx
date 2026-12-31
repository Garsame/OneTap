import { lazy, Suspense } from 'react';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { hasWebGL } from '@/utils/webgl';
import type { Inset } from '../camera/CameraRig';
import FallbackMap from '../fallback/FallbackMap';
import type { SceneData } from './useSceneState';

const InfrastructureScene = lazy(() => import('./InfrastructureScene'));

function Loading() {
  return (
    <div className="grid h-full place-items-center bg-[#f4f3f0]" role="status">
      <div className="text-center text-sm text-quiet">
        <svg width="120" height="44" viewBox="0 0 120 44" aria-hidden className="mx-auto mb-3">
          <path className="flow" d="M10 14h100" stroke="var(--color-orange)" strokeWidth="2.5" />
          <path className="flow" d="M10 30h100" stroke="var(--color-teal)" strokeWidth="5" />
        </svg>
        Building the 3D model
      </div>
    </div>
  );
}

/** The 3D scene with its loading state, and the flat plan when 3D cannot run. */
export function SceneView(props: { inset?: Inset; compact?: boolean; data?: SceneData }) {
  if (!hasWebGL()) return <FallbackMap inset={props.inset} data={props.data} />;
  return (
    <ErrorBoundary fallback={() => <FallbackMap inset={props.inset} data={props.data} />}>
      <Suspense fallback={<Loading />}>
        <InfrastructureScene {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
