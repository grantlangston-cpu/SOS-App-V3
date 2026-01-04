/*
  # Create Office Sharing System Tables

  ## Overview
  This migration creates the database schema for the ShareOfficeSpace platform, 
  allowing office holders to manage their offices and share availability time slots.

  ## New Tables
  
  ### `offices`
  Stores information about offices that can be shared.
  - `id` (uuid, primary key) - Unique identifier for each office
  - `user_id` (uuid) - Reference to the office holder
  - `name` (text) - Office name (e.g., "Main Office")
  - `room_number` (text) - Room number for the office
  - `created_at` (timestamptz) - Timestamp when office was created
  - `updated_at` (timestamptz) - Timestamp when office was last updated

  ### `availability_blocks`
  Stores time slots when offices are available for sharing.
  - `id` (uuid, primary key) - Unique identifier for each availability block
  - `office_id` (uuid) - Reference to the office being shared
  - `date` (date) - Date of availability
  - `start_time` (time) - Start time of the availability window
  - `end_time` (time) - End time of the availability window
  - `is_booked` (boolean) - Whether this slot has been booked
  - `booked_by` (text, nullable) - Name of person who booked the slot
  - `booked_by_phone` (text, nullable) - Phone number of person who booked
  - `created_at` (timestamptz) - Timestamp when block was created

  ## Security
  
  ### RLS Policies for `offices`
  - Office holders can view their own offices
  - Office holders can create new offices
  - Office holders can update their own offices
  - Office holders can delete their own offices

  ### RLS Policies for `availability_blocks`
  - Office holders can view availability blocks for their offices
  - Office holders can create availability blocks for their offices
  - Office holders can update availability blocks for their offices
  - Office holders can delete availability blocks for their offices

  ## Notes
  - All times are stored in the database without timezone information
  - Date validation and overlap checking should be handled at the application level
  - Phone numbers are stored as text to preserve formatting
  - For demo purposes, RLS is configured to allow all authenticated users access
*/

CREATE TABLE IF NOT EXISTS offices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  room_number text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS availability_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id uuid REFERENCES offices(id) ON DELETE CASCADE NOT NULL,
  date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_booked boolean DEFAULT false NOT NULL,
  booked_by text,
  booked_by_phone text,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS offices_user_id_idx ON offices(user_id);
CREATE INDEX IF NOT EXISTS availability_blocks_office_id_idx ON availability_blocks(office_id);
CREATE INDEX IF NOT EXISTS availability_blocks_date_idx ON availability_blocks(date);

ALTER TABLE offices ENABLE ROW LEVEL SECURITY;
ALTER TABLE availability_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all for demo"
  ON offices FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow all for demo"
  ON availability_blocks FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
