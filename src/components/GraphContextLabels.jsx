/**
 * Session headers for graph screens — editorial chips, not glass panels.
 */
export function MergedContextHeader({ drugName, diseaseName }) {
  return (
    <div className="pointer-events-none absolute left-4 top-4 z-10 max-w-[min(92vw,26rem)] sm:max-w-[min(92vw,32rem)]">
      <div className="panel-card rounded-lg px-5 py-4 sm:px-6 sm:py-5">
        <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
          Session context
        </p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch sm:gap-0">
          <div className="min-w-0 flex-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-cyan">
              Drug
            </span>
            <p className="mt-1.5 truncate text-base text-bone sm:text-lg" title={drugName}>
              {drugName}
            </p>
          </div>

          <div
            className="hidden shrink-0 sm:mx-5 sm:flex sm:w-px sm:flex-col sm:justify-center"
            aria-hidden
          >
            <div className="min-h-[3rem] w-px bg-slate/20" />
          </div>
          <div className="h-px w-full bg-slate/15 sm:hidden" aria-hidden />

          <div className="min-w-0 flex-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-ochre">
              Disease
            </span>
            <p className="mt-1.5 truncate text-base text-bone sm:text-lg" title={diseaseName}>
              {diseaseName}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

const escChipClass =
  'rounded-md border border-slate/20 bg-ink-raised px-2.5 py-1.5 font-mono text-[11px] text-slate'

export function SplitPanelLabel({ variant, name, showEsc }) {
  const isDrug = variant === 'drug'
  const caption = isDrug ? 'Drug' : 'Disease'
  const captionClass = isDrug
    ? 'font-mono text-[11px] uppercase tracking-[0.18em] text-cyan'
    : 'font-mono text-[11px] uppercase tracking-[0.18em] text-ochre'

  return (
    <div
      className={`flex max-w-[min(48vw,22rem)] flex-wrap items-start gap-2 ${!isDrug && showEsc ? 'flex-row-reverse' : ''}`}
    >
      <div className="panel-card min-w-0 flex-1 rounded-lg px-4 py-3">
        <span className={captionClass}>{caption}</span>
        <p className="mt-1 truncate text-base text-bone" title={name}>
          {name}
        </p>
      </div>
      {showEsc && <span className={escChipClass}>ESC to exit</span>}
    </div>
  )
}
