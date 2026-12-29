import { Stack } from "@teashop/ui";
import { ProductTile } from "@teashop/ui/ProductTile";

export const Shelf = ({ teas }: ShelfProps) => (
    <Stack gap={2}>
        {teas.map((tea) => (
            <ProductTile key={tea.id} title={tea.name}>
                <Price amount={tea.price} />
            </ProductTile>
        ))}
    </Stack>
);
