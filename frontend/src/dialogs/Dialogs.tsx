import { lazy, Suspense } from 'react'
import { useUi } from '../state/ui.ts'
import { AnalysisDialog, MoreAnalyses } from './Analysis.tsx'
import { DataAnalysisDialog, OtherAnalyses } from './DataAnalysis.tsx'
import { FromData } from './FromData.tsx'
import { Import } from './Import.tsx'
import { About, Examples, Help, Projects, Shortcuts, SmartPls, Videos } from './InfoDialogs.tsx'
import { NewConstruct } from './NewConstruct.tsx'
import { ModelText } from './ModelText.tsx'
import { PublishFigure } from './PublishFigure.tsx'
import { Versions } from './Versions.tsx'
import { Prepare } from './Prepare.tsx'
import { LocalR, RCode, RConsole, Verify } from './RDialogs.tsx'
import { SampleSize } from './SampleSize.tsx'
import { BootstrapDialog, PredictDialog, SettingsDialog } from './Runs.tsx'

// Só quem exporta os passos carrega os textos do documento.
const Steps = lazy(() => import('./Steps.tsx').then((m) => ({ default: m.Steps })))

export function Dialogs() {
  const d = useUi((s) => s.dialog)
  if (!d) return null
  switch (d.id) {
    case 'import': return <Import />
    case 'prepare': return <Prepare task={d.task} />
    case 'model-text': return <ModelText />
    case 'figure': return <PublishFigure />
    case 'versions': return <Versions />
    case 'projects': return <Projects />
    case 'examples': return <Examples />
    case 'settings': return <SettingsDialog />
    case 'bootstrap': return <BootstrapDialog />
    case 'predict': return <PredictDialog />
    case 'analysis': return <AnalysisDialog key={d.analysis} id={d.analysis} />
    case 'data-more': return <OtherAnalyses />
    case 'data-analysis': return <DataAnalysisDialog key={`${d.analysis}${d.run}`} id={d.analysis} run={d.run} />
    case 'more': return <MoreAnalyses />
    case 'sample': return <SampleSize />
    case 'fromData': return <FromData />
    case 'newConstruct': return <NewConstruct items={d.items} x={d.x} y={d.y} />
    case 'help': return <Help key={d.screen} screen={d.screen} />
    case 'videos': return <Videos />
    case 'smartpls': return <SmartPls />
    case 'shortcuts': return <Shortcuts />
    case 'rcode': return <RCode />
    case 'console': return <RConsole />
    case 'verify': return <Verify />
    case 'local': return <LocalR />
    case 'about': return <About />
    case 'steps': return <Suspense><Steps /></Suspense>
  }
}
