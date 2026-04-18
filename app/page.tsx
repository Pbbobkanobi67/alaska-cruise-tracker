"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Download, RefreshCw, Trash2, Upload, Anchor, BarChart3, Bell, Ship, FileJson, Compass } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

/* ─── Constants ─── */

const STORAGE_KEY = "alaska-cruise-nextjs-app-v1";

const COLORS = {
  edge: "#3b82f6",
  solstice: "#8b5cf6",
  edgeTotal: "#1d4ed8",
  solsticeTotal: "#6d28d9",
};

/* ─── Types ─── */

interface Trip {
  id: string;
  name: string;
  route: string;
  defaultCabin: string;
  cruiseFare: number;
  airfare: number;
  hotel: number;
  transfers: number;
  shipScore: number;
  itineraryScore: number;
  travelEase: number;
  cabinScore: number;
}

interface Snapshot {
  id: number;
  tripId: string;
  date: string;
  cabin: string;
  cabinCategory: string;
  cruisePrice: number;
  airfare: number;
  hotel: number;
  transfers: number;
  notes: string;
  source: string;
}

interface Alert {
  id: number;
  tripId: string;
  cabin: string;
  metric: string;
  operator: string;
  target: number;
  enabled: boolean;
  note: string;
}

interface Weights {
  cost: number;
  ease: number;
  ship: number;
  itinerary: number;
  cabin: number;
}

/* ─── Default Data ─── */

const defaultTrips: Trip[] = [
  {
    id: "edge",
    name: "Celebrity Edge",
    route: "Seattle \u2192 Seattle",
    defaultCabin: "3193",
    cruiseFare: 3500.64,
    airfare: 700,
    hotel: 250,
    transfers: 100,
    shipScore: 9.5,
    itineraryScore: 7.8,
    travelEase: 9.4,
    cabinScore: 8.4,
  },
  {
    id: "solstice",
    name: "Celebrity Solstice",
    route: "Anchorage \u2192 Vancouver",
    defaultCabin: "3120",
    cruiseFare: 3315.34,
    airfare: 1400,
    hotel: 400,
    transfers: 150,
    shipScore: 7.5,
    itineraryScore: 9.2,
    travelEase: 5.5,
    cabinScore: 7.9,
  },
];

const defaultSnapshots: Snapshot[] = [
  {
    id: 1,
    tripId: "edge",
    date: "2026-04-17",
    cabin: "3193",
    cabinCategory: "Ocean View",
    cruisePrice: 3500.64,
    airfare: 700,
    hotel: 250,
    transfers: 100,
    notes: "Aft | Deck 3 | Booking summary screenshot",
    source: "manual",
  },
  {
    id: 2,
    tripId: "solstice",
    date: "2026-04-17",
    cabin: "3120",
    cabinCategory: "Ocean View Stateroom",
    cruisePrice: 3315.34,
    airfare: 1400,
    hotel: 400,
    transfers: 150,
    notes: "Forward | Deck 3 | Booking summary screenshot",
    source: "manual",
  },
];

const defaultAlerts: Alert[] = [
  {
    id: 1,
    tripId: "solstice",
    cabin: "",
    metric: "cruisePrice",
    operator: "<=",
    target: 3200,
    enabled: true,
    note: "Solstice becomes compelling under this price",
  },
  {
    id: 2,
    tripId: "edge",
    cabin: "",
    metric: "totalTripCost",
    operator: "<=",
    target: 4600,
    enabled: true,
    note: "Strong overall value from San Diego",
  },
];

const defaultWeights: Weights = { cost: 5, ease: 5, ship: 3, itinerary: 3, cabin: 2 };

/* ─── Helpers ─── */

function calcTotal(row: Pick<Snapshot, "cruisePrice" | "airfare" | "hotel" | "transfers">) {
  return Number(row.cruisePrice || 0) + Number(row.airfare || 0) + Number(row.hotel || 0) + Number(row.transfers || 0);
}

function compareMetric(value: number, operator: string, target: number) {
  if (operator === "<=") return value <= target;
  if (operator === "<") return value < target;
  if (operator === ">=") return value >= target;
  if (operator === ">") return value > target;
  return false;
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function fmt(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

/* ─── Tiny UI Primitives ─── */

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</div>;
}

function CardHeader({ children }: { children: React.ReactNode }) {
  return <div className="px-6 pt-6 pb-2">{children}</div>;
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-lg font-semibold tracking-tight">{children}</h2>;
}

function CardContent({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`px-6 pb-6 ${className}`}>{children}</div>;
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-sm font-medium text-slate-700">{children}</label>;
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 ${props.className || ""}`}
    />
  );
}

function Select({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm shadow-sm transition-colors focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 ${props.className || ""}`}
    >
      {children}
    </select>
  );
}

