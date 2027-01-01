import { useEffect } from 'react'
import { repeatsWhenHeld, toKeyAction } from '../calculator/keyboard'
import { useCalculator } from '../calculator/useCalculator'
import { Display } from './Display'
import { Keypad } from './Keypad'
import { ResultAnnouncement } from './ResultAnnouncement'

export function Calculator() {
  const { state, pressKey } = useCalculator()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const action = toKeyAction(event.key)
      if (!action || isBrowserShortcut(event)) {
        return
      }
      // Stops the browser from also using the key. Without this, Enter would
      // click the focused button instead of meaning "=". Repeated events need it
      // too, even when they are ignored.
      event.preventDefault()
      if (!event.repeat || repeatsWhenHeld(action)) {
        pressKey(action)
      }
    }

    // On the window, so the keyboard works wherever the focus is.
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [pressKey])

  return (
    <div className="calculator">
      <Display state={state} />
      <ResultAnnouncement state={state} />
      <Keypad state={state} onPress={pressKey} />
    </div>
  )
}

/** For example Ctrl and "-", which changes the zoom. */
function isBrowserShortcut(event: KeyboardEvent): boolean {
  // Windows reports AltGr as Ctrl and Alt, and some layouts need it to type "^".
  if (event.getModifierState('AltGraph')) {
    return false
  }
  return event.ctrlKey || event.altKey || event.metaKey
}
