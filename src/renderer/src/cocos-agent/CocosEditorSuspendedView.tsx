import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { CocosEditorStartingView } from './CocosEditorStartingView'
import { cocosText } from './cocos-text'
import { resumeSuspendedCocosEditor } from './cocos-editor-resume'
import { useCocosEditorHandedBack } from './cocos-editor-tab-state'
import { withBusyFlag } from './with-busy-flag'

/** `stopped`: a tab restored from an earlier session whose editor this session could not open. */
export function CocosEditorSuspendedView({
  worktreeId,
  tabId,
  starting,
  stopped = false
}: {
  worktreeId: string
  tabId: string
  starting: boolean
  stopped?: boolean
}): React.JSX.Element {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const handedBack = useCocosEditorHandedBack(worktreeId)
  const resume = (): void => {
    setError(null)
    void withBusyFlag(setPending, () => resumeSuspendedCocosEditor(worktreeId, tabId)).then(
      setError
    )
  }
  if (starting) {
    return <CocosEditorStartingView worktreeId={worktreeId} tabId={tabId} />
  }
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-background text-foreground">
      {handedBack ? (
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="text-sm font-medium">
            {cocosText('editor.handedBack.title', 'The editor service is stopped')}
          </p>
          <p className="text-xs text-muted-foreground">
            {cocosText(
              'editor.handedBack.description',
              'The project is back with Cocos Creator. Resume whenever you need it.'
            )}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {stopped
            ? cocosText('editor.notRunning', 'The Cocos Creator editor is not running.')
            : cocosText('editor.suspended', 'This editor was paused to free memory.')}
        </p>
      )}
      <Button variant="outline" disabled={pending} onClick={() => void resume()}>
        {pending
          ? cocosText('editor.resuming', 'Resuming editor…')
          : cocosText('editor.resume', 'Resume Cocos Creator')}
      </Button>
      {error && (
        <p role="alert" className="max-w-md px-4 text-center text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