/* ─── Tab definitions ─── */

const tabs = [
  { id: "summary", label: "Summary", icon: Compass },
  { id: "tracker", label: "Tracker", icon: Anchor },
  { id: "charts", label: "Charts", icon: BarChart3 },
  { id: "cabins", label: "Cabins", icon: Ship },
  { id: "alerts", label: "Alerts", icon: Bell },
  { id: "share", label: "Import / Export", icon: FileJson },
] as const;

/* ─── Main Page ─── */

export default function Page() {
  const [trips, setTrips] = useState<Trip[]>(defaultTrips);
  const [snapshots, setSnapshots] = useState<Snapshot[]>(defaultSnapshots);
  const [alerts, setAlerts] = useState<Alert[]>(defaultAlerts);
  const [weights, setWeights] = useState<Weights>(defaultWeights);
  const [status, setStatus] = useState("Ready.");
  const [jsonText, setJsonText] = useState("");
  const [activeTab, setActiveTab] = useState("summary");
  const [entry, setEntry] = useState({
    tripId: "edge",
    date: new Date().toISOString().slice(0, 10),
    cabin: "",
    cabinCategory: "",
    cruisePrice: 0,
    airfare: 0,
    hotel: 0,
    transfers: 0,
    notes: "",
    source: "manual",
  });
  const [alertForm, setAlertForm] = useState({
    tripId: "edge",
    cabin: "",
    metric: "cruisePrice",
    operator: "<=",
    target: 0,
    note: "",
  });

  /* Load from localStorage on mount */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.trips)) setTrips(parsed.trips);
      if (Array.isArray(parsed.snapshots)) setSnapshots(parsed.snapshots);
      if (Array.isArray(parsed.alerts)) setAlerts(parsed.alerts);
      if (parsed.weights) setWeights(parsed.weights);
    } catch {
      /* ignore corrupt data */
    }
  }, []);

  /* Persist to localStorage on change */
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ trips, snapshots, alerts, weights }));
  }, [trips, snapshots, alerts, weights]);

  /* ─── Derived data ─── */

  const grouped = useMemo(() => {
    return trips.map((trip) => {
      const rows = snapshots.filter((s) => s.tripId === trip.id).sort((a, b) => a.date.localeCompare(b.date));
      const latest = rows[rows.length - 1] as Snapshot | undefined;
      const chartData = rows.map((row) => ({
        date: row.date,
        cruisePrice: row.cruisePrice,
        totalTripCost: calcTotal(row),
      }));
      const cabins = [...new Set(rows.map((r) => `${r.cabin || "Unknown"} \u2022 ${r.cabinCategory || "No category"}`))];
      return { ...trip, rows, latest, chartData, cabins };
    });
  }, [trips, snapshots]);

  const scoredTrips = useMemo(() => {
    const latestRows = grouped.map((trip) => {
      const latest = trip.latest || {
        cruisePrice: trip.cruiseFare,
        airfare: trip.airfare,
        hotel: trip.hotel,
        transfers: trip.transfers,
      };
      return { ...trip, latestTotal: calcTotal(latest) };
    });
    const cheapest = Math.min(...latestRows.map((t) => t.latestTotal || 1));
    const totalWeight = weights.cost + weights.ease + weights.ship + weights.itinerary + weights.cabin;
    return latestRows
      .map((trip) => {
        const normalizedCost = (cheapest / Math.max(trip.latestTotal, 1)) * 10;
        const score = totalWeight > 0
          ? (normalizedCost * weights.cost +
              trip.travelEase * weights.ease +
              trip.shipScore * weights.ship +
              trip.itineraryScore * weights.itinerary +
              trip.cabinScore * weights.cabin) / totalWeight
          : 0;
        return { ...trip, score };
      })
      .sort((a, b) => b.score - a.score);
  }, [grouped, weights]);

  const alertResults = useMemo(() => {
    return alerts.map((alert) => {
      const matching = snapshots
        .filter((s) => s.tripId === alert.tripId)
        .filter((s) => !alert.cabin || s.cabin === alert.cabin)
        .sort((a, b) => a.date.localeCompare(b.date));
      const latest = matching[matching.length - 1] as Snapshot | undefined;
      const value = latest
        ? alert.metric === "totalTripCost"
          ? calcTotal(latest)
          : Number(latest.cruisePrice || 0)
        : null;
      const triggered = value !== null ? compareMetric(value, alert.operator, Number(alert.target || 0)) : false;
      return { ...alert, latest, value, triggered };
    });
  }, [alerts, snapshots]);

  const signals = useMemo(() => {
    const edge = grouped.find((g) => g.id === "edge")?.latest;
    const solstice = grouped.find((g) => g.id === "solstice")?.latest;
    if (!edge || !solstice) {
      return {
        pricing: "Add snapshots for both cruises to generate a recommendation.",
        timing: "Once you have multiple snapshots, timing guidance will appear here.",
      };
    }
    const edgeTotal = calcTotal(edge);
    const solsticeTotal = calcTotal(solstice);
    const spread = solsticeTotal - edgeTotal;
    let pricing = "Edge remains the easier value play from San Diego.";
    if (spread <= 300)
      pricing = "Solstice is very close in total cost. The better Alaska route may justify the extra complexity.";
    else if (spread <= 900)
      pricing = "Solstice is still pricier, but the gap is narrow enough that itinerary and cabin quality matter more.";

    const edgeRows = grouped.find((g) => g.id === "edge")?.rows || [];
    const solRows = grouped.find((g) => g.id === "solstice")?.rows || [];
    const edgeTrend =
      edgeRows.length > 1 ? calcTotal(edgeRows[edgeRows.length - 1]) - calcTotal(edgeRows[0]) : 0;
    const solTrend =
      solRows.length > 1 ? calcTotal(solRows[solRows.length - 1]) - calcTotal(solRows[0]) : 0;
    let timing = "No strong timing edge yet. Keep tracking weekly.";
    if (edgeTrend > 250) timing = "Edge total cost is rising. Locking it in sooner looks safer.";
    else if (solTrend < -250) timing = "Solstice total cost is trending down. Waiting could pay off.";
    return { pricing, timing };
  }, [grouped]);

  /* ─── Actions ─── */

  const addSnapshot = useCallback(() => {
    if (!entry.tripId || !entry.date || !entry.cruisePrice) {
      setStatus("Please fill in trip, date, and cruise price.");
      return;
    }
    const trip = trips.find((t) => t.id === entry.tripId);
    const snapshot: Snapshot = {
      id: Date.now(),
      tripId: entry.tripId,
      date: entry.date,
      cabin: entry.cabin || trip?.defaultCabin || "Unspecified",
      cabinCategory: entry.cabinCategory,
      cruisePrice: entry.cruisePrice,
      airfare: entry.airfare,
      hotel: entry.hotel,
      transfers: entry.transfers,
      notes: entry.notes,
      source: entry.source,
    };
    setSnapshots((prev) => [...prev, snapshot].sort((a, b) => a.date.localeCompare(b.date)));
    setStatus(`Snapshot added for ${trip?.name || entry.tripId}.`);
  }, [entry, trips]);

  const deleteSnapshot = useCallback((id: number) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
    setStatus("Snapshot deleted.");
  }, []);

  const addAlert = useCallback(() => {
    if (!alertForm.tripId || !alertForm.target) {
      setStatus("Please fill in trip and target value.");
      return;
    }
    setAlerts((prev) => [...prev, { id: Date.now(), ...alertForm, enabled: true }]);
    setStatus("Alert added.");
  }, [alertForm]);

  const deleteAlert = useCallback((id: number) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    setStatus("Alert deleted.");
  }, []);

  const exportAll = useCallback(() => {
    downloadJson("alaska-cruise-tracker.json", { trips, snapshots, alerts, weights });
    setStatus("JSON exported.");
  }, [trips, snapshots, alerts, weights]);

  const importAll = useCallback(() => {
    try {
      const parsed = JSON.parse(jsonText);
      if (Array.isArray(parsed.trips)) setTrips(parsed.trips);
      if (Array.isArray(parsed.snapshots)) setSnapshots(parsed.snapshots);
      if (Array.isArray(parsed.alerts)) setAlerts(parsed.alerts);
      if (parsed.weights) setWeights(parsed.weights);
      setStatus("JSON imported successfully.");
    } catch (e: unknown) {
      setStatus(`Import failed: ${e instanceof Error ? e.message : "Invalid JSON"}`);
    }
  }, [jsonText]);

  const resetAll = useCallback(() => {
    setTrips(defaultTrips);
    setSnapshots(defaultSnapshots);
    setAlerts(defaultAlerts);
    setWeights(defaultWeights);
    setStatus("Reset to defaults.");
  }, []);

  const clearLocalStorage = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    resetAll();
    setStatus("Browser storage cleared.");
  }, [resetAll]);

  /* ─── Render ─── */

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Hero */}
        <Card>
          <CardContent className="flex flex-col gap-4 pt-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                Next.js / Vercel Ready
              </div>
              <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl lg:text-5xl">
                Alaska Cruise Decision Tracker
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-slate-500">
                Compare Edge vs. Solstice, track cabins and trip totals, create price alerts, and export JSON state.
              </p>
            </div>
            <div className="shrink-0 rounded-xl bg-emerald-50 p-4 text-right">
              <div className="text-xs font-medium text-emerald-600">Current best fit</div>
              <div className="mt-1 text-2xl font-bold text-emerald-900">{scoredTrips[0]?.name}</div>
              <div className="text-sm text-emerald-700">
                Score {scoredTrips[0]?.score?.toFixed(1)} &middot; ${fmt(scoredTrips[0]?.latestTotal ?? 0)}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Weights + Share */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_0.6fr]">
          <Card>
            <CardHeader>
              <CardTitle>Decision Weights</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-x-6 gap-y-4 pt-2 md:grid-cols-5">
              {(
                [
                  ["cost", "Total cost"],
                  ["ease", "Ease of travel"],
                  ["ship", "Ship quality"],
                  ["itinerary", "Itinerary value"],
                  ["cabin", "Cabin quality"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">{label}</span>
                    <span className="font-semibold tabular-nums">{weights[key]}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={weights[key]}
                    onChange={(e) => setWeights((w) => ({ ...w, [key]: Number(e.target.value) }))}
                    className="w-full accent-slate-900"
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-2">
              <button
                className="flex w-full items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                onClick={exportAll}
              >
                <Download className="h-4 w-4" /> Export JSON
              </button>
              <button
                className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                onClick={resetAll}
              >
                <RefreshCw className="h-4 w-4" /> Reset defaults
              </button>
              <button
                className="flex w-full items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-700"
                onClick={clearLocalStorage}
              >
                <Trash2 className="h-4 w-4" /> Clear storage
              </button>
              <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">{status}</div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                activeTab === id
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* ──── Summary Tab ──── */}
        {activeTab === "summary" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Decision Signal</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-2">
                <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-amber-600">Pricing</div>
                  {signals.pricing}
                </div>
                <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-900">
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-blue-600">Timing</div>
                  {signals.timing}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Ranked Options</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-2">
                {scoredTrips.map((trip, index) => (
                  <div
                    key={trip.id}
                    className={`flex items-center justify-between rounded-xl border p-4 ${
                      index === 0 ? "border-emerald-200 bg-emerald-50/50" : "border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="font-semibold">
                        <span className="mr-1.5 text-slate-400">#{index + 1}</span>
                        {trip.name}
                      </div>
                      <div className="mt-0.5 text-sm text-slate-500">
                        {trip.route} &middot; Total ${fmt(trip.latestTotal)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold tabular-nums">{trip.score.toFixed(1)}</div>
                      <div className="text-xs text-slate-400">score</div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ──── Tracker Tab ──── */}
        {activeTab === "tracker" && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Add Snapshot</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <Label>Trip</Label>
                  <Select value={entry.tripId} onChange={(e) => setEntry({ ...entry, tripId: e.target.value })}>
                    {trips.map((trip) => (
                      <option key={trip.id} value={trip.id}>
                        {trip.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Date</Label>
                  <Input type="date" value={entry.date} onChange={(e) => setEntry({ ...entry, date: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Cabin</Label>
                    <Input
                      placeholder="e.g. 3193"
                      value={entry.cabin}
                      onChange={(e) => setEntry({ ...entry, cabin: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Category</Label>
                    <Input
                      placeholder="e.g. Ocean View"
                      value={entry.cabinCategory}
                      onChange={(e) => setEntry({ ...entry, cabinCategory: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Cruise price</Label>
                    <Input
                      type="number"
                      value={entry.cruisePrice || ""}
                      onChange={(e) => setEntry({ ...entry, cruisePrice: Number(e.target.value || 0) })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Airfare</Label>
                    <Input
                      type="number"
                      value={entry.airfare || ""}
                      onChange={(e) => setEntry({ ...entry, airfare: Number(e.target.value || 0) })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Hotel</Label>
                    <Input
                      type="number"
                      value={entry.hotel || ""}
                      onChange={(e) => setEntry({ ...entry, hotel: Number(e.target.value || 0) })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Transfers</Label>
                    <Input
                      type="number"
                      value={entry.transfers || ""}
                      onChange={(e) => setEntry({ ...entry, transfers: Number(e.target.value || 0) })}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Notes</Label>
                  <Input
                    placeholder="Optional notes"
                    value={entry.notes}
                    onChange={(e) => setEntry({ ...entry, notes: e.target.value })}
                  />
                </div>
                <button
                  className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                  onClick={addSnapshot}
                >
                  Add Snapshot
                </button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Snapshot History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-2">
                {grouped.map((trip) => (
                  <div key={trip.id}>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="font-semibold">{trip.name}</h3>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        {trip.rows.length} snapshots
                      </span>
                    </div>
                    {trip.rows.length === 0 ? (
                      <div className="text-sm text-slate-400">No snapshots yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {trip.rows.map((row) => (
                          <div
                            key={row.id}
                            className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
                                <span className="font-medium tabular-nums">{row.date}</span>
                                <span className="text-slate-400">Cabin {row.cabin}</span>
                                <span className="text-slate-400">{row.cabinCategory}</span>
                              </div>
                              <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                                <span>Cruise ${fmt(row.cruisePrice)}</span>
                                <span>Air ${fmt(row.airfare)}</span>
                                <span>Hotel ${fmt(row.hotel)}</span>
                                <span>Transfers ${fmt(row.transfers)}</span>
                                <span className="font-semibold text-slate-700">Total ${fmt(calcTotal(row))}</span>
                              </div>
                              {row.notes && <div className="mt-1 text-xs text-slate-400">{row.notes}</div>}
                            </div>
                            <button
                              onClick={() => deleteSnapshot(row.id)}
                              className="shrink-0 rounded-md p-1 text-slate-300 transition-colors hover:bg-red-50 hover:text-red-500"
                              title="Delete snapshot"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ──── Charts Tab ──── */}
        {activeTab === "charts" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {grouped.map((trip) => (
              <Card key={trip.id}>
                <CardHeader>
                  <CardTitle>{trip.name} &mdash; Price Trends</CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                  {trip.chartData.length < 2 ? (
                    <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                      Add at least 2 snapshots to see a trend line.
                    </div>
                  ) : (
                    <div style={{ width: "100%", height: 300 }}>
                      <ResponsiveContainer>
                        <LineChart data={trip.chartData}>
                          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip formatter={(v: number) => `$${fmt(v)}`} />
                          <Legend />
                          <Line
                            type="monotone"
                            dataKey="cruisePrice"
                            name="Cruise fare"
                            stroke={trip.id === "edge" ? COLORS.edge : COLORS.solstice}
                            strokeWidth={2}
                            dot={{ r: 4 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="totalTripCost"
                            name="Total trip cost"
                            stroke={trip.id === "edge" ? COLORS.edgeTotal : COLORS.solsticeTotal}
                            strokeWidth={2}
                            strokeDasharray="6 3"
                            dot={{ r: 4 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* ──── Cabins Tab ──── */}
        {activeTab === "cabins" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {grouped.map((trip) => (
              <Card key={trip.id}>
                <CardHeader>
                  <CardTitle>{trip.name} &mdash; Cabin Watch</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-2">
                  {trip.cabins.length ? (
                    trip.cabins.map((label) => {
                      const [cabinName] = label.split(" \u2022 ");
                      const cabinRows = trip.rows.filter((r) => r.cabin === cabinName);
                      const latest = cabinRows[cabinRows.length - 1];
                      return (
                        <div key={label} className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                          <div>
                            <div className="font-semibold">{label}</div>
                            <div className="text-sm text-slate-500">{cabinRows.length} snapshots</div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-slate-400">Latest total</div>
                            <div className="text-lg font-semibold tabular-nums">
                              ${latest ? fmt(calcTotal(latest)) : "\u2014"}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-sm text-slate-400">No cabin-level entries yet.</div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* ──── Alerts Tab ──── */}
        {activeTab === "alerts" && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Create Alert</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <Label>Trip</Label>
                  <Select value={alertForm.tripId} onChange={(e) => setAlertForm({ ...alertForm, tripId: e.target.value })}>
                    {trips.map((trip) => (
                      <option key={trip.id} value={trip.id}>
                        {trip.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Cabin (optional)</Label>
                  <Input
                    placeholder="Leave blank for all cabins"
                    value={alertForm.cabin}
                    onChange={(e) => setAlertForm({ ...alertForm, cabin: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Metric</Label>
                    <Select value={alertForm.metric} onChange={(e) => setAlertForm({ ...alertForm, metric: e.target.value })}>
                      <option value="cruisePrice">Cruise price</option>
                      <option value="totalTripCost">Total trip cost</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Operator</Label>
                    <Select value={alertForm.operator} onChange={(e) => setAlertForm({ ...alertForm, operator: e.target.value })}>
                      <option value="<=">&#8804;</option>
                      <option value="<">&lt;</option>
                      <option value=">=">&#8805;</option>
                      <option value=">">&gt;</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Target ($)</Label>
                    <Input
                      type="number"
                      value={alertForm.target || ""}
                      onChange={(e) => setAlertForm({ ...alertForm, target: Number(e.target.value || 0) })}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Note</Label>
                  <Input
                    placeholder="Why this alert matters"
                    value={alertForm.note}
                    onChange={(e) => setAlertForm({ ...alertForm, note: e.target.value })}
                  />
                </div>
                <button
                  className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                  onClick={addAlert}
                >
                  Add Alert
                </button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Alert Monitor</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-2">
                {alertResults.length === 0 && (
                  <div className="text-sm text-slate-400">No alerts configured yet.</div>
                )}
                {alertResults.map((alert) => (
                  <div
                    key={alert.id}
                    className={`rounded-xl border p-4 ${
                      alert.triggered ? "border-emerald-200 bg-emerald-50/50" : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold">
                          {trips.find((t) => t.id === alert.tripId)?.name}
                          {alert.cabin ? ` \u2022 Cabin ${alert.cabin}` : ""}
                        </div>
                        <div className="mt-0.5 text-sm text-slate-500">
                          {alert.metric === "totalTripCost" ? "Total trip cost" : "Cruise price"} {alert.operator} $
                          {fmt(Number(alert.target))}
                        </div>
                        {alert.note && <div className="mt-1 text-xs text-slate-400">{alert.note}</div>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            alert.triggered
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {alert.triggered ? "Triggered" : "Watching"}
                        </span>
                        <button
                          onClick={() => deleteAlert(alert.id)}
                          className="rounded-md p-1 text-slate-300 transition-colors hover:bg-red-50 hover:text-red-500"
                          title="Delete alert"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 text-sm text-slate-600">
                      Latest value:{" "}
                      {alert.value !== null ? (
                        <span className="font-medium tabular-nums">${fmt(Number(alert.value))}</span>
                      ) : (
                        "No matching data yet"
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ──── Import / Export Tab ──── */}
        {activeTab === "share" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader>
                <CardTitle>Import / Export JSON</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                    onClick={exportAll}
                  >
                    Export to file
                  </button>
                  <button
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    onClick={importAll}
                  >
                    Import from editor
                  </button>
                </div>
                <button
                  className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  onClick={() =>
                    setJsonText(JSON.stringify({ trips, snapshots, alerts, weights }, null, 2))
                  }
                >
                  <Upload className="mr-2 inline h-4 w-4" />
                  Load current state into editor
                </button>
                <textarea
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder="Paste JSON here to import, or click 'Load current state' to view/edit"
                  className="min-h-[400px] w-full rounded-lg border border-slate-200 p-4 font-mono text-xs shadow-sm transition-colors focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>About This App</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-2 text-sm text-slate-600">
                <div className="rounded-lg bg-slate-50 p-3">
                  <strong>Client-side only.</strong> All data lives in your browser&apos;s localStorage.
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <strong>Shareable.</strong> Export JSON and send it to anyone. They can import it to see your data.
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <strong>Deployable.</strong> Push to GitHub and import into Vercel for instant hosting.
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <strong>Extendable.</strong> For shared persistence later, add Supabase, Firebase, or Vercel Postgres.
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-slate-400 pb-4">
          Alaska Cruise Decision Tracker &middot; v0.1.0 &middot; Data stored in browser only
        </div>
      </div>
    </div>
  );
}
