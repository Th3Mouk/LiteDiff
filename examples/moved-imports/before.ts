import { useTranslation } from "react-i18next";
import { formatPrice } from "src/format/price";
import { useBasket } from "src/basket/useBasket";
import { z } from "zod";
import { useMemo } from "react";

export const total = (lines: Line[]) => lines.reduce(addLine, 0);
