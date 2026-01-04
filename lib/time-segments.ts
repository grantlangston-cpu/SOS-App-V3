import { AvailabilityBlock, Booking, AvailableSegment } from './supabase'

export interface TimeRange {
  startTime: string
  endTime: string
}

export function parseTime(timeString: string): number {
  const [hours, minutes] = timeString.split(':').map(Number)
  return hours * 60 + minutes
}

export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:00`
}

export function formatTimeShort(timeString: string): string {
  const [hours, minutes] = timeString.split(':')
  const hour = parseInt(hours)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
  return `${displayHour}:${minutes} ${ampm}`
}

export function calculateDuration(startTime: string, endTime: string): number {
  return parseTime(endTime) - parseTime(startTime)
}

export function isValidTimeRange(startTime: string, endTime: string, minMinutes: number = 15, maxMinutes: number = 120): boolean {
  const duration = calculateDuration(startTime, endTime)
  return duration >= minMinutes && duration <= maxMinutes
}

export function doTimesOverlap(range1: TimeRange, range2: TimeRange): boolean {
  const start1 = parseTime(range1.startTime)
  const end1 = parseTime(range1.endTime)
  const start2 = parseTime(range2.startTime)
  const end2 = parseTime(range2.endTime)

  return start1 < end2 && start2 < end1
}

export function calculateAvailableSegments(
  block: AvailabilityBlock,
  bookings: Booking[]
): AvailableSegment[] {
  const blockStart = parseTime(block.start_time)
  const blockEnd = parseTime(block.end_time)

  if (bookings.length === 0) {
    const duration = blockEnd - blockStart
    if (duration < 15) return []

    return [{
      availabilityBlockId: block.id,
      date: block.date,
      startTime: block.start_time,
      endTime: block.end_time,
      durationMinutes: duration
    }]
  }

  const sortedBookings = [...bookings].sort((a, b) =>
    parseTime(a.start_time) - parseTime(b.start_time)
  )

  const segments: AvailableSegment[] = []
  let currentStart = blockStart

  for (const booking of sortedBookings) {
    const bookingStart = parseTime(booking.start_time)
    const bookingEnd = parseTime(booking.end_time)

    if (currentStart < bookingStart) {
      const duration = bookingStart - currentStart
      if (duration >= 15) {
        segments.push({
          availabilityBlockId: block.id,
          date: block.date,
          startTime: formatTime(currentStart),
          endTime: formatTime(bookingStart),
          durationMinutes: duration
        })
      }
    }

    currentStart = Math.max(currentStart, bookingEnd)
  }

  if (currentStart < blockEnd) {
    const duration = blockEnd - currentStart
    if (duration >= 15) {
      segments.push({
        availabilityBlockId: block.id,
        date: block.date,
        startTime: formatTime(currentStart),
        endTime: formatTime(blockEnd),
        durationMinutes: duration
      })
    }
  }

  return segments
}

export function canBookTimeRange(
  requestedStart: string,
  requestedEnd: string,
  block: AvailabilityBlock,
  bookings: Booking[]
): boolean {
  const reqStart = parseTime(requestedStart)
  const reqEnd = parseTime(requestedEnd)
  const blockStart = parseTime(block.start_time)
  const blockEnd = parseTime(block.end_time)

  if (reqStart < blockStart || reqEnd > blockEnd) {
    return false
  }

  if (!isValidTimeRange(requestedStart, requestedEnd, 15, 120)) {
    return false
  }

  for (const booking of bookings) {
    if (doTimesOverlap(
      { startTime: requestedStart, endTime: requestedEnd },
      { startTime: booking.start_time, endTime: booking.end_time }
    )) {
      return false
    }
  }

  return true
}

export function generateTimeOptions(
  startMinutes: number,
  endMinutes: number,
  interval: number = 15
): string[] {
  const options: string[] = []
  for (let minutes = startMinutes; minutes <= endMinutes; minutes += interval) {
    options.push(formatTime(minutes))
  }
  return options
}

export function getBookingTimeOptions(segment: AvailableSegment): {
  startOptions: string[]
  endOptions: string[]
} {
  const segmentStart = parseTime(segment.startTime)
  const segmentEnd = parseTime(segment.endTime)

  const startOptions = generateTimeOptions(segmentStart, segmentEnd - 15, 15)

  const endOptions: string[] = []

  return { startOptions, endOptions }
}

export function getEndTimeOptions(
  startTime: string,
  segmentEndTime: string
): string[] {
  const start = parseTime(startTime)
  const segmentEnd = parseTime(segmentEndTime)

  const minEnd = start + 15
  const maxEnd = Math.min(start + 120, segmentEnd)

  if (maxEnd < minEnd) return []

  return generateTimeOptions(minEnd, maxEnd, 15)
}
