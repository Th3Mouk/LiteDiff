<?php

namespace TeaShop\Catalog;

use Psr\Log\LoggerInterface;
use TeaShop\Catalog\Entity\Tea;
use TeaShop\Catalog\Entity\Origin;
use TeaShop\Stock\{Shelf, Supplier};

final class TeaImporter
{
    public function import(array $rows): int
    {
        $list = array_filter($rows, $this->isComplete(...));
        foreach ($list as $row) {
            $this->teas->add(Tea::fromRow($row));
        }

        return count($list);
    }
}
