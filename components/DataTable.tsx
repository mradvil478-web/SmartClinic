"use client";
import { useEffect, useState } from "react";
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type SortingState } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Pagination } from "./Pagination";

/** Reusable shadcn-style data table, with keyboard-accessible sorting and paginated rows. */
export function DataTable<T>({columns, data, pageSize, label, resetKey, rowKey}: {columns:ColumnDef<T, any>[]; data:T[]; pageSize:number; label:string; resetKey:string; rowKey:(row:T)=>string}) {
  const [sorting,setSorting]=useState<SortingState>([]);
  const [pagination,setPagination]=useState({pageIndex:0,pageSize});
  useEffect(()=>setPagination(p=>({...p,pageIndex:0,pageSize})),[resetKey,pageSize]);
  const table=useReactTable({data,columns,state:{sorting,pagination},onSortingChange:setSorting,onPaginationChange:setPagination,getRowId:rowKey,getCoreRowModel:getCoreRowModel(),getSortedRowModel:getSortedRowModel(),getPaginationRowModel:getPaginationRowModel(),autoResetPageIndex:true});
  const rows=table.getRowModel().rows, total=data.length, start=total ? pagination.pageIndex*pagination.pageSize+1 : 0;
  return <div className="min-w-0">
    <div role="region" aria-label={`${label} : défilement horizontal`} tabIndex={0} className="scroll-thin mt-3 max-w-full overflow-x-auto rounded-[10px] border border-[#e4e9f0] bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
      <Table aria-label={label} className="min-w-[900px] table-fixed border-collapse"><TableHeader>{table.getHeaderGroups().map(group=><TableRow key={group.id} className="bg-[#f5f8fb] hover:bg-[#f5f8fb]">{group.headers.map(header=>{const sort=header.column.getIsSorted();return <TableHead key={header.id} scope="col" aria-sort={sort ? (sort === 'asc' ? 'ascending' : 'descending') : header.column.getCanSort() ? 'none' : undefined} style={{width:header.getSize()}}>{header.isPlaceholder ? null : header.column.getCanSort() ? <button type="button" onClick={header.column.getToggleSortingHandler()} className="clinical-touch inline-flex min-h-[40px] items-center gap-1 text-left font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">{flexRender(header.column.columnDef.header,header.getContext())}{sort==='asc'?<ArrowUp aria-hidden="true" className="size-3.5"/>:sort==='desc'?<ArrowDown aria-hidden="true" className="size-3.5"/>:<ArrowUpDown aria-hidden="true" className="size-3.5"/>}</button> : flexRender(header.column.columnDef.header,header.getContext())}</TableHead>})}</TableRow>)}</TableHeader><TableBody>{rows.map(row=><TableRow key={row.id}>{row.getVisibleCells().map(cell=><TableCell key={cell.id} className="break-words">{flexRender(cell.column.columnDef.cell,cell.getContext())}</TableCell>)}</TableRow>)}</TableBody></Table>
    </div>
    <div className="mt-3"><Pagination showTooltips={false} touchFriendly label={`Pagination : ${label}`} page={pagination.pageIndex+1} pages={Math.max(1,table.getPageCount())} onChange={n=>table.setPageIndex(n-1)} summary={<span aria-live="polite">Affichage de {start} à {Math.min(start+rows.length-1,total)} sur {total}</span>} /></div>
  </div>;
}
