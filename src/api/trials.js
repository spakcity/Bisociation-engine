// Tier 3 — has anyone already tried this, and what happened?
//
// ClinicalTrials.gov v2: free, no key, plain REST. Filtering happens here rather
// than in the query, because their filter syntax is finicky and a wrong operator
// silently returns everything.
//
// whyStopped carries the sponsor's own words for abandoning a trial, and those
// words are often "lack of efficacy". It is surfaced verbatim and never
// paraphrased: a sponsor writing off their own drug is the strongest evidence
// this tool can show, and rewording it would only weaken it.

import { proxyUrl } from './endpoints'

/** A trial that stopped is evidence; a trial that finished is prior art. */
const STOPPED_STATUSES = new Set(['TERMINATED', 'WITHDRAWN', 'SUSPENDED'])

function flatten(study) {
  const protocol = study?.protocolSection ?? {}
  return {
    nctId: protocol.identificationModule?.nctId ?? '',
    title: protocol.identificationModule?.briefTitle ?? '',
    overallStatus: protocol.statusModule?.overallStatus ?? 'UNKNOWN',
    whyStopped: protocol.statusModule?.whyStopped ?? undefined,
  }
}

/**
 * @returns {Promise<import('../types').Tier3Result>}
 */
export async function fetchTrials(drug, disease) {
  const params = new URLSearchParams({
    'query.intr': drug,
    'query.cond': disease,
    fields: 'NCTId,BriefTitle,OverallStatus,WhyStopped',
    pageSize: '20',
    format: 'json',
  })

  let studies
  try {
    const res = await fetch(proxyUrl('clinicaltrials', `/api/v2/studies?${params}`))
    if (!res.ok) return { status: 'UNAVAILABLE', trials: [] }
    const data = await res.json()
    studies = Array.isArray(data.studies) ? data.studies : []
  } catch {
    return { status: 'UNAVAILABLE', trials: [] }
  }

  const trials = studies.map(flatten).filter((t) => t.nctId.length > 0)

  const stopped = trials.filter((t) => STOPPED_STATUSES.has(t.overallStatus))
  if (stopped.length > 0) {
    // Trials with a stated reason lead, since the reason is the point.
    const ordered = [...stopped].sort(
      (a, b) => Number(b.whyStopped != null) - Number(a.whyStopped != null),
    )
    return { status: 'PRIOR_FAILURE', trials: ordered }
  }

  const completed = trials.filter((t) => t.overallStatus === 'COMPLETED')
  if (completed.length > 0) {
    return { status: 'PRIOR_ART', trials: completed.slice(0, 5) }
  }

  return { status: 'CLEAR', trials: trials.slice(0, 5) }
}
