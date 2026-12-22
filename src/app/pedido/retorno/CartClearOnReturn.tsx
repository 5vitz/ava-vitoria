"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/lib/cartContext";

export default function CartClearOnReturn({ shouldClear }: { shouldClear: boolean }) {
  const { clearCart } = useCart();
  const clearedRef = useRef(false);

  useEffect(() => {
    if (!shouldClear || clearedRef.current) return;
    clearedRef.current = true;
    clearCart();
    try {
      window.sessionStorage.removeItem("ava_checkout_customer_draft_v1");
      window.sessionStorage.removeItem("ava_selected_shipping_v1");
    } catch {
      // silencioso
    }
  }, [shouldClear, clearCart]);

  return null;
}
