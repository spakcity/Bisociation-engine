import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import BioGraph from './BioGraph'
import { MergedContextHeader } from './GraphContextLabels'
import LadderRail from './LadderRail'
import ReceiptPanel from './ReceiptPanel'
import { buildMergedGraphData } from '../utils/buildGraphData'
import { loadNetwork } from '../engine/network'
import { runPopperPass } from '../engine/pipeline'
import {
  UNCOMPILED_EDGE_COLOR,
  verdictEdgeColor,
  verdictEdgeWidth,
} from '../ui/verdict'

/**
 * Edges recolour one at a time. Sequential reads as computing; all at once reads
 * as toggling a CSS class, which is what the old confidence colouring was.
 */
const REVEAL_STAGGER_MS = 40

export default function MergedView({ drugNodes, diseaseNodes, drugName, diseaseName, drugData }) {
  const [net, setNet] = useState(null)
  const [netError, setNetError] = useState(null)
  const [phase, setPhase] = useState('ready')
  const [hypotheses, setHypotheses] = useState({})
  const [rejected, setRejected] = useState({})
  const [revealed, setRevealed] = useState(() => new Set())
  const [summary, setSummary] = useState(null)
  const [selectedLinkId, setSelectedLinkId] = useState(null)
  const [tier3, setTier3] = useState(null)
  // The rail needs something to show before anyone clicks an edge, so it follows
  // the recolour and then holds on the last verdict computed.
  const [lastRevealedId, setLastRevealedId] = useState(null)

  const pending = useRef([])
  const timer = useRef(null)

  useEffect(() => {
    loadNetwork().then(setNet).catch((err) => setNetError(err.message))
    return () => {
      if (timer.current != null) clearInterval(timer.current)
    }
  }, [])

  const { graphData, crossPairs } = useMemo(() => {
    const result = buildMergedGraphData(drugNodes, diseaseNodes)
    return {
      graphData: { nodes: result.nodes, links: result.links },
      crossPairs: result.crossPairs,
    }
  }, [drugNodes, diseaseNodes])

  /** Drains the queue one edge per tick, so verdicts land in the order they were computed. */
  const startDraining = useCallback(() => {
    if (timer.current != null) return
    timer.current = setInterval(() => {
      const next = pending.current.shift()
      if (next == null) {
        clearInterval(timer.current)
        timer.current = null
        return
      }
      setRevealed((prev) => new Set(prev).add(next))
      setLastRevealedId(next)
    }, REVEAL_STAGGER_MS)
  }, [])

  const handleCompile = async () => {
    if (net == null) return
    setPhase('compiling')

    const result = await runPopperPass({
      drug: drugName,
      disease: diseaseName,
      drugNodes,
      diseaseNodes,
      drugData,
      net,
      onHypothesis: (h) => {
        setHypotheses((prev) => ({ ...prev, [h.linkId]: h }))
        pending.current.push(h.linkId)
        startDraining()
      },
      onRejected: (r) => {
        setRejected((prev) => ({ ...prev, [r.linkId]: r }))
      },
      onTier3: setTier3,
      onScore: (linkId, score) => {
        setHypotheses((prev) => {
          const existing = prev[linkId]
          if (existing == null) return prev
          return { ...prev, [linkId]: { ...existing, llmConfidence: score } }
        })
      },
    })

    setSummary(result)
    setPhase('compiled')
  }

  const linkColor = useCallback(
    (link) => {
      if (!link.cross) {
        return link.intraDomain === 'drug'
          ? 'rgba(13,122,114,0.12)'
          : 'rgba(146,104,15,0.12)'
      }
      // Uncompiled cross edges stay visible in slate. Hiding them would hide how
      // much of the graph the system could not test.
      if (!revealed.has(link.linkId)) return UNCOMPILED_EDGE_COLOR
      return verdictEdgeColor(hypotheses[link.linkId]?.finalVerdict)
    },
    [hypotheses, revealed],
  )

  const linkWidth = useCallback(
    (link) => {
      if (!link.cross) return 0.3
      if (!revealed.has(link.linkId)) return 0.2
      return verdictEdgeWidth(hypotheses[link.linkId]?.finalVerdict)
    },
    [hypotheses, revealed],
  )

  /** Any cross edge opens a receipt: a verdict if it compiled, the reason if it did not. */
  const handleLinkClick = useCallback((link) => {
    if (!link.cross) return
    setSelectedLinkId(link.linkId)
  }, [])

  const counts = useMemo(() => {
    const tally = { REFUTED: 0, CONTESTED: 0, CONSISTENT: 0, UNDETERMINED: 0 }
    for (const id of revealed) {
      const verdict = hypotheses[id]?.finalVerdict
      if (verdict != null) tally[verdict]++
    }
    return tally
  }, [revealed, hypotheses])

  const compiledCount = Object.keys(hypotheses).length

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-ink">
      <BioGraph
        graphData={graphData}
        linkColor={linkColor}
        linkWidth={linkWidth}
        linkOpacity={0.7}
        onLinkClick={handleLinkClick}
      />

      <MergedContextHeader drugName={drugName} diseaseName={diseaseName} />

      {netError != null && (
        <div className="absolute top-4 right-4 z-10 max-w-xs rounded-lg border border-oxide/30 bg-ink-raised px-4 py-3 text-sm text-bone shadow-sm">
          Signed network failed to load. {netError}
        </div>
      )}

      {phase !== 'ready' && (
        <div className="absolute top-4 right-4 z-10 rounded-lg border border-slate/20 bg-ink-raised px-4 py-3 font-mono text-xs shadow-sm">
          <div className="tabular space-y-1">
            <div className="text-cyan">CONSISTENT {counts.CONSISTENT}</div>
            <div className="text-oxide">REFUTED {counts.REFUTED}</div>
            <div className="text-ochre">CONTESTED {counts.CONTESTED}</div>
            <div className="text-slate">UNDETERMINED {counts.UNDETERMINED}</div>
          </div>
        </div>
      )}

      <div className="absolute bottom-8 left-1/2 z-20 -translate-x-1/2">
        {phase === 'ready' && (
          <button
            onClick={handleCompile}
            disabled={net == null}
            className="rounded-full border border-slate/25 bg-ink-raised px-8 py-3.5 text-base text-bone shadow-sm transition hover:border-cyan/40 disabled:opacity-40"
          >
            {net == null ? 'Loading network\u2026' : 'Compile'}
          </button>
        )}

        {phase === 'compiling' && (
          <span className="rounded-lg border border-slate/20 bg-ink-raised px-5 py-3 font-mono text-sm text-bone shadow-sm">
            Compiling {compiledCount} of {crossPairs.length}&hellip;
          </span>
        )}

        {phase === 'compiled' && (
          <span className="rounded-lg border border-slate/20 bg-ink-raised px-5 py-3 text-center text-sm text-bone shadow-sm">
            {compiledCount === 0 ? (
              <>No pair could be grounded in the signed network. Try a denser target.</>
            ) : (
              <>
                Compiled {compiledCount}.{' '}
                <span className="text-slate">
                  {Object.keys(rejected).length} not groundable
                  {summary?.deferredCount ? `, ${summary.deferredCount} deferred` : ''}.
                </span>
              </>
            )}
          </span>
        )}
      </div>

      {/* Hidden while the receipt is open, which covers the same edge in full. */}
      {selectedLinkId == null && (
        <LadderRail hypothesis={hypotheses[lastRevealedId] ?? null} tier3={tier3} />
      )}

      <ReceiptPanel
        hypothesis={selectedLinkId == null ? null : (hypotheses[selectedLinkId] ?? null)}
        compileFailure={
          selectedLinkId == null || hypotheses[selectedLinkId] != null
            ? null
            : (rejected[selectedLinkId] ?? null)
        }
        onClose={() => setSelectedLinkId(null)}
      />
    </div>
  )
}
