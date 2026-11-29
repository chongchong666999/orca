import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { recordRendererCrashBreadcrumb } from '@/diagnostics/crash-reporting/crash-breadcrumb-recorder'
import { cocosText } from './cocos-text'
import { reopenStalledCocosEditor } from './cocos-editor-resume'
import { COCOS_EDITOR_STALL_MS, describeStalledCocosEditor } from './cocos-editor-stall'
import { withBusyFlag } from './with-busy-flag'

/** Under the starting screen once it has stayed up too long: says so, records why, and offers to reopen. */
export function CocosEditorStallNotice({
  worktreeId,
  tabId
}: {
  worktreeId: string
  tabId: string
}): React.JSX.Element | null {
  const [stalled, setStalled] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [pending, setPending] = useState(false)
  const shownAt = useRef(0)
  const reported = useRef(false)

  // Why: whether a reported screen ever cleared, and after how long, tells a slow open from a stuck one.
  useEffect(() => {
    shownAt.current = performance.now()
    return () => {
      if (reported.current) {
        recordRendererCrashBreadcrumb('cocos_editor_cover_cleared', {
          worktreeId,
          shownMs: Math.round(performance.now() - shownAt.current)
        })
      }
    }
  }, [worktreeId])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStalled(true)
      reported.current = true
      recordRendererCrashBreadcrumb(
        'cocos_editor_cover_stalled',
        describeStalledCocosEditor(worktreeId, tabId, performance.now() - shownAt.current)
      )
    }, COCOS_EDITOR_STALL_MS)
    return () => window.clearTimeout(timer)
  }, [worktreeId, tabId, attempt])

  if (!stalled) {
    return null
  }
  const reopen = (): void => {
    void withBusyFlag(setPending, () => reopenStalledCocosEditor(worktreeId, tabId)).then(
      (error) => {
        // Still up after the reopen: wait again before offering another.
        setStalled(false)
        setAttempt((value) => value + 1)
        if (error) {
          toast.error(
            cocosText('editor.errors.reopen', 'Could not reopen the Cocos Creator editor'),
            {
              description: error
            }
          )
        }
      }
    )
  }
  return (
    <div className="mx-auto mt-6 flex flex-col items-center gap-3 text-center">
      <p role="status" className="max-w-sm px-4 text-sm text-[#dce1e5]">
        {cocosText('editor.stalled.message', 'Cocos Creator is taking longer than usual to open.')}
      </p>
      <Button variant="outline" size="sm" disabled={pending} onClick={reopen}>
        {pending
          ? cocosText('editor.stalled.reopening', 'Reopening…')
          : cocosText('editor.stalled.reopen', 'Reopen')}
      </Button>
    </div>
  )
}
