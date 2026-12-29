import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useBasket } from "src/basket/useBasket";
import { formatPrice } from "src/format/price";

export const total = (lines: Line[]) => lines.reduce(addLine, 0);
