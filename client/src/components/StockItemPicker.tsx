import { useEffect, useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { AlertCircle, Loader2, PackageSearch, Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface StockItem {
  id: string;
  name: string;
  sku: string | null;
  barcode?: string | null;
  brand?: string | null;
  model?: string | null;
  category: string;
  stockQty: number;
  minStockLevel?: number;
  status?: string;
  /** Present only when the signed-in role is allowed to see pricing. */
  unitPrice?: number;
}

interface StockResponse {
  items: StockItem[];
  categories: string[];
  total: number;
}

/**
 * Shared, read-only inventory lookup. Backed by GET /api/stock-items so every
 * stock field (Parts Needed, Create Ticket, Quotations) ranks, filters and
 * formats results the same way. Selecting an item never changes stock.
 */
export function useStockItems(search: string, category: string, enabled = true) {
  return useQuery<StockResponse>({
    queryKey: ["/api/stock-items", search, category],
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params = new URLSearchParams({ limit: "30" });
      if (search) params.set("q", search);
      if (category && category !== "all") params.set("category", category);
      const res = await fetch(`/api/stock-items?${params}`, { credentials: "include" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to load stock items");
      }
      return res.json();
    },
  });
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

interface StockItemPickerProps {
  onSelect: (item: StockItem) => void;
  /** Items already chosen; shown as "Added" and not selectable twice. */
  selectedIds?: string[];
  placeholder?: string;
  testIdPrefix?: string;
  disabled?: boolean;
}

export function StockItemPicker({
  onSelect,
  selectedIds = [],
  placeholder = "Search by part name, SKU or code…",
  testIdPrefix = "stock",
  disabled,
}: StockItemPickerProps) {
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState("all");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(term.trim()), 250);
    return () => clearTimeout(t);
  }, [term]);

  const { data, isLoading, isFetching, isError, error, refetch } = useStockItems(debounced, category);
  const items = data?.items ?? [];
  const categories = data?.categories ?? [];

  return (
    <div className="space-y-2" data-testid={`${testIdPrefix}-picker`}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={placeholder}
            className="pl-9"
            disabled={disabled}
            aria-label="Search stock items"
            data-testid={`${testIdPrefix}-search`}
          />
          {isFetching && !isLoading && (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>
        <Select value={category} onValueChange={setCategory} disabled={disabled}>
          <SelectTrigger className="sm:w-48" aria-label="Filter by category" data-testid={`${testIdPrefix}-category`}>
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="max-h-64 overflow-y-auto rounded-md border bg-muted/20" role="listbox" aria-label="Stock item results">
        {isLoading ? (
          <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground" data-testid={`${testIdPrefix}-loading`}>
            <Loader2 className="h-4 w-4 animate-spin" /> Loading stock…
          </div>
        ) : isError ? (
          <div className="flex items-center justify-between gap-2 p-4 text-sm text-destructive" data-testid={`${testIdPrefix}-error`}>
            <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{(error as Error)?.message || "Could not load stock"}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>Retry</Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 p-6 text-center text-sm text-muted-foreground" data-testid={`${testIdPrefix}-empty`}>
            <PackageSearch className="h-5 w-5" />
            {debounced || category !== "all"
              ? <>No matching product found{debounced ? <> for “{debounced}”</> : null}.</>
              : "No stock items in inventory yet."}
          </div>
        ) : (
          items.map((item, index) => {
            const added = selectedIds.includes(item.id);
            const out = item.stockQty <= 0;
            return (
              <div
                key={item.id}
                role="option"
                aria-selected={added}
                className="flex items-center justify-between gap-3 border-b px-3 py-2 last:border-b-0"
                data-testid={`${testIdPrefix}-result-${index}`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[item.sku && `SKU ${item.sku}`, item.category, item.brand].filter(Boolean).join(" • ")}
                    {item.unitPrice !== undefined && <> • {inr(item.unitPrice)}</>}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={out ? "destructive" : item.stockQty <= (item.minStockLevel ?? 0) ? "secondary" : "outline"}>
                    {out ? "Out of stock" : `${item.stockQty} in stock`}
                  </Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={added || disabled}
                    onClick={() => onSelect(item)}
                    data-testid={`${testIdPrefix}-add-${index}`}
                  >
                    {added ? "Added" : <><Plus className="mr-1 h-3.5 w-3.5" />Add</>}
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
