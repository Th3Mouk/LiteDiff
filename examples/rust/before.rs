use std::collections::HashMap;
use std::io::{self, Read};
use teashop::stock::{Shelf, Supplier};

pub fn count_boxes(shelf: &Shelf) -> HashMap<String, u32> {
    let mut m = HashMap::new();
    for item in shelf.boxes() {
        *m.entry(item.tea.clone()).or_insert(0) += 1;
    }
    m
}
