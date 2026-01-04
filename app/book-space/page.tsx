"use client"

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/lib/auth-context';
import { supabase, type AvailabilityBlock, type Booking, type AvailableSegment } from '@/lib/supabase';
import { Calendar, Clock, MapPin, Filter } from 'lucide-react';
import {
  calculateAvailableSegments,
  formatTimeShort,
  canBookTimeRange,
  getEndTimeOptions,
  parseTime,
  calculateDuration
} from '@/lib/time-segments';
import { toast } from 'sonner';

type AvailabilityWithOfficeAndBookings = AvailabilityBlock & {
  offices: {
    name: string;
    address: string;
  };
  bookings: Booking[];
};

type SegmentWithOffice = AvailableSegment & {
  officeName: string;
  address: string;
  availabilityBlock: AvailabilityWithOfficeAndBookings;
};

export default function BookSpacePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [availableSegments, setAvailableSegments] = useState<SegmentWithOffice[]>([]);
  const [filteredSegments, setFilteredSegments] = useState<SegmentWithOffice[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState('');
  const [bookingDialog, setBookingDialog] = useState<{
    open: boolean;
    segment: SegmentWithOffice | null;
  }>({ open: false, segment: null });
  const [bookingInfo, setBookingInfo] = useState({
    name: '',
    phone: '',
    startTime: '',
    endTime: '',
  });

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      loadAvailableSegments();
      loadUserProfile();
    }
  }, [user]);

  useEffect(() => {
    filterSegments();
  }, [selectedDate, availableSegments]);

  const loadUserProfile = async () => {
    try {
      const { data } = await supabase
        .from('user_profiles')
        .select('first_name, last_name, phone_number')
        .eq('id', user?.id || '')
        .maybeSingle();

      if (data) {
        const fullName = [data.first_name, data.last_name].filter(Boolean).join(' ');
        setBookingInfo(prev => ({
          ...prev,
          name: fullName || '',
          phone: data.phone_number || '',
        }));
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    }
  };

  const loadAvailableSegments = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('availability_blocks')
        .select('*, offices(name, address), bookings(*)')
        .gte('date', today)
        .order('date')
        .order('start_time');

      if (error) throw error;

      const blocksWithOffices = (data as unknown as AvailabilityWithOfficeAndBookings[]) || [];

      const segments: SegmentWithOffice[] = [];
      for (const block of blocksWithOffices) {
        const availableSegs = calculateAvailableSegments(block, block.bookings || []);
        for (const seg of availableSegs) {
          segments.push({
            ...seg,
            officeName: block.offices.name,
            address: block.offices.address,
            availabilityBlock: block
          });
        }
      }

      setAvailableSegments(segments);
      setFilteredSegments(segments);
    } catch (error) {
      console.error('Error loading available segments:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterSegments = () => {
    if (!selectedDate) {
      setFilteredSegments(availableSegments);
    } else {
      setFilteredSegments(availableSegments.filter(seg => seg.date === selectedDate));
    }
  };

  const formatDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const handleBookSegment = (segment: SegmentWithOffice) => {
    setBookingDialog({ open: true, segment });
    setBookingInfo(prev => ({
      ...prev,
      startTime: segment.startTime,
      endTime: '',
    }));
  };

  const confirmBooking = async () => {
    if (!bookingDialog.segment) return;

    if (!bookingInfo.name.trim() || !bookingInfo.phone.trim()) {
      toast.error('Please provide your name and phone number');
      return;
    }

    if (!bookingInfo.startTime || !bookingInfo.endTime) {
      toast.error('Please select both start and end times');
      return;
    }

    const duration = calculateDuration(bookingInfo.startTime, bookingInfo.endTime);
    if (duration < 15) {
      toast.error('Minimum booking duration is 15 minutes');
      return;
    }
    if (duration > 120) {
      toast.error('Maximum booking duration is 2 hours');
      return;
    }

    const canBook = canBookTimeRange(
      bookingInfo.startTime,
      bookingInfo.endTime,
      bookingDialog.segment.availabilityBlock,
      bookingDialog.segment.availabilityBlock.bookings || []
    );

    if (!canBook) {
      toast.error('The selected time range is not available. Please choose a different time.');
      return;
    }

    try {
      const { error } = await supabase
        .from('bookings')
        .insert({
          availability_block_id: bookingDialog.segment.availabilityBlockId,
          user_id: user?.id,
          start_time: bookingInfo.startTime,
          end_time: bookingInfo.endTime,
          booked_by: bookingInfo.name,
          booked_by_phone: bookingInfo.phone,
        });

      if (error) throw error;

      const firstName = bookingInfo.name.split(' ')[0];
      const lastName = bookingInfo.name.split(' ').slice(1).join(' ');

      await supabase
        .from('user_profiles')
        .upsert({
          id: user?.id,
          first_name: firstName || bookingInfo.name,
          last_name: lastName || null,
          phone_number: bookingInfo.phone,
          updated_at: new Date().toISOString(),
        });

      await loadAvailableSegments();
      setBookingDialog({ open: false, segment: null });
      setBookingInfo(prev => ({ ...prev, startTime: '', endTime: '' }));
      toast.success('Booking confirmed! The office holder will be notified.');
    } catch (error) {
      console.error('Error booking slot:', error);
      toast.error('Failed to book slot. Please try again.');
    }
  };

  const getStartTimeOptions = (segment: SegmentWithOffice): string[] => {
    const segmentStart = parseTime(segment.startTime);
    const segmentEnd = parseTime(segment.endTime);
    const options: string[] = [];

    for (let minutes = segmentStart; minutes <= segmentEnd - 15; minutes += 15) {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      options.push(`${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:00`);
    }

    return options;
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

  const groupedSegments = filteredSegments.reduce((acc, segment) => {
    if (!acc[segment.date]) {
      acc[segment.date] = [];
    }
    acc[segment.date].push(segment);
    return acc;
  }, {} as Record<string, SegmentWithOffice[]>);

  const endTimeOptions = bookingDialog.segment && bookingInfo.startTime
    ? getEndTimeOptions(bookingInfo.startTime, bookingDialog.segment.endTime)
    : [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <Navigation />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">
            Book Office Space
          </h1>
          <p className="text-slate-600">
            Browse and reserve available office time slots (15 min - 2 hours)
          </p>
        </div>

        <Card className="p-6 border-2 border-[#0033A0] shadow-lg mb-6">
          <div className="flex items-center gap-3 mb-4">
            <Filter className="w-5 h-5 text-[#0033A0]" />
            <h2 className="text-lg font-semibold text-[#0033A0]">Filter by Date</h2>
          </div>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label htmlFor="filterDate" className="text-slate-700 mb-2 block">
                Select Date
              </Label>
              <Input
                id="filterDate"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="border-2 border-slate-300 focus:border-[#0033A0]"
              />
            </div>
            {selectedDate && (
              <Button
                onClick={() => setSelectedDate('')}
                variant="outline"
                className="border-2 border-slate-300"
              >
                Clear Filter
              </Button>
            )}
          </div>
        </Card>

        {Object.keys(groupedSegments).length === 0 ? (
          <Card className="p-12 text-center border-2 border-slate-200">
            <Calendar className="w-16 h-16 mx-auto mb-4 text-slate-400" />
            <h3 className="text-xl font-semibold text-slate-900 mb-2">
              No Available Time Slots
            </h3>
            <p className="text-slate-600">
              {selectedDate
                ? 'No time slots available for the selected date. Try a different date.'
                : 'There are no available time slots at the moment. Check back later!'}
            </p>
          </Card>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedSegments).map(([date, segments]) => (
              <Card key={date} className="p-6 border-2 border-slate-200 shadow-lg">
                <div className="flex items-center gap-3 mb-4 pb-4 border-b-2 border-slate-200">
                  <div className="w-12 h-12 bg-[#0033A0] rounded-lg flex items-center justify-center">
                    <Calendar className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-slate-900">
                      {formatDate(date)}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {segments.length} available time {segments.length === 1 ? 'slot' : 'slots'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {segments.map((segment, idx) => (
                    <div
                      key={`${segment.availabilityBlockId}-${idx}`}
                      className="p-4 bg-gradient-to-r from-blue-50 to-amber-50 rounded-lg border-2 border-slate-200"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-[#FFB81C] rounded-lg flex items-center justify-center">
                            <MapPin className="w-5 h-5 text-[#0033A0]" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {segment.officeName}
                            </p>
                            <p className="text-sm text-slate-600">
                              Room Address: {segment.address}
                            </p>
                          </div>
                        </div>
                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                          Available
                        </Badge>
                      </div>
                      <div className="space-y-2 mb-4">
                        <div className="flex items-center gap-2 text-slate-700">
                          <Clock className="w-4 h-4" />
                          <span className="font-medium">
                            {formatTimeShort(segment.startTime)} - {formatTimeShort(segment.endTime)}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 ml-6">
                          {segment.durationMinutes} minutes available
                        </p>
                      </div>
                      <Button
                        onClick={() => handleBookSegment(segment)}
                        className="w-full bg-[#0033A0] hover:bg-[#0044BB]"
                      >
                        Book This Time
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={bookingDialog.open}
        onOpenChange={(open) => !open && setBookingDialog({ open: false, segment: null })}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md bg-white border-2 border-[#0033A0]">
          <DialogHeader>
            <DialogTitle className="text-[#0033A0] text-xl font-bold">
              Book Time Slot
            </DialogTitle>
            <DialogDescription className="text-slate-700">
              Select your booking time (15 min - 2 hours) and provide contact info.
            </DialogDescription>
          </DialogHeader>

          {bookingDialog.segment && (
            <div className="space-y-4 py-4">
              <div className="p-4 bg-blue-50 rounded-lg border border-[#0033A0]">
                <p className="font-semibold text-slate-900 mb-1">
                  {bookingDialog.segment.officeName}
                </p>
                <p className="text-sm text-slate-600 mb-2">
                  Room Address: {bookingDialog.segment.address}
                </p>
                <p className="text-sm text-slate-700">
                  <span className="font-medium">{formatDate(bookingDialog.segment.date)}</span>
                  <br />
                  Available: {formatTimeShort(bookingDialog.segment.startTime)} - {formatTimeShort(bookingDialog.segment.endTime)}
                  <br />
                  <span className="text-xs text-slate-600">
                    ({bookingDialog.segment.durationMinutes} minutes)
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="bookingStartTime" className="text-slate-700 text-sm">
                    Start Time
                  </Label>
                  <Select
                    value={bookingInfo.startTime}
                    onValueChange={(val) => {
                      setBookingInfo({ ...bookingInfo, startTime: val, endTime: '' });
                    }}
                  >
                    <SelectTrigger className="border-2 border-slate-300 focus:border-[#0033A0]">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {getStartTimeOptions(bookingDialog.segment).map((time) => (
                        <SelectItem key={time} value={time}>
                          {formatTimeShort(time)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bookingEndTime" className="text-slate-700 text-sm">
                    End Time
                  </Label>
                  <Select
                    value={bookingInfo.endTime}
                    onValueChange={(val) => setBookingInfo({ ...bookingInfo, endTime: val })}
                    disabled={!bookingInfo.startTime}
                  >
                    <SelectTrigger className="border-2 border-slate-300 focus:border-[#0033A0]">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {endTimeOptions.map((time) => (
                        <SelectItem key={time} value={time}>
                          {formatTimeShort(time)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {bookingInfo.startTime && bookingInfo.endTime && (
                <div className="p-3 bg-amber-50 rounded border border-[#FFB81C]">
                  <p className="text-sm text-slate-700">
                    <span className="font-medium">Duration: </span>
                    {calculateDuration(bookingInfo.startTime, bookingInfo.endTime)} minutes
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="bookingName" className="text-slate-700">
                  Your Name
                </Label>
                <Input
                  id="bookingName"
                  value={bookingInfo.name}
                  onChange={(e) => setBookingInfo({ ...bookingInfo, name: e.target.value })}
                  placeholder="Enter your full name"
                  className="border-2 border-slate-300 focus:border-[#0033A0]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bookingPhone" className="text-slate-700">
                  Phone Number
                </Label>
                <Input
                  id="bookingPhone"
                  value={bookingInfo.phone}
                  onChange={(e) => setBookingInfo({ ...bookingInfo, phone: e.target.value })}
                  placeholder="(555) 123-4567"
                  className="border-2 border-slate-300 focus:border-[#0033A0]"
                />
              </div>
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => setBookingDialog({ open: false, segment: null })}
              className="w-full sm:w-auto border-2 border-slate-300"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmBooking}
              className="w-full sm:w-auto bg-[#0033A0] hover:bg-[#0044BB]"
            >
              Confirm Booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
