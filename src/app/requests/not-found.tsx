import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function RequestNotFound() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Заявка не найдена</CardTitle>
        <CardDescription>Такой заявки нет или она вам недоступна. Проверьте ссылку.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild><Link href="/requests">Вернуться к заявкам</Link></Button>
      </CardContent>
    </Card>
  );
}
