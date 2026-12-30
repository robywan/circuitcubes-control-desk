// docs/research/battery-cube-protocol.md: Stall power not measured on a real motor.
export const STALL_POWER = 55

export const channels = ['A', 'B', 'C'] as const

export type Channel = (typeof channels)[number]

export interface Settings {
  channels: Record<Channel, { driven: boolean; inverted: boolean }>
  minPower: number
  maxPower: number
  inertia: number
  brake: number
  remoteSide: 'left' | 'right'
}

export const defaultSettings: Settings = {
  channels: {
    A: { driven: true, inverted: false },
    B: { driven: false, inverted: false },
    C: { driven: false, inverted: false },
  },
  minPower: 80,
  maxPower: 255,
  inertia: 2,
  brake: 1,
  remoteSide: 'left',
}

export function validPower(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= STALL_POWER && value <= 255
  )
}

export function validInertia(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 10 && Number.isInteger(value * 2)
}

function validBrake(value: unknown): value is number {
  return validInertia(value) && value >= 0.5
}

export function loadSettings(raw: string | null): Settings {
  let data: Partial<Settings> = {}

  try {
    const parsed: unknown = JSON.parse(raw ?? '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
      data = parsed as Partial<Settings>
  } catch {}

  const minPower = validPower(data.minPower) ? data.minPower : defaultSettings.minPower
  const maxPower = validPower(data.maxPower) ? data.maxPower : defaultSettings.maxPower

  const loadChannel = (channel: Channel) => ({
    driven: data.channels?.[channel]?.driven === true,
    inverted: data.channels?.[channel]?.inverted === true,
  })
  const loadedChannels = { A: loadChannel('A'), B: loadChannel('B'), C: loadChannel('C') }
  if (!channels.some((channel) => loadedChannels[channel].driven)) {
    for (const channel of channels)
      loadedChannels[channel] = { ...defaultSettings.channels[channel] }
  }

  return {
    channels: loadedChannels,
    minPower: minPower <= maxPower ? minPower : defaultSettings.minPower,
    maxPower: minPower <= maxPower ? maxPower : defaultSettings.maxPower,
    inertia: validInertia(data.inertia) ? data.inertia : defaultSettings.inertia,
    brake: validBrake(data.brake) ? data.brake : defaultSettings.brake,
    remoteSide:
      data.remoteSide === 'left' || data.remoteSide === 'right'
        ? data.remoteSide
        : defaultSettings.remoteSide,
  }
}
