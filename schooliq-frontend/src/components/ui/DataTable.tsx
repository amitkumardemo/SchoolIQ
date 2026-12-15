"use client";

import React from "react";
import { ChevronUp, ChevronDown, ChevronsUpDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  render?: (row: T, index: number) => React.ReactNode;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  width?: string;
  className?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string;
  isLoading?: boolean;
  emptyState?: React.ReactNode;
  sortColumn?: string;
  sortDirection?: "asc" | "desc";
  onSort?: (columnKey: string) => void;
  onRowClick?: (row: T) => void;
  selectedIds?: string[];
  onSelectRow?: (id: string) => void;
  onSelectAll?: () => void;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  isLoading = false,
  emptyState,
  sortColumn,
  sortDirection,
  onSort,
  onRowClick,
  selectedIds,
  onSelectRow,
  onSelectAll,
  className,
}: DataTableProps<T>) {
  const isSelectable = !!onSelectRow;
  const allSelected =
    data.length > 0 && selectedIds && data.every((row) => selectedIds.includes(rowKey(row)));
  const someSelected =
    selectedIds &&
    selectedIds.length > 0 &&
    !allSelected &&
    data.some((row) => selectedIds.includes(rowKey(row)));

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A2E] shadow-xs",
        className
      )}
    >
      <div className="w-full overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200 border-collapse">
          <thead>
            <tr className="border-b border-slate-200/90 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/80">
              {isSelectable && (
                <th scope="col" className="w-12 px-4 py-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(input) => {
                      if (input) input.indeterminate = !!someSelected;
                    }}
                    onChange={onSelectAll}
                    aria-label="Select all rows"
                    className="h-4 w-4 rounded border-slate-300 text-[#00BFA6] focus:ring-[#00BFA6]/30 cursor-pointer"
                  />
                </th>
              )}
              {columns.map((column) => {
                const isSorted = sortColumn === column.key;
                const canSort = column.sortable && !!onSort;

                return (
                  <th
                    key={column.key}
                    scope="col"
                    style={{ width: column.width }}
                    onClick={() => canSort && onSort(column.key)}
                    className={cn(
                      "px-4 py-3.5 text-[11px] font-bold tracking-wider uppercase text-slate-500",
                      column.align === "center" && "text-center",
                      column.align === "right" && "text-right",
                      canSort && "cursor-pointer select-none hover:text-[#081B4B]",
                      column.className
                    )}
                  >
                    <div
                      className={cn(
                        "inline-flex items-center gap-1.5",
                        column.align === "right" && "justify-end w-full",
                        column.align === "center" && "justify-center w-full"
                      )}
                    >
                      <span>{column.header}</span>
                      {canSort && (
                        <span className="text-slate-400">
                          {isSorted ? (
                            sortDirection === "asc" ? (
                              <ChevronUp className="h-3.5 w-3.5 text-[#2563EB]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-[#2563EB]" />
                            )
                          ) : (
                            <ChevronsUpDown className="h-3.5 w-3.5 opacity-40 hover:opacity-100" />
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td
                  colSpan={columns.length + (isSelectable ? 1 : 0)}
                  className="py-12 text-center"
                >
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                    <Loader2 className="h-6 w-6 animate-spin text-[#00BFA6]" />
                    <span className="text-xs font-medium">Loading data...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (isSelectable ? 1 : 0)}
                  className="py-12 text-center"
                >
                  {emptyState ?? (
                    <div className="text-xs text-slate-400 font-medium">
                      No records found
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              data.map((row, index) => {
                const id = rowKey(row);
                const isSelected = selectedIds?.includes(id);

                return (
                  <tr
                    key={id}
                    onClick={() => onRowClick && onRowClick(row)}
                    className={cn(
                      "transition-colors duration-150",
                      onRowClick && "cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/60",
                      isSelected && "bg-teal-50/30 dark:bg-teal-950/30",
                      !onRowClick && "hover:bg-slate-50/40 dark:hover:bg-slate-800/40"
                    )}
                  >
                    {isSelectable && (
                      <td
                        className="w-12 px-4 py-3 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onSelectRow && onSelectRow(id)}
                          aria-label={`Select row ${id}`}
                          className="h-4 w-4 rounded border-slate-300 text-[#00BFA6] focus:ring-[#00BFA6]/30 cursor-pointer"
                        />
                      </td>
                    )}
                    {columns.map((column) => {
                      const cellContent = column.render
                        ? column.render(row, index)
                        : (row as unknown as Record<string, React.ReactNode>)[column.key];

                      return (
                        <td
                          key={column.key}
                          className={cn(
                            "px-4 py-3 text-slate-700 dark:text-slate-200 font-medium",
                            column.align === "center" && "text-center",
                            column.align === "right" && "text-right",
                            column.className
                          )}
                        >
                          {cellContent}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

