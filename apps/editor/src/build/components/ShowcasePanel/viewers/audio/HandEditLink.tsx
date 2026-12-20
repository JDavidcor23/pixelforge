import { Link } from 'react-router-dom'
import { BUILD_AUDIO_VIEWER_COPY } from '@/constants/build-audio-viewer'
import { FOCUS_RING } from '@/constants/focus-ring'

interface HandEditLinkProps {
  href: string
}

/** Opens the sound editor on this version in a new tab, so the game and the panel stay where they are. */
export function HandEditLink({ href }: HandEditLinkProps) {
  return (
    <Link
      to={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`rounded-lg py-2 text-ui font-semibold text-accent underline-offset-4 hover:underline ${FOCUS_RING.SURFACE}`}
    >
      {BUILD_AUDIO_VIEWER_COPY.HAND_EDIT}
    </Link>
  )
}
