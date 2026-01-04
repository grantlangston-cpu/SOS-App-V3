import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type UserProfile = {
  id: string
  first_name: string | null
  last_name: string | null
  title: string | null
  phone_number: string | null
  user_role: 'office_holder' | 'office_user'
  created_at: string
  updated_at: string
}

export type Office = {
  id: string
  user_id: string
  name: string
  room_number: string | null
  address: string | null
  capacity: number
  has_table: boolean
  has_phone: boolean
  is_private: boolean
  photo_url: string | null
  created_at: string
  updated_at: string
}

export type AvailabilityBlock = {
  id: string
  office_id: string
  date: string
  start_time: string
  end_time: string
  is_booked: boolean
  booked_by: string | null
  booked_by_phone: string | null
  created_at: string
}

export type Booking = {
  id: string
  availability_block_id: string
  user_id: string
  start_time: string
  end_time: string
  booked_by: string
  booked_by_phone: string
  booker_name?: string
  booker_phone?: string
  created_at: string
}

export type AvailableSegment = {
  availabilityBlockId: string
  date: string
  startTime: string
  endTime: string
  durationMinutes: number
}

export type AvailabilityBlockWithBookings = AvailabilityBlock & {
  bookings?: Booking[]
}
