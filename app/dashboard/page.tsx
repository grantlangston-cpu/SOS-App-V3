"use client"

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/lib/auth-context';
import { handleText } from '@/lib/sms-utils';
import { supabase, type Office, type AvailabilityBlock, type UserProfile, type Booking } from '@/lib/supabase';
import { Calendar, Clock, MapPin, Users, Plus, BookOpen, Building2, Phone, X, Pencil, Trash2 } from 'lucide-react';
import { formatTimeShort, calculateDuration } from '@/lib/time-segments';

type AvailabilityWithOfficeAndBookings = AvailabilityBlock & {
  offices: {
    name: string;
    address: string;
  };
  bookings: Booking[];
};

type BookingWithDetails = Booking & {
  availability_blocks: {
    date: string;
    start_time: string;
    end_time: string;
    offices: {
      name: string;
      address: string;
    };
  };
};

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [offices, setOffices] = useState<Office[]>([]);
  const [upcomingAvailability, setUpcomingAvailability] = useState<AvailabilityWithOfficeAndBookings[]>([]);
  const [userBookings, setUserBookings] = useState<BookingWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelDialog, setCancelDialog] = useState<{
    open: boolean;
    booking: Booking | null;
    bookerName?: string;
    bookerPhone?: string;
  } | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    office: Office | null;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user]);

  const loadDashboardData = async () => {
    try {
      const { data: profileData } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user?.id || '')
        .maybeSingle();

      setUserProfile(profileData);

      const { data: officesData } = await supabase
        .from('offices')
        .select('*')
        .eq('user_id', user?.id || '');

      setOffices(officesData || []);

      if (profileData?.user_role === 'office_holder') {
        const { data: availabilityData } = await supabase
          .from('availability_blocks')
          .select('*, offices(name, address), bookings(*)')
          .in('office_id', (officesData || []).map(o => o.id))
          .gte('date', new Date().toISOString().split('T')[0])
          .order('date')
          .order('start_time')
          .limit(10);

        const availWithBookings = availabilityData?.filter(block =>
          block.bookings && block.bookings.length > 0
        );

        setUpcomingAvailability((availWithBookings as unknown as AvailabilityWithOfficeAndBookings[]) || []);
      } else {
        const { data: bookingsData } = await supabase
          .from('bookings')
          .select('*, availability_blocks(date, start_time, end_time, offices(name, address))')
          .eq('user_id', user?.id || '')
          .gte('availability_blocks.date', new Date().toISOString().split('T')[0])
          .order('created_at', { ascending: false })
          .limit(10);

        setUserBookings((bookingsData as unknown as BookingWithDetails[]) || []);
      }
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handleCancelBooking = (booking: Booking) => {
    setCancelDialog({
      open: true,
      booking,
      bookerName: booking.booked_by,
      bookerPhone: booking.booked_by_phone,
    });
  };

  const confirmCancelBooking = async () => {
    if (!cancelDialog?.booking) return;

    try {
      const { error } = await supabase
        .from('bookings')
        .delete()
        .eq('id', cancelDialog.booking.id);

      if (error) throw error;

      if (cancelDialog.bookerPhone) {
        handleText(cancelDialog.bookerPhone);
      }

      await loadDashboardData();
      setCancelDialog(null);
      alert('Booking cancelled successfully. The booker has been notified.');
    } catch (error) {
      console.error('Error cancelling booking:', error);
      alert('Failed to cancel booking. Please try again.');
    }
  };

  const handleEditOffice = (officeId: string) => {
    router.push(`/setup-office?id=${officeId}`);
  };

  const handleDeleteOffice = (office: Office) => {
    setDeleteDialog({
      open: true,
      office,
    });
  };

  const confirmDeleteOffice = async () => {
    if (!deleteDialog?.office) return;

    try {
      const { error } = await supabase
        .from('offices')
        .delete()
        .eq('id', deleteDialog.office.id);

      if (error) throw error;

      if (deleteDialog.office.photo_url) {
        const photoPath = deleteDialog.office.photo_url.split('/').pop();
        if (photoPath) {
          await supabase.storage.from('office-photos').remove([photoPath]);
        }
      }

      await loadDashboardData();
      setDeleteDialog(null);
      alert('Office deleted successfully.');
    } catch (error) {
      console.error('Error deleting office:', error);
      alert('Failed to delete office. Please try again.');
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

  if (!user || !userProfile) {
    return null;
  }

  const isOfficeHolder = userProfile.user_role === 'office_holder';

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <Navigation />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">
            Welcome back{userProfile.first_name ? `, ${userProfile.first_name}` : ''}!
          </h1>
          <p className="text-slate-600">
            {isOfficeHolder
              ? 'Manage your office spaces and view bookings'
              : 'Find and book available office spaces'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {isOfficeHolder ? (
            <>
              <Card className="p-6 border-2 border-[#0033A0] shadow-lg">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold text-[#0033A0]">My Offices</h2>
                  <Badge className="bg-[#FFB81C] text-[#0033A0] hover:bg-[#FFB81C]/90">
                    {offices.length} {offices.length === 1 ? 'Office' : 'Offices'}
                  </Badge>
                </div>
                <div className="space-y-3">
                  {offices.length === 0 ? (
                    <div className="text-center py-8 text-slate-600">
                      <Building2 className="w-12 h-12 mx-auto mb-3 text-slate-400" />
                      <p className="font-medium">No offices yet</p>
                      <p className="text-sm mt-1">Create your first office to get started</p>
                    </div>
                  ) : (
                    offices.map((office) => (
                      <div
                        key={office.id}
                        className="p-4 bg-gradient-to-r from-blue-50 to-amber-50 rounded-lg border border-slate-200"
                      >
                        <div className="flex items-start gap-3 mb-3">
                          <div className="w-10 h-10 bg-[#0033A0] rounded-lg flex items-center justify-center flex-shrink-0">
                            <MapPin className="w-5 h-5 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-slate-900">{office.name}</p>
                            <p className="text-sm text-slate-600">Room Address: {office.address}</p>
                            <div className="flex gap-2 mt-1 flex-wrap">
                              {office.capacity && (
                                <span className="text-xs text-slate-500">{office.capacity} people</span>
                              )}
                              {office.has_table && (
                                <span className="text-xs text-slate-500">Table</span>
                              )}
                              {office.has_phone && (
                                <span className="text-xs text-slate-500">Phone</span>
                              )}
                              {office.is_private && (
                                <span className="text-xs text-slate-500">Private</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            onClick={() => handleEditOffice(office.id)}
                            variant="outline"
                            size="sm"
                            className="flex-1 border-2 border-[#0033A0] text-[#0033A0] hover:bg-blue-50 gap-2"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </Button>
                          <Button
                            onClick={() => handleDeleteOffice(office)}
                            variant="outline"
                            size="sm"
                            className="flex-1 border-2 border-red-600 text-red-600 hover:bg-red-50 gap-2"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                {offices.length === 0 ? (
                  <Button
                    onClick={() => router.push('/setup-office')}
                    className="w-full mt-4 bg-[#0033A0] hover:bg-[#0044BB] gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Create Your First Office
                  </Button>
                ) : (
                  <div className="flex gap-2 mt-4">
                    <Button
                      onClick={() => router.push('/share-space')}
                      className="flex-1 bg-[#0033A0] hover:bg-[#0044BB] gap-2"
                    >
                      <Calendar className="w-4 h-4" />
                      Manage Availability
                    </Button>
                    <Button
                      onClick={() => router.push('/setup-office')}
                      variant="outline"
                      className="gap-2 border-2 border-[#0033A0] text-[#0033A0] hover:bg-slate-50"
                    >
                      <Plus className="w-4 h-4" />
                      Add Office
                    </Button>
                  </div>
                )}
              </Card>

              <Card className="p-6 border-2 border-[#FFB81C] shadow-lg">
                <h2 className="text-xl font-semibold text-[#0033A0] mb-4">Upcoming Bookings</h2>
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {upcomingAvailability.length === 0 ? (
                    <div className="text-center py-8 text-slate-600">
                      <Clock className="w-12 h-12 mx-auto mb-3 text-slate-400" />
                      <p className="font-medium">No upcoming bookings</p>
                      <p className="text-sm mt-1">Bookings for your shared spaces will appear here</p>
                    </div>
                  ) : (
                    upcomingAvailability.map((avail) => (
                      <div
                        key={avail.id}
                        className="p-4 bg-white rounded-lg border-2 border-slate-200"
                      >
                        <div className="mb-3 pb-3 border-b border-slate-200">
                          <p className="font-semibold text-slate-900">{avail.offices.name}</p>
                          <p className="text-sm text-slate-600">
                            {formatDate(avail.date)} • {formatTimeShort(avail.start_time)} - {formatTimeShort(avail.end_time)}
                          </p>
                        </div>
                        <div className="space-y-2">
                          {avail.bookings.map((booking) => (
                            <div
                              key={booking.id}
                              className="flex items-center justify-between p-3 bg-blue-50 rounded border border-blue-200"
                            >
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <Clock className="w-4 h-4 text-slate-600" />
                                  <span className="text-sm font-medium text-slate-900">
                                    {formatTimeShort(booking.start_time)} - {formatTimeShort(booking.end_time)}
                                  </span>
                                  <span className="text-xs text-slate-500">
                                    ({calculateDuration(booking.start_time, booking.end_time)} min)
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center gap-2">
                                  <span className="text-sm text-slate-600">{booking.booked_by}</span>
                                  {booking.booked_by_phone && (
                                    <Button
                                      onClick={() => handleText(booking.booked_by_phone)}
                                      variant="link"
                                      className="h-auto p-0 text-[#0033A0] hover:text-[#0044BB] gap-1 font-bold text-xs"
                                    >
                                      <Phone className="w-3 h-3" />
                                      TEXT
                                    </Button>
                                  )}
                                </div>
                              </div>
                              <Button
                                onClick={() => handleCancelBooking(booking)}
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </>
          ) : (
            <>
              <Card className="p-6 border-2 border-[#0033A0] shadow-lg">
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <BookOpen className="w-8 h-8 text-[#0033A0]" />
                  </div>
                  <h2 className="text-2xl font-semibold text-slate-900 mb-2">
                    Book Office Space
                  </h2>
                  <p className="text-slate-600 mb-6">
                    Browse available time slots and reserve office space for your needs
                  </p>
                  <Button
                    onClick={() => router.push('/book-space')}
                    size="lg"
                    className="bg-[#0033A0] hover:bg-[#0044BB] gap-2"
                  >
                    <BookOpen className="w-5 h-5" />
                    Browse Available Spaces
                  </Button>
                </div>
              </Card>

              <Card className="p-6 border-2 border-[#FFB81C] shadow-lg">
                <h2 className="text-xl font-semibold text-[#0033A0] mb-4">Your Bookings</h2>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {userBookings.length === 0 ? (
                    <div className="text-center py-8 text-slate-600">
                      <Clock className="w-12 h-12 mx-auto mb-3 text-slate-400" />
                      <p className="font-medium">No bookings yet</p>
                      <p className="text-sm mt-1">Browse available spaces to make your first booking</p>
                    </div>
                  ) : (
                    userBookings.map((booking) => (
                      <div
                        key={booking.id}
                        className="p-4 bg-white rounded-lg border-2 border-slate-200"
                      >
                        <div className="space-y-2">
                          <div>
                            <p className="font-semibold text-slate-900">
                              {booking.availability_blocks.offices.name}
                            </p>
                            <p className="text-sm text-slate-600">
                              Room Address: {booking.availability_blocks.offices.address}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {formatDate(booking.availability_blocks.date)}
                            </p>
                            <div className="flex items-center gap-2 text-sm text-slate-600">
                              <Clock className="w-4 h-4" />
                              <span>
                                {formatTimeShort(booking.start_time)} - {formatTimeShort(booking.end_time)}
                              </span>
                              <span className="text-xs text-slate-500">
                                ({calculateDuration(booking.start_time, booking.end_time)} min)
                              </span>
                            </div>
                          </div>
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                            Confirmed
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="p-6 bg-white border border-slate-200">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-3">
              <Calendar className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              Flexible Scheduling
            </h3>
            <p className="text-sm text-slate-600">
              15-minute increments, up to 2-hour bookings
            </p>
          </Card>

          <Card className="p-6 bg-white border border-slate-200">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-3">
              <Clock className="w-6 h-6 text-green-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              Real-time Updates
            </h3>
            <p className="text-sm text-slate-600">
              Instant booking confirmations and notifications
            </p>
          </Card>

          <Card className="p-6 bg-white border border-slate-200">
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-3">
              <MapPin className="w-6 h-6 text-orange-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              Multiple Locations
            </h3>
            <p className="text-sm text-slate-600">
              Manage and book across different offices
            </p>
          </Card>

          <Card className="p-6 bg-white border border-slate-200">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-3">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              Easy Communication
            </h3>
            <p className="text-sm text-slate-600">
              Direct messaging via your phone's SMS app
            </p>
          </Card>
        </div>
      </div>

      <Dialog open={cancelDialog?.open || false} onOpenChange={(open) => !open && setCancelDialog(null)}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md bg-white border-2 border-[#0033A0]">
          <DialogHeader>
            <DialogTitle className="text-[#0033A0] text-xl font-bold">Cancel Booking?</DialogTitle>
            <DialogDescription className="text-slate-700">
              Are you sure you want to cancel this booking for {cancelDialog?.bookerName}?
              {cancelDialog?.bookerPhone && ' They will be notified via SMS.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => setCancelDialog(null)}
              className="w-full sm:w-auto border-2 border-slate-300"
            >
              Keep Booking
            </Button>
            <Button
              onClick={confirmCancelBooking}
              className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white"
            >
              Cancel Booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialog?.open || false} onOpenChange={(open) => !open && setDeleteDialog(null)}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md bg-white border-2 border-red-600">
          <DialogHeader>
            <DialogTitle className="text-red-600 text-xl font-bold">Delete Office?</DialogTitle>
            <DialogDescription className="text-slate-700">
              Are you sure you want to permanently delete "{deleteDialog?.office?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => setDeleteDialog(null)}
              className="w-full sm:w-auto border-2 border-slate-300"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmDeleteOffice}
              className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white"
            >
              Delete Office
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
