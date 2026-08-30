import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, MapPin, CalendarDays, Building2, Users } from "lucide-react";
import api from "@/lib/api";
import { StatusBadge, fmtDate } from "@/components/shared";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import RegistrationsTab from "@/components/trip/RegistrationsTab";
import RoomingTab from "@/components/trip/RoomingTab";
import TransportTab from "@/components/trip/TransportTab";
import DocsVisaTab from "@/components/trip/DocsVisaTab";

export default function TripDetail() {
  const { id } = useParams();
  const [trip, setTrip] = useState(null);

  useEffect(() => {
    api.get(`/trips/${id}`).then((r) => setTrip(r.data)).catch(() => {});
  }, [id]);

  if (!trip) return <div className="py-20 text-center text-slate-400" data-testid="trip-detail-loading">Loading trip…</div>;

  return (
    <div data-testid="trip-detail-page">
      <Link to="/trips" data-testid="back-to-trips-link" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to trips
      </Link>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-6 mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <StatusBadge status={trip.TripType} testid="trip-detail-type" />
              <StatusBadge status={trip.Status} testid="trip-detail-status" />
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight" data-testid="trip-detail-name">{trip.TripName}</h1>
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {trip.Destination}, {trip.Country}</span>
              <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {fmtDate(trip.StartDate)} → {fmtDate(trip.EndDate)}</span>
              <span className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" /> {trip.CompanyName || "No travel company"}</span>
              <span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> Rooms of {trip.RoomCapacity} · Coach seats {trip.CoachCapacity}</span>
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="registrations">
        <TabsList data-testid="trip-detail-tabs" className="flex-wrap h-auto">
          <TabsTrigger value="registrations" data-testid="tab-registrations">Registrations</TabsTrigger>
          <TabsTrigger value="rooming" data-testid="tab-rooming">Rooming</TabsTrigger>
          <TabsTrigger value="transport" data-testid="tab-transport">Transport & Staff</TabsTrigger>
          <TabsTrigger value="docs" data-testid="tab-docs-visa">{trip.TripType === "International" ? "Docs & Visa" : "Documents"}</TabsTrigger>
        </TabsList>
        <TabsContent value="registrations" className="mt-5"><RegistrationsTab trip={trip} /></TabsContent>
        <TabsContent value="rooming" className="mt-5"><RoomingTab trip={trip} /></TabsContent>
        <TabsContent value="transport" className="mt-5"><TransportTab trip={trip} /></TabsContent>
        <TabsContent value="docs" className="mt-5"><DocsVisaTab trip={trip} /></TabsContent>
      </Tabs>
    </div>
  );
}
