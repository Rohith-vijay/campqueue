export const STATUS_LABELS = {
  waiting: 'Waiting',
  in_consultation: 'In consultation',
  completed: 'Completed',
  skipped: 'Skipped',
  upcoming: 'Upcoming',
  active: 'Active',
}

export function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatTime(value) {
  if (!value) return ''
  return new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

// Short department code for printed/announced tokens, e.g. "General Medicine" -> "GM-4".
export function tokenLabel(department, number) {
  const code = department
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 3)
  return `${code}-${number}`
}
