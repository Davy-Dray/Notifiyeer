import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import { Skeleton } from "./Skeleton";

export interface DataTableColumn<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  className?: string;
}

export interface DataTableProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  data: ReadonlyArray<T>;
  getRowKey: (row: T) => string;
  isLoading?: boolean;
  skeletonRows?: number;
  emptyState?: ReactNode;
  caption?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  isLoading = false,
  skeletonRows = 4,
  emptyState,
  caption,
  className,
}: DataTableProps<T>) {
  if (!isLoading && data.length === 0 && emptyState) {
    return <div className={className}>{emptyState}</div>;
  }

  const skeletonRowKeys = Array.from({ length: skeletonRows }, (_, idx) => `skeleton-${idx + 1}`);

  return (
    <div
      className={cn(
        "w-full overflow-x-auto rounded-lg border border-border bg-surface shadow-sm",
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-border bg-surface-subtle">
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={cn(
                  "px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap",
                  column.align === "right" && "text-right",
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {isLoading
            ? skeletonRowKeys.map((rowKey) => (
                <tr key={rowKey}>
                  {columns.map((column) => (
                    <td key={column.id} className="px-4 py-3.5">
                      <Skeleton className="h-4 w-24" />
                    </td>
                  ))}
                </tr>
              ))
            : data.map((row) => (
                <tr key={getRowKey(row)} className="transition-colors hover:bg-surface-subtle/60">
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={cn(
                        "px-4 py-3 text-ink align-middle",
                        column.align === "right" && "text-right",
                        column.className,
                      )}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
