import { useState, useCallback, useEffect } from 'react'
import { fetchDrugData } from './api/pubchem'
import { fetchGeneDiseaseAssociations } from './api/disgenet'
import { decompose } from './api/llm'
import SplitView from './components/SplitView'
import MergedView from './components/MergedView'
import AnalysisLoadingOverlay from './components/AnalysisLoadingOverlay'
import { DEMO_PAIRS } from './demo/pairs'
import { loadDemoFixture } from './demo/loadDemo'

const DISGENET_STORAGE_KEY = 'bissociation_disgenet_api_key'

function App() {
  const [drug, setDrug] = useState('')
  const [disease, setDisease] = useState('')
  const [diseaseSourceMode, setDiseaseSourceMode] = useState('llm_only')
  const [disgenetApiKey, setDisgenetApiKey] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const [screen, setScreen] = useState('input')
  const [fading, setFading] = useState(false)
  const [drugNodes, setDrugNodes] = useState([])
  const [diseaseNodes, setDiseaseNodes] = useState([])
  const [resolvedDrugName, setResolvedDrugName] = useState('')
  const [drugData, setDrugData] = useState(null)
  const [analysisKey, setAnalysisKey] = useState(0)

  const [activeDemoId, setActiveDemoId] = useState(null)

  useEffect(() => {
    try {
      const stored = localStorage.getItem(DISGENET_STORAGE_KEY)
      if (stored != null) setDisgenetApiKey(stored)
    } catch {
      /* ignore */
    }
  }, [])

  const handleDisgenetKeyChange = (e) => {
    const v = e.target.value
    setDisgenetApiKey(v)
    try {
      localStorage.setItem(DISGENET_STORAGE_KEY, v)
    } catch {
      /* ignore */
    }
  }

  const runAnalysis = async ({ drugName, diseaseName, sourceMode, apiKey }) => {
    setAnalysisKey((k) => k + 1)
    setLoading(true)
    setError(null)

    try {
      const pubchemData = await fetchDrugData(drugName)
      setDrugData(pubchemData)
      setResolvedDrugName(pubchemData.name)

      let disgenetSummary = null
      if (sourceMode === 'disgenet_llm') {
        const gda = await fetchGeneDiseaseAssociations(diseaseName, apiKey)
        disgenetSummary = gda.summaryText
      }

      const { drugNodes: dNodes, diseaseNodes: eNodes } = await decompose(
        pubchemData,
        diseaseName,
        disgenetSummary,
      )

      setDrugNodes(dNodes)
      setDiseaseNodes(eNodes)
      setScreen('split')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!drug.trim() || !disease.trim()) return

    if (diseaseSourceMode === 'disgenet_llm' && !disgenetApiKey.trim()) {
      setError('DisGeNET API key is required for DisGeNET + LLM mode.')
      return
    }

    setActiveDemoId(null)
    await runAnalysis({
      drugName: drug.trim(),
      diseaseName: disease.trim(),
      sourceMode: diseaseSourceMode,
      apiKey: disgenetApiKey.trim(),
    })
  }

  const handleDemoPair = async (pair) => {
    setDrug(pair.drug)
    setDisease(pair.disease)
    setActiveDemoId(pair.id)
    setError(null)

    try {
      const fixture = await loadDemoFixture(pair.id)
      setDrugData(fixture.drugData)
      setResolvedDrugName(fixture.drugName)
      setDrugNodes(fixture.drugNodes)
      setDiseaseNodes(fixture.diseaseNodes)
      setScreen('split')
    } catch (err) {
      setError(err.message)
    }
  }

  const handleBisociate = useCallback(() => {
    setFading(true)
    setTimeout(() => {
      setScreen('merged')
      setFading(false)
    }, 300)
  }, [])

  if (screen === 'merged') {
    return (
      <div
        className={`transition-opacity duration-300 ease-in-out ${fading ? 'opacity-0' : 'opacity-100'}`}
      >
        <MergedView
          drugNodes={drugNodes}
          diseaseNodes={diseaseNodes}
          drugName={resolvedDrugName}
          diseaseName={disease.trim()}
          drugData={drugData}
        />
      </div>
    )
  }

  if (screen === 'split') {
    return (
      <div
        className={`transition-opacity duration-300 ease-in-out ${fading ? 'opacity-0' : 'opacity-100'}`}
      >
        <SplitView
          drugNodes={drugNodes}
          diseaseNodes={diseaseNodes}
          drugName={resolvedDrugName}
          diseaseName={disease.trim()}
          onBisociate={handleBisociate}
        />
      </div>
    )
  }

  return (
    <main className="relative flex min-h-svh flex-1 flex-col bg-ink text-bone">
      {loading && <AnalysisLoadingOverlay key={analysisKey} />}

      <div
        className={`mx-auto w-full max-w-lg px-6 py-16 transition-all duration-300 ease-in-out sm:py-24 ${
          loading ? 'pointer-events-none scale-[0.98] opacity-0' : 'scale-100 opacity-100'
        }`}
      >
        <header className="mb-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
            Popper
          </p>
          <h1 className="mt-4 font-display text-4xl leading-snug sm:text-5xl">
            Bisociation Engine
          </h1>
          <p className="tagline-reveal mt-6 max-w-md text-base leading-relaxed text-slate">
            Decompose a drug and a disease into graphs, then compile cross-domain
            hypotheses into checkable causal chains.
          </p>
        </header>

        <div className="mb-8">
          <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
            Demo pairs
          </p>
          <div className="flex flex-col gap-2">
            {DEMO_PAIRS.map((pair) => (
              <button
                key={pair.id}
                type="button"
                disabled={loading}
                onClick={() => handleDemoPair(pair)}
                className={`rounded-lg border px-4 py-3 text-left transition disabled:opacity-50 ${
                  activeDemoId === pair.id
                    ? 'border-cyan/40 bg-cyan/5'
                    : 'border-slate/20 bg-ink-raised hover:border-slate/35'
                }`}
              >
                <span className="block text-sm text-bone">{pair.label}</span>
                <span className="mt-1 block text-xs leading-relaxed text-slate">{pair.hint}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate">
            Precompiled graphs — skips PubChem and decomposition. Compile still runs live.
          </p>
        </div>

        <div className="panel-card rounded-lg p-8 sm:p-10">
          <p className="mb-6 font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
            Or enter your own
          </p>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="landing-drug"
                className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-slate"
              >
                Drug
              </label>
              <input
                id="landing-drug"
                type="text"
                value={drug}
                onChange={(e) => setDrug(e.target.value)}
                placeholder="e.g. tofacitinib"
                disabled={loading}
                className="input-field w-full rounded-lg px-4 py-3.5 text-base disabled:opacity-50"
              />
            </div>

            <div>
              <label
                htmlFor="landing-disease"
                className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-slate"
              >
                Disease
              </label>
              <input
                id="landing-disease"
                type="text"
                value={disease}
                onChange={(e) => setDisease(e.target.value)}
                placeholder="e.g. rheumatoid arthritis"
                disabled={loading}
                className="input-field w-full rounded-lg px-4 py-3.5 text-base disabled:opacity-50"
              />
            </div>

            <fieldset className="space-y-3 border-0 p-0">
              <legend className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
                Disease decomposition
              </legend>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-bone">
                  <input
                    type="radio"
                    name="disease-source"
                    value="llm_only"
                    checked={diseaseSourceMode === 'llm_only'}
                    onChange={() => setDiseaseSourceMode('llm_only')}
                    disabled={loading}
                    className="h-4 w-4 shrink-0 accent-cyan"
                  />
                  LLM only
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-bone">
                  <input
                    type="radio"
                    name="disease-source"
                    value="disgenet_llm"
                    checked={diseaseSourceMode === 'disgenet_llm'}
                    onChange={() => setDiseaseSourceMode('disgenet_llm')}
                    disabled={loading}
                    className="h-4 w-4 shrink-0 accent-cyan"
                  />
                  DisGeNET + LLM
                </label>
              </div>
            </fieldset>

            {diseaseSourceMode === 'disgenet_llm' && (
              <div>
                <label
                  htmlFor="landing-disgenet-key"
                  className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-slate"
                >
                  DisGeNET API key
                </label>
                <input
                  id="landing-disgenet-key"
                  type="password"
                  value={disgenetApiKey}
                  onChange={handleDisgenetKeyChange}
                  placeholder="Bearer token from DisGeNET"
                  disabled={loading}
                  autoComplete="off"
                  className="input-field w-full rounded-lg px-4 py-3.5 text-base disabled:opacity-50"
                />
              </div>
            )}

            {error && (
              <p className="text-center text-sm text-oxide">{error}</p>
            )}

            <button
              type="submit"
              disabled={
                loading ||
                !drug.trim() ||
                !disease.trim() ||
                (diseaseSourceMode === 'disgenet_llm' &&
                  !disgenetApiKey.trim())
              }
              className="btn-primary w-full rounded-lg px-5 py-3.5 text-base font-medium"
            >
              Decompose &amp; explore
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}

export default App
