import { Badge } from "@/components/ui/badge";
import { REQUEST_STATUS_LABELS, type RequestStatus } from "@/lib/requests";

const VARIANT: Record<RequestStatus, "default" | "secondary" | "destructive" | "outline"> = {
  submitted: "secondary",
  accepted: "outline",
  approved: "default",
  final: "default",
  rejected: "destructive",
  withdrawn: "outline",
};

export function RequestStatusBadge({ status }: { status: string }) {
  const s = (status in REQUEST_STATUS_LABELS ? status : "submitted") as RequestStatus;
  return (
    <Badge variant={VARIANT[s]} className={s === "withdrawn" ? "line-through text-muted-foreground" : undefined}>
      {REQUEST_STATUS_LABELS[s]}
    </Badge>
  );
}
