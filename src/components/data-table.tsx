"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type CellContext,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  LayoutList,
  Table2,
  Search,
} from "lucide-react";
import { FormSelect } from "./form-select";

type Value = string | number | bigint | null;
type Cell = Value | { value: Value; view: ReactNode; search?: string };
export type TableRow = { id: string | number; cells: Cell[] };
type Field =
  | string
  | {
      label: string;
      align?: "right";
      sort?: boolean;
      search?: boolean;
      kind?: "actions" | "compact";
    };
const valueOf = (cell: Cell | undefined): Value =>
  typeof cell === "object" && cell !== null ? cell.value : (cell ?? null);
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const collator = new Intl.Collator("es", {
  numeric: true,
  sensitivity: "base",
});
// Keep the component identity stable when a server action refreshes the rows.
function renderTableCell({ row, column }: CellContext<TableRow, unknown>) {
  const cell = row.original.cells[Number(column.id)];
  return typeof cell === "object" && cell !== null
    ? cell.view
    : String(cell ?? "—");
}
export function DataTable({
  title,
  fields,
  rows,
  actions,
  empty = "Aún no hay registros.",
}: {
  title: string;
  fields: Field[];
  rows: TableRow[];
  actions?: ReactNode;
  empty?: string;
}) {
  const labelId = useId();
  const [search, setSearch] = useState("");
  const [mobileTable, setMobileTable] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const region = scrollRef.current;
    const content = region?.querySelector("table");
    if (!region || !content) return;
    const update = () =>
      setOverflows(region.scrollWidth > region.clientWidth + 1);
    const observer = new ResizeObserver(update);
    observer.observe(region);
    observer.observe(content);
    update();
    return () => observer.disconnect();
  }, []);
  const columns = useMemo<ColumnDef<TableRow>[]>(
    () =>
      fields.map((f, i) => {
        const opts = typeof f === "string" ? { label: f } : f;
        return {
          id: String(i),
          header: opts.label,
          enableSorting: opts.sort !== false,
          enableGlobalFilter: opts.search !== false,
          accessorFn: (r) => valueOf(r.cells[i]) ?? undefined,
          sortUndefined: "last",
          sortingFn: (a, b) => {
            const x = valueOf(a.original.cells[i]),
              y = valueOf(b.original.cells[i]);
            if (typeof x === "bigint" && typeof y === "bigint")
              return x < y ? -1 : x > y ? 1 : 0;
            if (typeof x === "number" && typeof y === "number") return x - y;
            return collator.compare(String(x ?? ""), String(y ?? ""));
          },
          cell: renderTableCell,
        };
      }),
    [fields],
  );
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (r) => String(r.id),
    state: { globalFilter: search },
    onGlobalFilterChange: setSearch,
    // Search all enabled fields together so separate words can match different columns.
    getColumnCanGlobalFilter: (c) => c.id === "0",
    globalFilterFn: (row, _id, filter) => {
      const words = normalize(String(filter)).trim().split(/\s+/);
      return words.every((word) =>
        row.original.cells.some((cell, i) => {
          const f = fields[i];
          if (typeof f === "object" && f.search === false) return false;
          const extra =
            typeof cell === "object" && cell !== null
              ? (cell.search ?? "")
              : "";
          return normalize(String(valueOf(cell) ?? "") + " " + extra).includes(
            word,
          );
        }),
      );
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });
  const page = table.getState().pagination,
    shown = table.getRowModel().rows,
    count = table.getFilteredRowModel().rows.length;
  const cellClass = (id: string) => {
    const field = fields[Number(id)];
    if (typeof field !== "object") return "grid-text";
    if (field.kind === "actions") return "grid-actions";
    if (field.align === "right") return "grid-number";
    return field.kind === "compact" ? "grid-compact" : "grid-text";
  };
  const sort = table.getState().sorting[0];
  const pageBy = (direction: number) => {
    table.setPageIndex(page.pageIndex + direction);
    if (window.matchMedia("(max-width: 767px)").matches) {
      titleRef.current?.focus({ preventScroll: true });
      titleRef.current?.scrollIntoView({ block: "start" });
    }
  };
  const sorts = table.getAllLeafColumns().filter((c) => c.getCanSort());
  return (
    <section
      className="data-grid"
      data-mobile-view={mobileTable ? "table" : "cards"}
      aria-labelledby={labelId}
    >
      <div className="grid-toolbar">
        <div>
          <h2 ref={titleRef} tabIndex={-1} id={labelId}>
            {title}
          </h2>
          <small aria-live="polite">
            {count === rows.length ? count : count + " de " + rows.length}{" "}
            registros
          </small>
        </div>
        <div className="grid-tools">
          {actions}
          {rows.length > 0 && (
            <label className="grid-search">
              <Search size={16} aria-hidden />
              <input
                aria-label={"Buscar en " + title}
                placeholder="Buscar…"
                name="buscar"
                autoComplete="off"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  table.setPageIndex(0);
                }}
              />
            </label>
          )}
        </div>
      </div>
      {rows.length > 0 && (
        <div className="grid-mobile-controls">
          {!mobileTable && sorts.length > 0 && (
            <FormSelect
              aria-label={"Ordenar " + title}
              value={sort ? sort.id + ":" + String(sort.desc) : ""}
              onChange={(e) => {
                const [id, desc] = e.target.value.split(":");
                table.setSorting(id ? [{ id, desc: desc === "true" }] : []);
                table.setPageIndex(0);
              }}
            >
              <option value="">Orden original</option>
              {sorts.flatMap((c) =>
                [false, true].map((desc) => (
                  <option key={c.id + ":" + desc} value={c.id + ":" + desc}>
                    {String(c.columnDef.header)} ·{" "}
                    {desc ? "descendente" : "ascendente"}
                  </option>
                )),
              )}
            </FormSelect>
          )}
          <button type="button" onClick={() => setMobileTable((v) => !v)}>
            {mobileTable ? (
              <LayoutList size={16} aria-hidden />
            ) : (
              <Table2 size={16} aria-hidden />
            )}
            {mobileTable ? "Ver fichas" : "Ver tabla"}
          </button>
        </div>
      )}
      {overflows && (
        <p className="grid-scroll-hint">
          <ArrowLeftRight size={14} aria-hidden="true" /> Desliza para ver más
          columnas
        </p>
      )}
      <div
        ref={scrollRef}
        className="grid-scroll"
        tabIndex={overflows ? 0 : undefined}
        role="region"
        aria-label={title}
      >
        <table role="table" aria-labelledby={labelId}>
          <thead role="rowgroup">
            {table.getHeaderGroups().map((group) => (
              <tr role="row" key={group.id}>
                {group.headers.map((h) => {
                  const order = h.column.getIsSorted();
                  const Icon =
                    order === "asc"
                      ? ArrowUp
                      : order === "desc"
                        ? ArrowDown
                        : ArrowUpDown;
                  return (
                    <th
                      key={h.id}
                      scope="col"
                      role="columnheader"
                      className={cellClass(h.column.id)}
                      aria-sort={
                        order === "asc"
                          ? "ascending"
                          : order === "desc"
                            ? "descending"
                            : undefined
                      }
                    >
                      {h.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={h.column.getToggleSortingHandler()}
                        >
                          <span>
                            {flexRender(
                              h.column.columnDef.header,
                              h.getContext(),
                            )}
                          </span>
                          <Icon size={13} aria-hidden />
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody role="rowgroup">
            {shown.map((row) => (
              <tr role="row" key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td
                    role="cell"
                    key={cell.id}
                    className={cellClass(cell.column.id)}
                  >
                    <span className="grid-mobile-label">
                      {String(cell.column.columnDef.header)}
                    </span>
                    <div className="grid-cell">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!shown.length && (
        <p className="grid-empty" role="status">
          {rows.length ? "No hay resultados para esta búsqueda." : empty}
        </p>
      )}
      {rows.length > 0 && (
        <footer className="grid-footer">
          <span aria-live="polite">
            {count
              ? Math.min(page.pageIndex * page.pageSize + 1, count) +
                "–" +
                Math.min((page.pageIndex + 1) * page.pageSize, count) +
                " de " +
                count
              : "0 registros"}
          </span>
          <div>
            <FormSelect
              aria-label="Filas por página"
              value={String(page.pageSize)}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
            >
              {[10, 25, 50].map((n) => (
                <option value={n} key={n}>
                  {n} filas
                </option>
              ))}
            </FormSelect>
            <button
              type="button"
              aria-label="Página anterior"
              disabled={!table.getCanPreviousPage()}
              onClick={() => pageBy(-1)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Página siguiente"
              disabled={!table.getCanNextPage()}
              onClick={() => pageBy(1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}
