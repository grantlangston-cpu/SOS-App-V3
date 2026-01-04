import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Calendar, Clock, MapPin, Users } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
        <div className="text-center mb-12 sm:mb-16">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 mb-3 sm:mb-4 px-2">
            ShareOfficeSpace
          </h1>
          <p className="text-base sm:text-lg lg:text-xl text-slate-600 max-w-2xl mx-auto px-4">
            Flexible office space sharing made simple. Book available desks and manage your workspace efficiently.
          </p>
          <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center px-4">
            <Link href="/signup" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto text-base sm:text-lg px-8 h-12 sm:h-auto">
                Sign Up
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto text-base sm:text-lg px-8 h-12 sm:h-auto">
                Log In
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8 mt-12 sm:mt-16">
          <div className="bg-white p-5 sm:p-6 rounded-lg shadow-sm border border-slate-200">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
              <Calendar className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2">
              Easy Scheduling
            </h3>
            <p className="text-sm sm:text-base text-slate-600">
              Block out your available time in 15-minute increments
            </p>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-lg shadow-sm border border-slate-200">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
              <Clock className="w-6 h-6 text-green-600" />
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2">
              Flexible Duration
            </h3>
            <p className="text-sm sm:text-base text-slate-600">
              Set availability blocks up to 2 hours at a time
            </p>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-lg shadow-sm border border-slate-200">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
              <MapPin className="w-6 h-6 text-purple-600" />
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2">
              Multiple Locations
            </h3>
            <p className="text-sm sm:text-base text-slate-600">
              Manage availability across different office spaces
            </p>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-lg shadow-sm border border-slate-200">
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
              <Users className="w-6 h-6 text-orange-600" />
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2">
              SMS Notifications
            </h3>
            <p className="text-sm sm:text-base text-slate-600">
              Get notified when your space is booked
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
