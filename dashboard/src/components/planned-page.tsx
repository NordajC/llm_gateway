import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

type PlannedPageProps = {
  title: string;
  description: string;
};

export function PlannedPage({ title, description }: PlannedPageProps) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center p-6 text-foreground">
      <Card className="w-full max-w-xl border-border/70 bg-card/80">
        <CardHeader>
          <Badge className="w-fit" variant="secondary">
            Planned
          </Badge>
          <h1 className="text-2xl font-medium leading-tight">
            {title}
          </h1>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">{description}</p>
        </CardContent>
      </Card>
    </main>
  );
}
