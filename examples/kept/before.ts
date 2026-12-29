import "./reset.css";
import "./theme.css";
import { z } from "zod";

const retries = 3;
export const price = (tea: Tea) => round(tea.price * 1.2);
