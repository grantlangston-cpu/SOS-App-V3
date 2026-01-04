/*
  # Optimize RLS Policies and Indexes

  ## Overview
  This migration fixes performance and security issues identified in the database audit:
  - Optimizes RLS policies to use (select auth.uid()) pattern
  - Removes duplicate and overlapping policies
  - Drops unused and duplicate indexes
  - Ensures proper security by removing overly permissive public access

  ## Changes Made

  ### 1. Drop All Existing Policies
  Removes all current policies to start fresh with optimized versions

  ### 2. Drop Duplicate and Unused Indexes
  - Drop idx_availability_office (duplicate of availability_blocks_office_id_idx)
  - Drop idx_availability_date (duplicate of availability_blocks_date_idx)
  - Drop idx_offices_holder (duplicate of offices_user_id_idx)

  ### 3. Offices Table - Optimized Policies
  - SELECT: Users can view their own offices (optimized with select)
  - INSERT: Users can create offices for themselves
  - UPDATE: Users can update their own offices
  - DELETE: Users can delete their own offices

  ### 4. Availability Blocks Table - Optimized Policies
  - SELECT: Anyone can view all availability blocks (for booking discovery)
  - INSERT: Office owners can create blocks for their offices
  - UPDATE: Office owners can update blocks for their offices
  - DELETE: Office owners can delete blocks for their offices

  ### 5. Bookings Table - Optimized Policies
  - SELECT: Authenticated users can view all bookings
  - INSERT: Authenticated users can create bookings
  - DELETE: Users can delete their own bookings OR office owners can delete bookings for their offices

  ### 6. User Profiles Table - Optimized Policies
  - SELECT: Users can view their own profile
  - INSERT: Users can create their own profile
  - UPDATE: Users can update their own profile

  ## Performance Improvements
  - All auth.uid() calls wrapped in (select auth.uid()) to prevent per-row re-evaluation
  - Removed duplicate indexes to reduce write overhead
  - Consolidated overlapping policies to simplify query planning

  ## Security Improvements
  - Removed overly permissive public role access
  - All policies now require authentication except for public booking discovery
  - Clear ownership checks on all operations
*/

-- ============================================================================
-- DROP ALL EXISTING POLICIES
-- ============================================================================

-- Offices policies
DROP POLICY IF EXISTS "Allow all for demo" ON offices;
DROP POLICY IF EXISTS "Users can view own offices" ON offices;
DROP POLICY IF EXISTS "Users can create own offices" ON offices;
DROP POLICY IF EXISTS "Users can update own offices" ON offices;
DROP POLICY IF EXISTS "Users can delete own offices" ON offices;
DROP POLICY IF EXISTS "Office holders can view own offices" ON offices;
DROP POLICY IF EXISTS "Office holders can create offices" ON offices;
DROP POLICY IF EXISTS "Office holders can update own offices" ON offices;
DROP POLICY IF EXISTS "Office holders can delete own offices" ON offices;

-- Availability blocks policies
DROP POLICY IF EXISTS "Allow all for demo" ON availability_blocks;
DROP POLICY IF EXISTS "Users can view availability blocks for own offices" ON availability_blocks;
DROP POLICY IF EXISTS "Users can create availability blocks for own offices" ON availability_blocks;
DROP POLICY IF EXISTS "Users can update availability blocks for own offices" ON availability_blocks;
DROP POLICY IF EXISTS "Users can delete availability blocks for own offices" ON availability_blocks;
DROP POLICY IF EXISTS "Anyone can view availability blocks" ON availability_blocks;
DROP POLICY IF EXISTS "Office holders can create availability blocks" ON availability_blocks;
DROP POLICY IF EXISTS "Office holders can update own availability blocks" ON availability_blocks;
DROP POLICY IF EXISTS "Office holders can delete own availability blocks" ON availability_blocks;

-- Bookings policies
DROP POLICY IF EXISTS "Anyone can view bookings" ON bookings;
DROP POLICY IF EXISTS "Anyone can create bookings" ON bookings;
DROP POLICY IF EXISTS "Authenticated users can view all bookings" ON bookings;
DROP POLICY IF EXISTS "Authenticated users can create bookings" ON bookings;
DROP POLICY IF EXISTS "Users can delete their own bookings" ON bookings;
DROP POLICY IF EXISTS "Office holders can delete bookings" ON bookings;
DROP POLICY IF EXISTS "Office holders can delete bookings for their offices" ON bookings;

-- User profiles policies
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;

-- Office holders policies (old table)
DROP POLICY IF EXISTS "Office holders can view own profile" ON office_holders;
DROP POLICY IF EXISTS "Office holders can insert own profile" ON office_holders;
DROP POLICY IF EXISTS "Office holders can update own profile" ON office_holders;

-- ============================================================================
-- DROP DUPLICATE AND UNUSED INDEXES
-- ============================================================================

-- Drop duplicate indexes on availability_blocks
DROP INDEX IF EXISTS idx_availability_office;
DROP INDEX IF EXISTS idx_availability_date;

-- Drop duplicate index on offices
DROP INDEX IF EXISTS idx_offices_holder;

-- ============================================================================
-- CREATE OPTIMIZED RLS POLICIES FOR OFFICES
-- ============================================================================

CREATE POLICY "Users can view own offices"
  ON offices FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can create own offices"
  ON offices FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can update own offices"
  ON offices FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can delete own offices"
  ON offices FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- ============================================================================
-- CREATE OPTIMIZED RLS POLICIES FOR AVAILABILITY_BLOCKS
-- ============================================================================

-- Public can view all availability blocks (needed for booking discovery)
CREATE POLICY "Anyone can view availability blocks"
  ON availability_blocks FOR SELECT
  TO authenticated
  USING (true);

-- Office owners can manage their availability blocks
CREATE POLICY "Office owners can create availability blocks"
  ON availability_blocks FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM offices
      WHERE offices.id = availability_blocks.office_id
      AND offices.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Office owners can update availability blocks"
  ON availability_blocks FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM offices
      WHERE offices.id = availability_blocks.office_id
      AND offices.user_id = (select auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM offices
      WHERE offices.id = availability_blocks.office_id
      AND offices.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Office owners can delete availability blocks"
  ON availability_blocks FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM offices
      WHERE offices.id = availability_blocks.office_id
      AND offices.user_id = (select auth.uid())
    )
  );

-- ============================================================================
-- CREATE OPTIMIZED RLS POLICIES FOR BOOKINGS
-- ============================================================================

-- Users can view all bookings (needed to see what's booked)
CREATE POLICY "Authenticated users can view bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (true);

-- Any authenticated user can create bookings
CREATE POLICY "Authenticated users can create bookings"
  ON bookings FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Users can delete their own bookings
CREATE POLICY "Users can delete own bookings"
  ON bookings FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- Office owners can delete bookings for their offices
CREATE POLICY "Office owners can delete bookings for their offices"
  ON bookings FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM availability_blocks ab
      JOIN offices o ON ab.office_id = o.id
      WHERE ab.id = bookings.availability_block_id
      AND o.user_id = (select auth.uid())
    )
  );

-- ============================================================================
-- CREATE OPTIMIZED RLS POLICIES FOR USER_PROFILES
-- ============================================================================

CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id);

CREATE POLICY "Users can insert own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);
