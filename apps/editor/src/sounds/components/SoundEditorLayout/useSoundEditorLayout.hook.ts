import { useCallback, useEffect, useState } from 'react'

import { useSoundsStore } from '@/stores/sounds.store'
import { useSoundEditorView } from '@/sounds/hooks/useSoundEditorView.hook'
import { useSoundAssetDeepLink } from '@/hooks/useSoundAssetDeepLink.hook'
import { useGameAssetDeepLink } from '@/hooks/useGameAssetDeepLink.hook'
import { useOpenGameSound } from '@/sounds/hooks/useOpenGameSound.hook'
import { audioEngine } from '@/lib/audio-engine'

export function useSoundEditorLayout() {
  const [showAudioOverlay, setShowAudioOverlay] = useState(false)
  const editorView = useSoundsStore((state) => state.editorView)
  const { backToTimeline } = useSoundEditorView()
  const openGameSound = useOpenGameSound()
  useSoundAssetDeepLink()
  useGameAssetDeepLink(openGameSound)

  useEffect(() => {
    setShowAudioOverlay(audioEngine.isSuspended())
  }, [])

  const handleEnableAudio = useCallback(async () => {
    await audioEngine.resume()
    setShowAudioOverlay(false)
  }, [])

  return {
    showAudioOverlay,
    isTimelineView: editorView === 'timeline',
    handleEnableAudio,
    handleBackToTimeline: backToTimeline,
  }
}
