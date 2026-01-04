'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/lib/auth-context';
import { supabase, type UserProfile, type Office } from '@/lib/supabase';
import { Camera, Upload } from 'lucide-react';
import { handleText } from '@/lib/sms-utils';

export default function SetupOfficePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const officeId = searchParams.get('id');
  const isEditMode = !!officeId;

  const { user, loading: authLoading } = useAuth();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [existingOffice, setExistingOffice] = useState<Office | null>(null);
  const [confirmDialog, setConfirmDialog] = useState(false);
  const [notificationDialog, setNotificationDialog] = useState<{
    open: boolean;
    bookings: any[];
    changes: string[];
  }>({ open: false, bookings: [], changes: [] });

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    capacity: 1,
    hasTable: false,
    hasPhone: false,
    isPrivate: false,
  });

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      loadUserProfile();
    }
  }, [user]);

  useEffect(() => {
    if (user && isEditMode && officeId) {
      loadExistingOffice();
    }
  }, [user, isEditMode, officeId]);

  const loadUserProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user?.id || '')
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setUserProfile(data);
        if (data.user_role !== 'office_holder') {
          router.push('/dashboard');
        }
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadExistingOffice = async () => {
    try {
      const { data, error } = await supabase
        .from('offices')
        .select('*')
        .eq('id', officeId!)
        .eq('user_id', user?.id || '')
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setExistingOffice(data);
        setFormData({
          name: data.name,
          address: data.address || '',
          capacity: data.capacity,
          hasTable: data.has_table,
          hasPhone: data.has_phone,
          isPrivate: data.is_private,
        });
        if (data.photo_url) {
          setPhotoPreview(data.photo_url);
        }
      } else {
        setError('Office not found or you do not have permission to edit it.');
      }
    } catch (error) {
      console.error('Error loading office:', error);
      setError('Failed to load office data.');
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Photo size must be less than 5MB');
        return;
      }
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      setError(null);
    }
  };

  const uploadPhoto = async (): Promise<string | null> => {
    if (!photoFile) return null;

    const fileExt = photoFile.name.split('.').pop();
    const fileName = `${user?.id}-${Date.now()}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('office-photos')
      .upload(filePath, photoFile);

    if (uploadError) {
      console.error('Upload error:', uploadError);
      throw uploadError;
    }

    const { data: urlData } = supabase.storage
      .from('office-photos')
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmDialog(true);
  };

  const detectMeaningfulChanges = (): string[] => {
    if (!existingOffice) return [];

    const changes: string[] = [];

    if (existingOffice.has_table !== formData.hasTable) {
      changes.push(formData.hasTable ? 'Table added' : 'Table removed');
    }
    if (existingOffice.has_phone !== formData.hasPhone) {
      changes.push(formData.hasPhone ? 'Phone added' : 'Phone removed');
    }
    if (existingOffice.is_private !== formData.isPrivate) {
      changes.push(formData.isPrivate ? 'Now private' : 'No longer private');
    }
    if (existingOffice.capacity !== formData.capacity) {
      changes.push(`Capacity changed from ${existingOffice.capacity} to ${formData.capacity}`);
    }

    return changes;
  };

  const confirmSubmit = async () => {
    setConfirmDialog(false);
    setSubmitting(true);
    setError(null);

    try {
      let photoUrl = existingOffice?.photo_url || null;

      if (photoFile) {
        if (existingOffice?.photo_url && !existingOffice.photo_url.includes('http')) {
          const oldPhotoPath = existingOffice.photo_url.split('/').pop();
          if (oldPhotoPath) {
            await supabase.storage.from('office-photos').remove([oldPhotoPath]);
          }
        }
        photoUrl = await uploadPhoto();
      }

      if (isEditMode && officeId) {
        const changes = detectMeaningfulChanges();

        const { error: updateError } = await supabase
          .from('offices')
          .update({
            name: formData.name,
            address: formData.address,
            capacity: formData.capacity,
            has_table: formData.hasTable,
            has_phone: formData.hasPhone,
            is_private: formData.isPrivate,
            photo_url: photoUrl,
            updated_at: new Date().toISOString(),
          })
          .eq('id', officeId);

        if (updateError) throw updateError;

        if (changes.length > 0) {
          const { data: futureBookings } = await supabase
            .from('bookings')
            .select(`
              id,
              booked_by,
              booked_by_phone,
              availability_blocks (
                date,
                start_time,
                end_time,
                office_id
              )
            `)
            .gte('availability_blocks.date', new Date().toISOString().split('T')[0]);

          const relevantBookings = futureBookings?.filter(
            (booking: any) => booking.availability_blocks?.office_id === officeId
          ) || [];

          if (relevantBookings.length > 0) {
            setNotificationDialog({
              open: true,
              bookings: relevantBookings,
              changes,
            });
            setSubmitting(false);
            return;
          }
        }

        router.push('/dashboard');
      } else {
        const { error: insertError } = await supabase.from('offices').insert({
          user_id: user?.id,
          name: formData.name,
          address: formData.address,
          capacity: formData.capacity,
          has_table: formData.hasTable,
          has_phone: formData.hasPhone,
          is_private: formData.isPrivate,
          photo_url: photoUrl,
        });

        if (insertError) throw insertError;

        router.push('/dashboard');
      }
    } catch (error: any) {
      console.error('Error saving office:', error);
      setError(error.message || 'Failed to save office. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNotifyBookers = () => {
    const uniquePhones = Array.from(
      new Set(
        notificationDialog.bookings
          .map((b: any) => b.booked_by_phone)
          .filter((p: string | null) => p)
      )
    );

    if (uniquePhones.length > 0) {
      const message = 'There has been a change in the details of this office. Please review your booking and make changes if needed.';
      uniquePhones.forEach((phone: any) => {
        handleText(phone, message);
      });
    }

    setNotificationDialog({ open: false, bookings: [], changes: [] });
    router.push('/dashboard');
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

  if (!user || !userProfile) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <Navigation />

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">
            {isEditMode ? 'Edit Office' : 'Set Up Office'}
          </h1>
          <p className="text-slate-600">
            {isEditMode
              ? 'Update your office details'
              : 'Add your office details to start sharing space'}
          </p>
        </div>

        <Card className="p-6 border-2 border-[#0033A0] shadow-lg">
          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-[#0033A0] font-semibold">
                Office Name
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="Main Office"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                disabled={submitting}
                className="h-12 border-2 border-gray-300 focus:border-[#0033A0]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="address" className="text-[#0033A0] font-semibold">
                Address
              </Label>
              <Input
                id="address"
                type="text"
                placeholder="Room 123 or 456 Main St"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                required
                disabled={submitting}
                className="h-12 border-2 border-gray-300 focus:border-[#0033A0]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="capacity" className="text-[#0033A0] font-semibold">
                Capacity
              </Label>
              <Input
                id="capacity"
                type="number"
                min="1"
                placeholder="4"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) || 1 })}
                required
                disabled={submitting}
                className="h-12 border-2 border-gray-300 focus:border-[#0033A0]"
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 border-2 border-gray-200 rounded-lg hover:border-[#0033A0] transition-colors">
                <Label htmlFor="hasTable" className="text-[#0033A0] font-semibold cursor-pointer">
                  Table: Y/N
                </Label>
                <Switch
                  id="hasTable"
                  checked={formData.hasTable}
                  onCheckedChange={(checked) => setFormData({ ...formData, hasTable: checked })}
                  disabled={submitting}
                />
              </div>

              <div className="flex items-center justify-between p-4 border-2 border-gray-200 rounded-lg hover:border-[#0033A0] transition-colors">
                <Label htmlFor="hasPhone" className="text-[#0033A0] font-semibold cursor-pointer">
                  Phone: Y/N
                </Label>
                <Switch
                  id="hasPhone"
                  checked={formData.hasPhone}
                  onCheckedChange={(checked) => setFormData({ ...formData, hasPhone: checked })}
                  disabled={submitting}
                />
              </div>

              <div className="flex items-center justify-between p-4 border-2 border-gray-200 rounded-lg hover:border-[#0033A0] transition-colors">
                <Label htmlFor="isPrivate" className="text-[#0033A0] font-semibold cursor-pointer">
                  Private: Y/N
                </Label>
                <Switch
                  id="isPrivate"
                  checked={formData.isPrivate}
                  onCheckedChange={(checked) => setFormData({ ...formData, isPrivate: checked })}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[#0033A0] font-semibold">Photo</Label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 hover:border-[#0033A0] transition-colors">
                {photoPreview ? (
                  <div className="relative">
                    <img
                      src={photoPreview}
                      alt="Office preview"
                      className="w-full h-64 object-cover rounded-lg"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="absolute top-2 right-2 bg-white"
                      onClick={() => {
                        setPhotoFile(null);
                        setPhotoPreview(null);
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                ) : (
                  <label htmlFor="photo" className="flex flex-col items-center justify-center cursor-pointer">
                    <div className="w-24 h-24 bg-[#0033A0] rounded-lg flex items-center justify-center mb-4">
                      <Camera className="w-12 h-12 text-white" />
                    </div>
                    <p className="text-[#0033A0] font-semibold mb-2">Upload Photo</p>
                    <p className="text-sm text-gray-500">Click to select or drag and drop</p>
                    <p className="text-xs text-gray-400 mt-1">Max size: 5MB</p>
                    <input
                      id="photo"
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="hidden"
                      disabled={submitting}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="flex gap-4">
              {isEditMode && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push('/dashboard')}
                  disabled={submitting}
                  className="flex-1 h-12 border-2 border-slate-300 text-slate-700 font-semibold text-lg"
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                disabled={submitting}
                className={`h-12 bg-[#0033A0] hover:bg-[#0044BB] text-white font-semibold text-lg ${isEditMode ? 'flex-1' : 'w-full'}`}
              >
                {submitting
                  ? isEditMode
                    ? 'Saving Changes...'
                    : 'Creating Office...'
                  : isEditMode
                  ? 'Save Changes'
                  : 'Submit'}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <Dialog open={confirmDialog} onOpenChange={setConfirmDialog}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md bg-white border-2 border-[#0033A0]">
          <DialogHeader>
            <DialogTitle className="text-[#0033A0] text-xl font-bold">
              {isEditMode ? 'Save Changes?' : 'Create Office?'}
            </DialogTitle>
            <DialogDescription className="text-slate-700">
              {isEditMode
                ? 'Are you sure you want to save these changes to your office?'
                : 'Are you sure you want to create this office?'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => setConfirmDialog(false)}
              className="w-full sm:w-auto border-2 border-slate-300"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmSubmit}
              className="w-full sm:w-auto bg-[#0033A0] hover:bg-[#0044BB] text-white"
            >
              {isEditMode ? 'Save Changes' : 'Create Office'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={notificationDialog.open} onOpenChange={(open) => !open && setNotificationDialog({ open: false, bookings: [], changes: [] })}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md bg-white border-2 border-[#FFB81C]">
          <DialogHeader>
            <DialogTitle className="text-[#0033A0] text-xl font-bold">
              Notify Affected Bookers
            </DialogTitle>
            <DialogDescription className="text-slate-700">
              <div className="space-y-2">
                <p className="font-semibold">Changes made:</p>
                <ul className="list-disc pl-5 space-y-1">
                  {notificationDialog.changes.map((change, idx) => (
                    <li key={idx}>{change}</li>
                  ))}
                </ul>
                <p className="mt-4">
                  {notificationDialog.bookings.length} booking{notificationDialog.bookings.length !== 1 ? 's' : ''} will be affected.
                  Would you like to notify the bookers?
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setNotificationDialog({ open: false, bookings: [], changes: [] });
                router.push('/dashboard');
              }}
              className="w-full sm:w-auto border-2 border-slate-300"
            >
              Skip Notifications
            </Button>
            <Button
              onClick={handleNotifyBookers}
              className="w-full sm:w-auto bg-[#0033A0] hover:bg-[#0044BB] text-white"
            >
              Notify Bookers
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
