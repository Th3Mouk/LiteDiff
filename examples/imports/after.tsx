import { createContext, createElement, useCallback, useContext } from "react";
import { getCheckoutUrl } from "src/api/checkout";
import { useToast, useToastQueue } from "src/ui/useToast";
import { Button, Stack, Typography } from "@teashop/ui";
import i18next from "i18next";

export const Basket = (props: BasketProps) => {
    const { addTea, isAddingTea } = useBasket();
    const { notify } = useToast();
