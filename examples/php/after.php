<?php

namespace TeaShop\Catalog;

use Psr\Log\LoggerInterface;
use TeaShop\Catalog\Entity\Tea;
use TeaShop\Catalog\Event\TeasImported;
use TeaShop\Stock\{Shelf, Supplier, Warehouse};

final class TeaImporter
{
    public function import(array $rows): int
    {
        $completeRows = array_filter($rows, $this->isComplete(...));
        foreach ($completeRows as $row) {
            $this->teas->add(Tea::fromRow($row));
        }

        return count($completeRows);
    }
}
