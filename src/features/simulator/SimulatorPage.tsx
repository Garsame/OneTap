import { useRef } from 'react';
import { DemoTag, FlowKey } from '@/components/ui';
import { TransactionTable } from '@/components/ui/TransactionTable';
import { NodeInspector } from '@/features/infrastructure/NodeInspector';
import { useMedia } from '@/hooks/useMedia';
import { useUi } from '@/store/ui';
import { SceneView } from '@/three/scene/SceneView';
import { ControlPanel } from './ControlPanel';
import { PlaybackControls, RunDetail, StageTrack } from './RunPanel';

export default function SimulatorPage() {
  const selected = useUi((s) => s.selected);
  const select = useUi((s) => s.select);
  const wide = useMedia('(min-width: 1100px)');
  const scene = useRef<HTMLDivElement>(null);
  return (
    <div className="space-y-8 px-4 py-5 sm:px-6">
      <div className="grid gap-6 xl:grid-cols-[308px_minmax(0,1fr)]">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.015em]">Transaction simulator</h1>
          <p className="mt-1 mb-5 text-sm">Follow one transfer from request to settlement record, or make it fail and see what recovery takes.</p>
          <ControlPanel onRun={() => { select(null); if (!window.matchMedia('(min-width: 1280px)').matches) scene.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />
        </div>
        <div className="min-w-0 scroll-mt-4" ref={scene}>
          <div className="panel overflow-hidden">
            <div className="relative h-[clamp(320px,52vh,600px)]">
              <SceneView compact inset={{ right: selected && wide ? 372 : 0, bottom: 0 }} />
              <div className="absolute bottom-3 left-3 rounded-lg border border-line bg-surface/95 px-3 py-2"><FlowKey /></div>
              {selected && <div className="absolute top-3 right-3 bottom-3 z-20 w-[356px] max-w-[calc(100%-1.5rem)]"><NodeInspector key={selected} id={selected} /></div>}
            </div>
            <div className="border-t border-line px-3 pt-4 pb-3"><StageTrack /></div>
            <div className="space-y-4 border-t border-line p-5">
              <PlaybackControls />
              <RunDetail />
            </div>
          </div>
        </div>
      </div>
      <section aria-labelledby="history-title">
        <div className="mb-3 flex items-center gap-3"><h2 id="history-title" className="text-lg font-semibold">Transaction history</h2><DemoTag>Simulated</DemoTag></div>
        <TransactionTable limit={10} filterable />
      </section>
    </div>
  );
}
