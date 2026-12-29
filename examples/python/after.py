from datetime import date, datetime, timedelta
from teashop.stock import Shelf
import json

def restock(shelf: Shelf, today: date) -> list[Order]:
    low_boxes = [box for box in shelf.boxes if box.is_low()]
    if not low_boxes:
        return []
    return [Order(box.tea, today + timedelta(days=2)) for box in low_boxes]
