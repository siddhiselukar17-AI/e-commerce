import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Headset, MessageSquareHeart, Search, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, PageHeader, TableSkeleton } from "@/components/PageShell";
import { useAuth } from "@/lib/auth";
import SupportFeedback from "@/pages/SupportFeedback";
import WarrantyClaims from "@/pages/WarrantyClaims";

// Unified Support & Warranty workspace. The three modules keep their own data,
// APIs and permissions; this page brings them under one roof and adds an
// "All Records" view that reads from the existing list endpoints.

type RecordType = "support" | "feedback" | "warranty";

interface UnifiedRecord {
  key: string;
  type: RecordType;
  reference: string;
  title: string;
  customer: string;
  status: string;
  date: string;
}

const TYPE_META: Record<RecordType, { label: string; tab: string; className: string }> = {
  support: { label: "Support", tab: "support", className: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200" },
  feedback: { label: "Feedback", tab: "feedback", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" },
  warranty: { label: "Warranty", tab: "warranty", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" },
};

const label = (value?: string) => (value || "-").replace(/_/g, " ");
const shortDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";

function useList(enabled: boolean, key: string, url: string, pick: (json: any) => any[]) {
  return useQuery<any[]>({
    queryKey: [key, "unified"],
    enabled,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error(`Failed to load ${key}`);
      return pick(await res.json());
    },
  });
}

const asList = (json: any) => (Array.isArray(json) ? json : json?.items || []);

function AllRecords({ onOpen, can }: { onOpen: (tab: string) => void; can: Record<RecordType, boolean> }) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const tickets = useList(can.support, "/api/support-tickets", "/api/support-tickets", asList);
  const feedback = useList(can.feedback, "/api/feedbacks", "/api/feedbacks", asList);
  const claims = useList(can.warranty, "/api/warranty-claims", "/api/warranty-claims?limit=200", asList);

  const loading = tickets.isLoading || feedback.isLoading || claims.isLoading;
  const failed = [tickets, feedback, claims].filter((q) => q.isError).length;

  const records = useMemo<UnifiedRecord[]>(() => {
    const out: UnifiedRecord[] = [];
    (tickets.data || []).forEach((t) =>
      out.push({
        key: `support-${t._id}`, type: "support", reference: t.ticketNumber,
        title: t.subject, customer: t.customerId?.fullName || "-", status: t.status, date: t.createdAt,
      }));
    (feedback.data || []).forEach((f) =>
      out.push({
        key: `feedback-${f._id}`, type: "feedback", reference: label(f.type),
        title: f.subject, customer: f.customerId?.fullName || "-", status: f.status, date: f.createdAt,
      }));
    (claims.data || []).forEach((c) =>
      out.push({
        key: `warranty-${c._id}`, type: "warranty", reference: c.claimNumber,
        title: c.itemName || c.problem || "Warranty claim", customer: c.customerName || "-", status: c.status,
        date: c.receivedDate || c.createdAt,
      }));
    return out.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
  }, [tickets.data, feedback.data, claims.data]);

  const visible = records.filter((r) => {
    if (typeFilter !== "all" && r.type !== typeFilter) return false;
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return [r.reference, r.title, r.customer, r.status].some((v) => String(v || "").toLowerCase().includes(needle));
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search by reference, subject, customer or status…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search all records"
            data-testid="input-search-all-records"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="sm:w-48" aria-label="Filter by type" data-testid="select-record-type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {can.support && <SelectItem value="support">Support requests</SelectItem>}
            {can.feedback && <SelectItem value="feedback">Customer feedback</SelectItem>}
            {can.warranty && <SelectItem value="warranty">Warranty claims</SelectItem>}
          </SelectContent>
        </Select>
      </div>

      {failed > 0 && (
        <p className="text-sm text-destructive" role="alert">
          {failed} record source{failed > 1 ? "s" : ""} could not be loaded. The rest are shown below.
        </p>
      )}

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <TableSkeleton rows={6} />
          ) : visible.length === 0 ? (
            <EmptyState icon={Headset} title="No records found" description="Nothing matches the current search or filter." />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((r) => (
                    <TableRow
                      key={r.key}
                      className="cursor-pointer"
                      tabIndex={0}
                      onClick={() => onOpen(TYPE_META[r.type].tab)}
                      onKeyDown={(e) => e.key === "Enter" && onOpen(TYPE_META[r.type].tab)}
                      data-testid={`row-record-${r.key}`}
                    >
                      <TableCell><Badge className={TYPE_META[r.type].className} variant="secondary">{TYPE_META[r.type].label}</Badge></TableCell>
                      <TableCell className="font-mono text-xs">{r.reference}</TableCell>
                      <TableCell className="max-w-xs truncate">{r.title}</TableCell>
                      <TableCell>{r.customer}</TableCell>
                      <TableCell className="capitalize">{label(r.status)}</TableCell>
                      <TableCell className="whitespace-nowrap">{shortDate(r.date)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function SupportWarranty() {
  const { user } = useAuth();
  const [location] = useLocation();
  const can: Record<RecordType, boolean> = {
    support: !!user?.permissions?.supportTickets?.includes("read"),
    feedback: !!user?.permissions?.feedbacks?.includes("read"),
    warranty: !!user?.permissions?.warrantyClaims?.includes("read"),
  };

  // /warranty-claims keeps working and opens this page on the Warranty tab.
  const [tab, setTab] = useState(location.startsWith("/warranty-claims") ? "warranty" : "all");

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Headset}
        title="Support & Warranty"
        description="Support requests, customer feedback and warranty claims in one place."
      />

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="all" data-testid="tab-all-records">All Records</TabsTrigger>
          {can.support && <TabsTrigger value="support" data-testid="tab-support"><Headset className="mr-1.5 h-3.5 w-3.5" />Support Requests</TabsTrigger>}
          {can.feedback && <TabsTrigger value="feedback" data-testid="tab-feedback"><MessageSquareHeart className="mr-1.5 h-3.5 w-3.5" />Customer Feedback</TabsTrigger>}
          {can.warranty && <TabsTrigger value="warranty" data-testid="tab-warranty"><ShieldCheck className="mr-1.5 h-3.5 w-3.5" />Warranty Claims</TabsTrigger>}
        </TabsList>

        <TabsContent value="all"><AllRecords onOpen={setTab} can={can} /></TabsContent>
        {can.support && <TabsContent value="support"><SupportFeedback embedded view="tickets" /></TabsContent>}
        {can.feedback && <TabsContent value="feedback"><SupportFeedback embedded view="analytics" /></TabsContent>}
        {can.warranty && <TabsContent value="warranty"><WarrantyClaims embedded /></TabsContent>}
      </Tabs>
    </div>
  );
}
