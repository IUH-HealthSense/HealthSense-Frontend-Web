import { TableCell, TableRow } from "@/components/ui/table"

export function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} className="h-24 text-center text-sm text-slate-500">
        {text}
      </TableCell>
    </TableRow>
  )
}
