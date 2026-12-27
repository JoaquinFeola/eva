// What EVA measures on each `session.measure`, for the band above the prompt.
export type Window = { percent: number; resetsAt?: string }

export type Meters = {
  // Tokens of the last request and the limit it is measured against.
  contextTokens?: number
  contextLimit: number
  fiveHour?: Window
  week?: Window
  // Prompt cache: whether it is warm, when it expires (clock ms) and how much a re-read costs.
  cache?: { isWarm: boolean; expiresAt?: number; recacheTokens?: number }
  // When it was read (ms), to work out the time left to each reset.
  at: number
}

// What EVA's character shows: idle or waiting for an answer, a turn running, something failed, a turn just finished.
export type Mood = 'waiting' | 'working' | 'tangled' | 'done'

declare module 'claude-code' {
  interface PluginState {
    eva: { meters: Meters | null; mood: Mood }
  }
}
