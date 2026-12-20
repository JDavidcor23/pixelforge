import { useStaticFrame } from '../../../../useStaticFrame.hook'
import { FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import { SHOWCASE_SCALE } from '@/constants/showcase-layout'
import { fillTemplate } from '@/build/showcase/showcase-view'
import type { CastMember } from '../useCastLineup.hook'

interface CastButtonProps {
  member: CastMember
  isSelected: boolean
  onSelect: (member: CastMember) => void
}

/** One member of the cast at the shared scale, standing on the row's baseline. */
export function CastButton({ member, isSelected, onSelect }: CastButtonProps) {
  const frame = useStaticFrame(member.image, member.rect, SHOWCASE_SCALE.CAST)

  return (
    <button
      type="button"
      onClick={() => onSelect(member)}
      aria-pressed={member.motion === null ? undefined : isSelected}
      aria-label={member.motion === null ? member.name : fillTemplate(SHOWCASE_COPY.CAST_LISTEN, { name: member.name })}
      className={`group flex flex-col items-center gap-1.5 rounded p-2 hover:bg-hover ${isSelected ? 'bg-hover' : ''} ${FOCUS_RING.BASE}`}
    >
      <canvas ref={frame.canvasRef} width={frame.widthPx} height={frame.heightPx} aria-hidden className="image-pixelated" />
      <span className="text-2xs text-muted">{member.name}</span>
    </button>
  )
}
