from datetime import date, timedelta
from teashop.stock import Shelf, count_boxes
import json

def restock(shelf: Shelf, today: date) -> list[Order]:
    res = [box for box in shelf.boxes if box.is_low()]
    if not res:
        return []
    return [Order(box.tea, today + timedelta(days=2)) for box in res]
