import "./theme.css";
import "./reset.css";
import { z } from "zod";

const retries = 5;
export const price = (tea: Tea) => round(tea.price * 1.055);
