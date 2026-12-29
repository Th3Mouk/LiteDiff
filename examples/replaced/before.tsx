import { Stack } from "@teashop/ui";
import { Card } from "@teashop/ui/Card";

export const Shelf = ({ teas }: ShelfProps) => (
    <Stack gap={2}>
        {teas.map((tea) => (
            <Card key={tea.id} title={tea.name}>
                <Price amount={tea.price} />
            </Card>
        ))}
    </Stack>
);
