"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Navigation } from "@/components/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Plus, Phone } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { handleText } from "@/lib/sms-utils"
import { supabase, type Office, type AvailabilityBlock } from "@/lib/supabase"
import { generateTimeOptions, formatTimeShort } from "@/lib/time-segments"
import { toast } from "sonner"

export default function ShareSpacePage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [offices, setOffices] = useState<Office[]>([])
  const [selectedOffice, setSelectedOffice] = useState("")
  const [availabilityBlocks, setAvailabilityBlocks] = useState<AvailabilityBlock[]>([])
  const [loading, setLoading] = useState(true)
  const [newBlock, setNewBlock] = useState({
    date: "",
    startTime: "",
    endTime: "",
  })
  const [removeDialog, setRemoveDialog] = useState<{
    open: boolean
    blockId: string
    isBooked: boolean
    bookedBy?: string
    bookedByPhone?: string
  } | null>(null)

  const todayISO = new Date().toISOString().slice(0, 10)
  const maxISO = (() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return d.toISOString().slice(0, 10)
  })()

  // Generate time options in 15-minute increments (00:00 to 23:45)
  const allTimeOptions = generateTimeOptions(0, 23 * 60 + 45, 15)

  // Get available end time options based on selected start time
  const getAvailableEndTimes = () => {
    if (!newBlock.startTime) return []
    const [hours, minutes] = newBlock.startTime.split(':').map(Number)
    const startMinutes = hours * 60 + minutes
    // End time must be at least 15 minutes after start
    return generateTimeOptions(startMinutes + 15, 23 * 60 + 45, 15)
  }

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (user) {
      loadOffices()
    }
  }, [user])

  useEffect(() => {
    if (selectedOffice) {
      loadAvailability(selectedOffice)
    }
  }, [selectedOffice])

  const loadOffices = async () => {
    try {
      const { data, error } = await supabase
        .from("offices")
        .select("*")
        .eq("user_id", user?.id || "")
        .order("name")

      if (error) throw error

      if (data && data.length > 0) {
        setOffices(data)
        setSelectedOffice(data[0].id)
      }
    } catch (error) {
      console.error("Error loading offices:", error)
    } finally {
      setLoading(false)
    }
  }

  const loadAvailability = async (officeId: string) => {
    try {
      const { data, error } = await supabase
        .from("availability_blocks")
        .select("*")
        .eq("office_id", officeId)
        .order("date")
        .order("start_time")

      if (error) throw error
      setAvailabilityBlocks(data || [])
    } catch (error) {
      console.error("Error loading availability:", error)
    }
  }

  const formatDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split("-").map(Number)
    if (!y || !m || !d) return dateStr
    const date = new Date(y, m - 1, d)
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  }

  const handleAddBlock = async () => {
    if (!newBlock.date || !newBlock.startTime || !newBlock.endTime) {
      toast.error("Please fill in all fields (date, start time, and end time)")
      return
    }

    const toMinutes = (t: string) => {
      const [h, m] = t.split(":").map(Number)
      return h * 60 + m
    }

    const start = toMinutes(newBlock.startTime)
    const end = toMinutes(newBlock.endTime)

    if (start >= end) {
      toast.error("End time must be after start time.")
      return
    }

    const overlaps = availabilityBlocks.some((b) => {
      if (b.date !== newBlock.date) return false
      const bs = toMinutes(b.start_time)
      const be = toMinutes(b.end_time)
      return start < be && end > bs
    })

    if (overlaps) {
      toast.error("That time overlaps an existing availability slot.")
      return
    }

    try {
      const { error } = await supabase
        .from("availability_blocks")
        .insert({
          office_id: selectedOffice,
          date: newBlock.date,
          start_time: newBlock.startTime + ':00',
          end_time: newBlock.endTime + ':00',
          is_booked: false,
        })

      if (error) throw error

      await loadAvailability(selectedOffice)
      setNewBlock({ date: "", startTime: "", endTime: "" })
      toast.success("Time slot added successfully!")
    } catch (error) {
      console.error("Error adding availability block:", error)
      toast.error("Failed to add availability block. Please try again.")
    }
  }

  const handleRemoveBlock = (id: string) => {
    const block = availabilityBlocks.find((b) => b.id === id)
    if (block) {
      setRemoveDialog({
        open: true,
        blockId: id,
        isBooked: block.is_booked,
        bookedBy: block.booked_by || undefined,
        bookedByPhone: block.booked_by_phone || undefined,
      })
    }
  }

  const confirmRemove = async () => {
    if (removeDialog) {
      try {
        const { error } = await supabase
          .from("availability_blocks")
          .delete()
          .eq("id", removeDialog.blockId)

        if (error) throw error

        await loadAvailability(selectedOffice)

        if (removeDialog.isBooked && removeDialog.bookedByPhone) {
          handleText(removeDialog.bookedByPhone)
        }

        toast.success("Time slot removed successfully!")
        setRemoveDialog(null)
      } catch (error) {
        console.error("Error removing availability block:", error)
        toast.error("Failed to remove availability block. Please try again.")
      }
    }
  }

  const selectedOfficeName = offices.find((o) => o.id === selectedOffice)?.name || "Main Office"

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
    )
  }

  if (!user) {
    return null
  }

  if (offices.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <Navigation />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <Card className="p-8 text-center border-2 border-[#0033A0]">
            <h2 className="text-2xl font-bold text-slate-900 mb-4">No Offices Yet</h2>
            <p className="text-slate-600 mb-6">
              You haven't added any offices to share. Create your first office to start sharing space.
            </p>
            <Button
              onClick={() => router.push('/setup-office')}
              className="bg-[#0033A0] hover:bg-[#0044BB]"
            >
              Create Your First Office
            </Button>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <Navigation />
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-4 sm:space-y-6 lg:space-y-8">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">
            Share Office Space
          </h1>
          <p className="text-slate-600">
            Manage availability for your offices
          </p>
        </div>

        <Card className="p-4 sm:p-6 space-y-4 border-2 border-[#0033A0] shadow-lg bg-white">
          <div className="space-y-2">
            <Label className="text-[#0033A0] font-semibold text-sm sm:text-base">Select Office</Label>
            <Select value={selectedOffice} onValueChange={setSelectedOffice}>
              <SelectTrigger className="h-11 sm:h-12 border-2 border-[#0033A0] bg-white text-[#0033A0] font-medium text-sm sm:text-base">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white border-2 border-[#0033A0]">
                {offices.map((office) => (
                  <SelectItem
                    key={office.id}
                    value={office.id}
                    className="bg-white hover:bg-blue-50 focus:bg-blue-50 text-[#0033A0] font-medium"
                  >
                    {office.name} ({office.address || `Room ${office.room_number}`}) - {office.capacity} people
                    {office.has_table && ', Table'}
                    {office.has_phone && ', Phone'}
                    {office.is_private && ', Private'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Card>

        <Card className="p-4 sm:p-6 space-y-4 sm:space-y-6 border-2 border-[#FFB81C] shadow-lg bg-white">
          <div className="border-l-4 border-[#FFB81C] pl-3 sm:pl-4">
            <h2 className="text-lg sm:text-xl font-semibold text-[#0033A0]">Add Availability</h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">Create time slots of any duration (15-minute increments)</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="space-y-2">
              <Label htmlFor="date" className="text-[#0033A0] font-semibold text-sm sm:text-base">
                Date
              </Label>
              <Input
                id="date"
                type="date"
                min={todayISO}
                max={maxISO}
                value={newBlock.date}
                onChange={(e) => setNewBlock({ ...newBlock, date: e.target.value })}
                className="h-11 sm:h-12 border-2 border-gray-300 focus:border-[#0033A0] text-sm sm:text-base"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="startTime" className="text-[#0033A0] font-semibold text-sm sm:text-base">
                Start Time
              </Label>
              <Select
                value={newBlock.startTime}
                onValueChange={(value) => setNewBlock({ ...newBlock, startTime: value, endTime: "" })}
              >
                <SelectTrigger className="h-11 sm:h-12 border-2 border-gray-300 focus:border-[#0033A0] text-sm sm:text-base">
                  <SelectValue placeholder="Select start time" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {allTimeOptions.map((time) => (
                    <SelectItem key={time} value={time.slice(0, 5)}>
                      {formatTimeShort(time)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="endTime" className="text-[#0033A0] font-semibold text-sm sm:text-base">
                End Time
              </Label>
              <Select
                value={newBlock.endTime}
                onValueChange={(value) => setNewBlock({ ...newBlock, endTime: value })}
                disabled={!newBlock.startTime}
              >
                <SelectTrigger className="h-11 sm:h-12 border-2 border-gray-300 focus:border-[#0033A0] text-sm sm:text-base">
                  <SelectValue placeholder={newBlock.startTime ? "Select end time" : "Select start time first"} />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {getAvailableEndTimes().map((time) => (
                    <SelectItem key={time} value={time.slice(0, 5)}>
                      {formatTimeShort(time)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            onClick={handleAddBlock}
            className="w-full sm:w-auto gap-2 bg-[#0033A0] hover:bg-[#0044BB] text-white font-semibold px-6 sm:px-8 h-11 sm:h-12 border-2 border-[#0033A0] shadow-md text-sm sm:text-base"
          >
            <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
            Add Availability
          </Button>
        </Card>

        <Card className="p-4 sm:p-6 space-y-4 sm:space-y-6 border-2 border-[#0033A0] shadow-lg bg-white">
          <div className="bg-[#0033A0] text-white p-3 sm:p-4 -m-4 sm:-m-6 mb-0 rounded-t-lg">
            <h2 className="text-lg sm:text-xl font-semibold">Current Availability</h2>
            <p className="text-xs sm:text-sm text-blue-100 mt-1">{selectedOfficeName} - Next 7 days</p>
          </div>
          <div className="space-y-3 pt-2">
            {availabilityBlocks.length === 0 ? (
              <div className="text-center py-8 sm:py-12 text-gray-600 px-4">
                <p className="font-medium text-sm sm:text-base">No availability blocks yet.</p>
                <p className="text-xs sm:text-sm mt-1">Add time slots above to share your office space.</p>
              </div>
            ) : (
              availabilityBlocks.map((block) => (
                <div
                  key={block.id}
                  className="flex flex-col gap-3 p-3 sm:p-4 rounded-lg border-2 border-gray-200 bg-gradient-to-r from-blue-50 to-amber-50 shadow-sm"
                >
                  <div className="flex-1 space-y-1.5 sm:space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#0033A0] text-sm sm:text-base">{formatDate(block.date)}</span>
                      <span className="text-gray-700 font-medium text-sm sm:text-base">
                        {block.start_time} - {block.end_time}
                      </span>
                      {block.is_booked && (
                        <Badge className="bg-[#FFB81C] text-[#0033A0] hover:bg-[#FFB81C]/90 font-semibold border border-[#0033A0] text-xs">
                          Booked
                        </Badge>
                      )}
                    </div>
                    {block.is_booked && block.booked_by && (
                      <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-700">
                        <span className="font-medium">{block.booked_by}</span>
                        {block.booked_by_phone && (
                          <Button
                            onClick={() => handleText(block.booked_by_phone!)}
                            variant="link"
                            className="h-auto p-0 text-[#0033A0] hover:text-[#0044BB] gap-1 font-bold text-xs sm:text-sm"
                          >
                            <Phone className="w-3 h-3" />
                            TEXT
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                  <Button
                    onClick={() => handleRemoveBlock(block.id)}
                    variant="outline"
                    size="sm"
                    className="w-full sm:w-auto text-red-600 border-2 border-red-600 hover:bg-red-50 font-semibold text-sm h-10"
                  >
                    Remove
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Dialog open={removeDialog?.open || false} onOpenChange={(open) => !open && setRemoveDialog(null)}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md bg-white border-2 border-[#0033A0] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[#0033A0] text-lg sm:text-xl font-bold">Remove Time Slot?</DialogTitle>
            <DialogDescription className="text-gray-700 text-sm sm:text-base">
              {removeDialog?.isBooked
                ? `This slot is currently booked by ${removeDialog.bookedBy}. Confirming will open a text message to notify them of the cancellation.`
                : "Are you sure you want to remove this availability slot?"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-3">
            <Button
              variant="outline"
              onClick={() => setRemoveDialog(null)}
              className="w-full sm:w-auto border-2 border-gray-300 font-semibold h-11 text-sm sm:text-base"
            >
              Keep Slot
            </Button>
            <Button
              onClick={confirmRemove}
              className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold border-2 border-red-600 h-11 text-sm sm:text-base"
            >
              {removeDialog?.isBooked ? "Remove & Notify" : "Remove Slot"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
