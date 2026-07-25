import { useMemo, useState, useEffect, useCallback } from 'react'
import BioGraph from './BioGraph'
import { SplitPanelLabel } from './GraphContextLabels'
import { buildGraphData } from '../utils/buildGraphData'

/**
 * Split-view screen: drug graph on the left, disease graph on the right,
 * with a pulsing "Begin Bisociation" button centered between them.
 * Clicking a graph panel expands it full-screen; click again or Esc to collapse.
 */
export default function SplitView({
  drugNodes,
  diseaseNodes,
  drugName,
  diseaseName,
  onBisociate,
}) {
  const drugGraphData = useMemo(() => buildGraphData(drugNodes), [drugNodes])
  const diseaseGraphData = useMemo(() => buildGraphData(diseaseNodes), [diseaseNodes])

  // null | 'drug' | 'disease'
  const [expanded, setExpanded] = useState(null)

  const toggleExpand = useCallback(
    (panel) => setExpanded((prev) => (prev === panel ? null : panel)),
    []
  )

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') setExpanded(null)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  const drugPanel = (
    <div
      onClick={() => toggleExpand('drug')}
      className={`relative h-full cursor-pointer transition-all duration-300 ease-in-out ${
        expanded === 'disease'
          ? 'w-0 overflow-hidden opacity-0'
          : expanded === 'drug'
            ? 'w-full'
            : 'w-1/2 border-r border-slate/15'
      }`}
    >
      <div className="pointer-events-none absolute left-4 top-4 z-10">
        <SplitPanelLabel
          variant="drug"
          name={drugName}
          showEsc={expanded === 'drug'}
        />
      </div>
      <BioGraph graphData={drugGraphData} accentHue="cyan" />
    </div>
  )

  const diseasePanel = (
    <div
      onClick={() => toggleExpand('disease')}
      className={`relative h-full cursor-pointer transition-all duration-300 ease-in-out ${
        expanded === 'drug'
          ? 'w-0 overflow-hidden opacity-0'
          : expanded === 'disease'
            ? 'w-full'
            : 'w-1/2'
      }`}
    >
      <div className="pointer-events-none absolute right-4 top-4 z-10">
        <SplitPanelLabel
          variant="disease"
          name={diseaseName}
          showEsc={expanded === 'disease'}
        />
      </div>
      <BioGraph graphData={diseaseGraphData} accentHue="magenta" />
    </div>
  )

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-ink">
      {drugPanel}

      {!expanded && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <button
            onClick={(e) => {
              e.stopPropagation()
              onBisociate()
            }}
            className="pointer-events-auto rounded-full border border-slate/25 bg-ink-raised px-8 py-3.5 text-base text-bone shadow-sm transition hover:border-cyan/40 hover:shadow-md active:scale-[0.98]"
          >
            Begin Bisociation
          </button>
        </div>
      )}

      {diseasePanel}
    </div>
  )
}
