import { useEffect, useState } from 'react'

const PLAY_STEP_MS = 450

/** Steps the forecast hour forward while playing, wrapping from the last hour back to 0. */
export function usePlayback(hour: number, hours: number, onHourChange: (hour: number) => void) {
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => onHourChange((hour + 1) % (hours + 1)), PLAY_STEP_MS)
    return () => window.clearInterval(id)
  }, [playing, hour, hours, onHourChange])

  return { playing, toggle: () => setPlaying((p) => !p), stop: () => setPlaying(false) }
}
