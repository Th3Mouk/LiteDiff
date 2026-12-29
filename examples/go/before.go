package tea

import (
	"context"
	"fmt"
	"io/ioutil"

	"example.com/teashop/stock"
)

func Brew(ctx context.Context, s *stock.Shelf) error {
	b := s.NextBox()
	if b == nil {
		return fmt.Errorf("the shelf is empty")
	}
	return b.Open(ctx)
}
