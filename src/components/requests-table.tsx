import Link from "next/link";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, money } from "@/lib/calendar";

export type RequestRow = {
  id: string;
  number: string;
  contractor: string;
  contract: string;
  article: string;
  amount: number | string;
  pay_date: string;
  status: string;
  is_late: boolean;
  department?: string | null;
  periods: { name: string; currency: string } | { name: string; currency: string }[] | null;
};

// Таблица заявок для всех ролей. Строка ведёт в карточку заявки.
export function RequestsTable({ rows, showDepartment = false }: { rows: RequestRow[]; showDepartment?: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Контрагент</TableHead>
          <TableHead>Статья</TableHead>
          {showDepartment && <TableHead>Департамент</TableHead>}
          <TableHead className="text-right">Сумма</TableHead>
          <TableHead className="text-right">Дата платежа</TableHead>
          <TableHead>Статус</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => {
          const period = Array.isArray(r.periods) ? r.periods[0] : r.periods;
          return (
            <TableRow key={r.id}>
              <TableCell>
                <Link href={`/requests/${r.id}`} className="font-medium hover:text-primary">{r.contractor}</Link>
                <div className="text-xs text-muted-foreground">{r.number} · {r.contract}</div>
              </TableCell>
              <TableCell>{r.article}</TableCell>
              {showDepartment && <TableCell>{r.department ?? "—"}</TableCell>}
              <TableCell className="whitespace-nowrap text-right">{money(r.amount, period?.currency ?? "KZT")}</TableCell>
              <TableCell className="whitespace-nowrap text-right">{formatDate(r.pay_date)}</TableCell>
              <TableCell className="space-x-2">
                <RequestStatusBadge status={r.status} />
                {r.is_late && <span className="text-xs text-amber-700">просрочена</span>}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export const REQUEST_ROW_FIELDS =
  "id, number, contractor, contract, article, amount, pay_date, status, is_late, department, periods(name, currency)";
