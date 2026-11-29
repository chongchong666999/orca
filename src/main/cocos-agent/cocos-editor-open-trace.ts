import type {
  CocosEditorOpenResult,
  CocosEditorRecord
} from '../../shared/cocos-agent/cocos-editor-types'
import { recordDurableCrashBreadcrumb } from '../crash-reporting/breadcrumbs/durable-crash-breadcrumb'

/** Writes an editor open's start and end to the trace: an open that never ends is visible after the fact. */
export async function traceCocosEditorOpen(
  open: () => Promise<CocosEditorOpenResult>,
  withDocument: boolean
): Promise<CocosEditorOpenResult> {
  const startedAt = performance.now()
  recordDurableCrashBreadcrumb('cocos_editor_open_started', { withDocument })
  let outcome = 'threw'
  let reused = false
  try {
    const result = await open()
    outcome = result.ok ? 'ok' : result.code
    reused = result.ok && result.reused
    return result
  } finally {
    recordDurableCrashBreadcrumb('cocos_editor_open_finished', {
      outcome,
      reused,
      durationMs: Math.round(performance.now() - startedAt)
    })
  }
}

/** Writes an eviction to the trace: its tabs suspend and reopen on their next selection. */
export function traceCocosEditorEviction(record: CocosEditorRecord): void {
  recordDurableCrashBreadcrumb('cocos_editor_evicted', { startedByApp: record.startedByApp })
}
