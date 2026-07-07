/**
 * Personal Data Breach logging helper (GDPR Art. 33 / 34 + Lei 58/2019).
 *
 * This does NOT auto-notify the CNPD or data subjects. It records the incident
 * in the audit log (lib/logger.ts logAudit) so there is a durable, timestamped
 * record satisfying the Art. 33(5) documentation obligation. Notification itself
 * is a human decision driven by the runbook in app/legal/data-breach/page.tsx
 * and the severity matrix in lib/legal-constants.ts BREACH.
 */

import { logAudit, logWarn } from "@/lib/logger"
import { BREACH } from "@/lib/legal-constants"
import { persistentKv } from "@/lib/kv"

export type BreachSeverity = "low" | "medium" | "high"

export interface BreachIncident {
  /** Free-text description of what happened. */
  description: string
  /** Categories of personal data involved (e.g. "email", "resume text", "payment id"). */
  dataCategories: string[]
  /** Approximate number of data subjects affected. */
  affectedSubjects?: number
  /** Initial severity assessment per the BREACH.severityLevels matrix. */
  severity: BreachSeverity
  /** Whether the breach has been contained. */
  contained: boolean
}

const SEVEN_YEARS_SECONDS = 7 * 365 * 24 * 3600

/**
 * Record a personal data breach in the audit log AND persist to Redis KV.
 * stdout covers short-term Railway log retention; Redis covers the GDPR Art. 33(5)
 * documentation obligation which requires records to be retained by the controller
 * (no specific period prescribed, but 7 years aligns with Portuguese accounting law).
 */
export function logBreachIncident(incident: BreachIncident): void {
  const payload = {
    description: incident.description,
    dataCategories: incident.dataCategories,
    affectedSubjects: incident.affectedSubjects ?? "unknown",
    severity: incident.severity,
    contained: incident.contained,
    cnpdNotificationDeadlineHours: BREACH.cnpdNotificationDeadlineHours,
    notifyCnpdRequired: incident.severity !== "low",
    notifyDataSubjectsRequired: incident.severity === "high",
    recordedAt: new Date().toISOString(),
  }

  // 1. Emit to stdout (Railway logs / log drain)
  logAudit("breach", "personal_data_breach_detected", payload)

  // 2. Persist to KV with 7-year TTL so records survive log rotation.
  //    Key is unique per incident; setnxex never overwrites.
  const incidentId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  const key = `breach:register:${incidentId}`
  persistentKv.setnxex(key, JSON.stringify(payload), SEVEN_YEARS_SECONDS).catch((err) => {
    logWarn("[breach]", "Failed to persist breach record to KV — stdout only", {
      error: err instanceof Error ? err.message : String(err),
    })
  })
}
