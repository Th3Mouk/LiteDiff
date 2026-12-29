import { createElement, useState, useCallback } from "react";
import { getBasketUrl } from "src/api/urls";
import { useToast } from "src/ui/useToast";
import { Button, Dialog, Stack, Typography } from "@teashop/ui";
import i18next from "i18next";

export const Basket = (props: BasketProps) => {
    const { addTea } = useBasket();
    const { notify } = useToast();
