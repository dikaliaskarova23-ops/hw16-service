import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Сообщение, когда раздел не для роли пользователя.
export function RoleNotice({ title, text }: { title: string; text: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{text}</CardDescription>
      </CardHeader>
    </Card>
  );
}
