public function restock(?Tea $tea, int $boxes): void
{
    if ($tea !== null) {
        $supplier = $this->suppliers->of($tea);
        $order = new Order($supplier, $boxes);
        foreach ($order->lines() as $line) {
            $line->reserve();
            $this->stock->expect($line);
        }
        $this->orders->save($order);
        $this->mailer->confirm($order);
    }
}
