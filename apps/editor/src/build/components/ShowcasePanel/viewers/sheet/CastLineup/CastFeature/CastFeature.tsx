import { useMotionLoop } from '../../../../useMotionLoop.hook'
import { SHOWCASE_SCALE } from '@/constants/showcase-layout'
import type { CastMember } from '../useCastLineup.hook'
import type { AnimatedSheetSpec } from '@/build/types/studio-assets.types'

interface CastFeatureProps {
  member: CastMember
  sheet: AnimatedSheetSpec
  isActive: boolean
}

/** The tapped item, big, going through its own frames (still on its first frame with reduced motion). */
export function CastFeature({ member, sheet, isActive }: CastFeatureProps) {
  const loop = useMotionLoop({ image: member.image, sheet, motion: member.motion ?? '', scale: SHOWCASE_SCALE.CAST_FEATURE, isActive })

  return (
    <div className="flex flex-col items-center gap-2 rounded-sm border border-line-strong bg-sunken px-4 py-6">
      <canvas ref={loop.canvasRef} width={loop.widthPx} height={loop.heightPx} role="img" aria-label={member.name} className="image-pixelated max-w-full transition-transform duration-200 ease-out-strong motion-reduce:transition-none" />
      <p className="text-ui font-semibold text-ink">{member.name}</p>
    </div>
  )
}
