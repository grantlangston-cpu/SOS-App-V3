"use client"

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { User, Phone, Mail, Save, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    userRole: '',
    title: '',
  });

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    try {
      const { data } = await supabase
        .from('user_profiles')
        .select('first_name, last_name, phone_number, user_role, title')
        .eq('id', user?.id || '')
        .maybeSingle();

      if (data) {
        setProfile({
          firstName: data.first_name || '',
          lastName: data.last_name || '',
          phoneNumber: data.phone_number || '',
          userRole: data.user_role || '',
          title: data.title || '',
        });
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      setError('Failed to load profile. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;

    setSaving(true);
    setSuccess(false);
    setError('');

    try {
      const { error } = await supabase
        .from('user_profiles')
        .upsert({
          id: user.id,
          first_name: profile.firstName,
          last_name: profile.lastName,
          phone_number: profile.phoneNumber,
          user_role: profile.userRole,
          title: profile.title,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (error: any) {
      console.error('Error saving profile:', error);
      setError(error.message || 'Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <Navigation />
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0033A0] mx-auto"></div>
            <p className="mt-4 text-[#0033A0] font-semibold">Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <Navigation />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">
            Profile Settings
          </h1>
          <p className="text-slate-600">
            Manage your account information and preferences
          </p>
        </div>

        {success && (
          <Alert className="mb-6 bg-green-50 border-green-200">
            <AlertCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Profile updated successfully!
            </AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert className="mb-6 bg-red-50 border-red-200">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              {error}
            </AlertDescription>
          </Alert>
        )}

        <Card className="p-6 sm:p-8 border-2 border-[#0033A0] shadow-lg mb-6">
          <div className="flex items-center gap-3 mb-6 pb-6 border-b-2 border-slate-200">
            <div className="w-12 h-12 bg-[#0033A0] rounded-full flex items-center justify-center">
              <User className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Account Information
              </h2>
              <p className="text-sm text-slate-600">
                Update your personal details
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-slate-700 flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                value={user.email || ''}
                disabled
                className="border-2 border-slate-300 bg-slate-50"
              />
              <p className="text-sm text-slate-500">
                Your email address cannot be changed
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="firstName" className="text-slate-700 flex items-center gap-2">
                  <User className="w-4 h-4" />
                  First Name
                </Label>
                <Input
                  id="firstName"
                  value={profile.firstName}
                  onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                  placeholder="Enter your first name"
                  className="border-2 border-slate-300 focus:border-[#0033A0]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="lastName" className="text-slate-700 flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Last Name
                </Label>
                <Input
                  id="lastName"
                  value={profile.lastName}
                  onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                  placeholder="Enter your last name"
                  className="border-2 border-slate-300 focus:border-[#0033A0]"
                />
              </div>
            </div>
            <p className="text-sm text-slate-500">
              Your name will be shown when you book office spaces
            </p>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber" className="text-slate-700 flex items-center gap-2">
                <Phone className="w-4 h-4" />
                Phone Number
              </Label>
              <Input
                id="phoneNumber"
                value={profile.phoneNumber}
                onChange={(e) => setProfile({ ...profile, phoneNumber: e.target.value })}
                placeholder="(555) 123-4567"
                className="border-2 border-slate-300 focus:border-[#0033A0]"
              />
              <p className="text-sm text-slate-500">
                Office holders will use this to contact you about bookings
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t-2 border-slate-200">
            <Button
              onClick={handleSave}
              disabled={saving}
              className="w-full sm:w-auto bg-[#0033A0] hover:bg-[#0044BB] gap-2"
            >
              {saving ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        </Card>

        <Card className="p-6 sm:p-8 border-2 border-slate-200 shadow-lg">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-slate-600" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                About Your Profile
              </h2>
            </div>
          </div>
          <div className="space-y-3 text-sm text-slate-600">
            <p>
              Your profile information is used to identify you when booking office spaces.
              Office holders will be able to see your name and phone number for bookings you make.
            </p>
            <p>
              Make sure to keep your phone number up to date so office holders can reach you
              about your bookings. Communication happens via your device's native messaging app.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
