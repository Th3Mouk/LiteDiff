export function checkout(basket: Basket, customer: Customer): Receipt {
    const lines = basket.teas.map(toLine);
    const total = sum(lines);

    const points = Math.floor(total / 10);
    const level = levelFor(customer.points + points);
    customer.points += points;
    customer.level = level;
    history.add({
        customer: customer.id,
        points,
        level,
    });
    notify(customer, "You earned some leaves");

    return { lines, total };
}
