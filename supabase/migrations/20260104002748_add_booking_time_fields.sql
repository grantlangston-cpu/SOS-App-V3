/*
  # Add Time Range and User Fields to Bookings Table

  ## Overview
  This migration adds the necessary fields to support partial bookings within availability blocks.
  The bookings table already exists but needs additional fields to track time ranges and user ownership.

  ## Changes to `bookings` Table
  
  ### New Columns
  - `user_id` (uuid, foreign key) - Reference to the user who made the booking
  - `start_time` (time) - Start time of this booking within the availability block
  - `end_time` (time) - End time of this booking within the availability block
  - `booked_by` (text) - Alias for booker_name for consistency
  - `booked_by_phone` (text) - Alias for booker_phone for consistency

  ## Security Updates
  
  ### RLS Policies for `bookings`
  - All authenticated users can view bookings (to see what's available)
  - All authenticated users can create bookings
  - Office holders can delete individual bookings for their own offices
  - Users who made a booking can delete their own bookings

  ## Indexes
  - user_id for finding bookings made by a specific user
  - Combined index on (availability_block_id, start_time, end_time) for overlap detection

  ## Notes
  - Existing bookings without time ranges will need to be handled by application logic
  - Times are stored without timezone information (consistent with availability_blocks)
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE bookings ADD COLUMN user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'start_time'
  ) THEN
    ALTER TABLE bookings ADD COLUMN start_time time;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'end_time'
  ) THEN
    ALTER TABLE bookings ADD COLUMN end_time time;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'booked_by'
  ) THEN
    ALTER TABLE bookings ADD COLUMN booked_by text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'booked_by_phone'
  ) THEN
    ALTER TABLE bookings ADD COLUMN booked_by_phone text;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS bookings_user_id_idx ON bookings(user_id);
CREATE INDEX IF NOT EXISTS bookings_time_range_idx ON bookings(availability_block_id, start_time, end_time);

DROP POLICY IF EXISTS "Authenticated users can view all bookings" ON bookings;
DROP POLICY IF EXISTS "Authenticated users can create bookings" ON bookings;
DROP POLICY IF EXISTS "Users can delete their own bookings" ON bookings;
DROP POLICY IF EXISTS "Office holders can delete bookings for their offices" ON bookings;

CREATE POLICY "Authenticated users can view all bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create bookings"
  ON bookings FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can delete their own bookings"
  ON bookings FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Office holders can delete bookings for their offices"
  ON bookings FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM availability_blocks ab
      JOIN offices o ON ab.office_id = o.id
      WHERE ab.id = availability_block_id
      AND o.user_id = auth.uid()
    )
  );
