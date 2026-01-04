/*
  # Create User Profiles Table

  ## Overview
  This migration creates a user profiles table to store additional user information
  beyond what Supabase Auth provides. This allows users to store their name and phone
  number for booking purposes.

  ## New Tables
  
  ### `user_profiles`
  Stores additional profile information for users.
  - `id` (uuid, primary key) - References auth.users(id)
  - `full_name` (text, nullable) - User's full name for bookings
  - `phone_number` (text, nullable) - User's phone number for SMS notifications
  - `created_at` (timestamptz) - Timestamp when profile was created
  - `updated_at` (timestamptz) - Timestamp when profile was last updated

  ## Security
  
  ### RLS Policies for `user_profiles`
  - Users can view their own profile
  - Users can insert their own profile
  - Users can update their own profile
  - Users cannot delete profiles (handled by cascade from auth.users)

  ## Notes
  - Profile is linked to auth.users via foreign key with CASCADE delete
  - Phone numbers are stored as text to preserve formatting
  - Names and phone numbers are optional to allow gradual profile completion
*/

CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  phone_number text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS user_profiles_id_idx ON user_profiles(id);

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
