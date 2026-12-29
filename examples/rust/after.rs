use std::collections::HashMap;
use std::io::{self, BufRead, Read};
use teashop::stock::{Shelf};

pub fn count_boxes(shelf: &Shelf) -> HashMap<String, u32> {
    let mut boxes_by_tea = HashMap::new();
    for item in shelf.boxes() {
        *boxes_by_tea.entry(item.tea.clone()).or_insert(0) += 1;
    }
    boxes_by_tea
}
