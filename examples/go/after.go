package tea

import (
	"context"
	"fmt"
	"os"

	"example.com/teashop/stock"
)

func Brew(ctx context.Context, s *stock.Shelf) error {
	box := s.NextBox()
	if box == nil {
		return fmt.Errorf("the shelf is empty")
	}
	return box.Open(ctx)
}
