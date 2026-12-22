"use client";

import React, { useRef, useEffect, useState } from "react";
import Image from "next/image";
import { useCart } from "@/lib/cartContext";
import { useRouter } from "next/navigation";
import styles from "./components.module.css";

export default function CartDrawer() {
  const router = useRouter();
  const {
    cart,
    isOpen,
    setCartOpen,
    removeFromCart,
    updateQuantity,
    cartTotal,
    clearCart,
  } = useCart();

  const drawerRef = useRef<HTMLDivElement>(null);

  // Estados do checkout local + Mercado Pago Checkout Pro
  const [isCheckoutMode, setIsCheckoutMode] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerCpf, setCustomerCpf] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingCep, setShippingCep] = useState("");
  const [shippingStreet, setShippingStreet] = useState("");
  const [shippingNumber, setShippingNumber] = useState("");
  const [shippingNeighborhood, setShippingNeighborhood] = useState("");
  const [shippingCity, setShippingCity] = useState("");
  const [shippingUf, setShippingUf] = useState("");
  const [shippingOptions, setShippingOptions] = useState<
    Array<{ service: string; carrier: string; price: number; daysMin: number; daysMax: number }>
  >([]);
  const [selectedShippingIdx, setSelectedShippingIdx] = useState<number>(0);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  const totalItemsQty = cart.reduce((acc, it) => acc + (it.quantity || 1), 0) || 1;
  const activeShipping = shippingOptions[selectedShippingIdx] || null;
  const finalTotal = cartTotal + (activeShipping ? Number(activeShipping.price || 0) : 0);

  // Busca automática de endereço (ViaCEP) + cotação real de frete (/api/shipping/quote) ao completar 8 dígitos
  const handleCepChange = async (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    const formatted = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    setShippingCep(formatted);
    if (digits.length < 8) {
      setShippingOptions([]);
      return;
    }
    if (digits.length === 8) {
      setShippingLoading(true);
      try {
        const [viaRes, quoteRes] = await Promise.all([
          fetch(`https://viacep.com.br/ws/${digits}/json/`).catch(() => null),
          fetch("/api/shipping/quote", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ cep: digits, quantity: totalItemsQty }),
          }).catch(() => null),
        ]);
        if (viaRes && viaRes.ok) {
          const data = await viaRes.json();
          if (!data.erro) {
            setShippingStreet(data.logradouro || "");
            setShippingNeighborhood(data.bairro || "");
            setShippingCity(data.localidade || "");
            setShippingUf(data.uf || "");
          }
        }
        if (quoteRes && quoteRes.ok) {
          const qData = await quoteRes.json();
          if (qData.success && Array.isArray(qData.options) && qData.options.length > 0) {
            setShippingOptions(qData.options);
            setSelectedShippingIdx(0);
          }
        }
      } catch {
        // Silencioso — cliente pode preencher manualmente
      } finally {
        setShippingLoading(false);
      }
    }
  };

  // Gerenciamento de ciclo de abertura/fechamento + sincronização do frete escolhido na página do produto
  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => {
        setIsCheckoutMode(false);
        setErrorMessage(null);
        setOrderId(null);
      }, 400);
      return () => clearTimeout(timer);
    } else {
      setOrderId(null);
      setIsCheckoutMode(false);
      try {
        const rawDraft = window.sessionStorage.getItem("ava_checkout_customer_draft_v1");
        if (rawDraft) {
          const d = JSON.parse(rawDraft);
          if (d.customerName) setCustomerName((prev) => prev || String(d.customerName));
          if (d.customerEmail) setCustomerEmail((prev) => prev || String(d.customerEmail));
          if (d.customerCpf) setCustomerCpf((prev) => prev || String(d.customerCpf));
          if (d.customerPhone) setCustomerPhone((prev) => prev || String(d.customerPhone));
          if (d.shippingStreet) setShippingStreet((prev) => prev || String(d.shippingStreet));
          if (d.shippingNumber) setShippingNumber((prev) => prev || String(d.shippingNumber));
          if (d.shippingNeighborhood)
            setShippingNeighborhood((prev) => prev || String(d.shippingNeighborhood));
          if (d.shippingCity) setShippingCity((prev) => prev || String(d.shippingCity));
          if (d.shippingUf) setShippingUf((prev) => prev || String(d.shippingUf));
        }
      } catch {
        // Silencioso
      }
      try {
        const raw = window.sessionStorage.getItem("ava_selected_shipping_v1");
        if (raw) {
          const parsed = JSON.parse(raw);
          const digits = String(parsed?.cep || "").replace(/\D/g, "");
          if (digits.length === 8) {
            const formatted = `${digits.slice(0, 5)}-${digits.slice(5)}`;
            setShippingCep(formatted);
            if (Array.isArray(parsed.options) && parsed.options.length > 0) {
              setShippingOptions(parsed.options);
              const idx =
                typeof parsed.selectedIdx === "number" &&
                parsed.selectedIdx >= 0 &&
                parsed.selectedIdx < parsed.options.length
                  ? parsed.selectedIdx
                  : 0;
              setSelectedShippingIdx(idx);
            }
            fetch(`https://viacep.com.br/ws/${digits}/json/`)
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => {
                if (data && !data.erro) {
                  setShippingStreet((prev) => prev || data.logradouro || "");
                  setShippingNeighborhood((prev) => prev || data.bairro || "");
                  setShippingCity((prev) => prev || data.localidade || "");
                  setShippingUf((prev) => prev || data.uf || "");
                }
              })
              .catch(() => {});
          }
        }
      } catch {
        // Silencioso
      }
    }
  }, [isOpen]);

  // Fechar o drawer ao clicar na tecla Esc
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCartOpen(false);
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, setCartOpen]);

  // Enviar os dados do checkout para a API e abrir Mercado Pago Checkout Pro
  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerEmail.trim()) {
      setErrorMessage("Por favor, preencha nome e e-mail.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerCpf,
          customerPhone,
          shippingCep,
          shippingStreet,
          shippingNumber,
          shippingNeighborhood,
          shippingCity,
          shippingUf,
          shippingOption: activeShipping
            ? {
                service: activeShipping.service,
                carrier: activeShipping.carrier,
                price: activeShipping.price,
              }
            : null,
          items: cart.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Ocorreu um erro ao processar o pedido.");
      }

      // Se o Mercado Pago Checkout Pro devolveu o link de pagamento, preserva a sacola e os dados de entrega
      // (só limpamos o carrinho em /pedido/retorno quando o pagamento for aprovado ou PIX/boleto gerado)
      if (data.checkoutUrl) {
        try {
          window.sessionStorage.setItem(
            "ava_checkout_customer_draft_v1",
            JSON.stringify({
              customerName,
              customerEmail,
              customerCpf,
              customerPhone,
              shippingStreet,
              shippingNumber,
              shippingNeighborhood,
              shippingCity,
              shippingUf,
            })
          );
        } catch {
          // Silencioso
        }
        window.location.href = data.checkoutUrl;
        return;
      }

      clearCart();
      setOrderId(data.orderId);
      setCustomerName("");
      setCustomerEmail("");
    } catch (err: any) {
      setErrorMessage(err.message || "Não foi possível realizar o checkout. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* Overlay de fundo (esmaecimento) */}
      <div
        className={`${styles.drawerOverlay} ${isOpen ? styles.drawerOverlayActive : ""}`}
        onClick={() => setCartOpen(false)}
      />

      {/* Painel Deslizante do Carrinho */}
      <div
        ref={drawerRef}
        className={`${styles.drawer} ${isOpen ? styles.drawerActive : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
      >
        {/* Cabeçalho do Drawer */}
        <div className={styles.drawerHeader}>
          <h2 id="cart-title" className={styles.drawerTitle}>
            {orderId
              ? "Pedido Confirmado"
              : isCheckoutMode
              ? "Dados de Entrega"
              : "Compras"}
          </h2>
          <button
            onClick={() => setCartOpen(false)}
            className={styles.closeButton}
            aria-label="Fechar compras"
          >
            ×
          </button>
        </div>

        {/* Lista de Itens, Formulário ou Sucesso */}
        <div className={styles.cartList}>
          {orderId ? (
            /* Tela de Sucesso */
            <div className={styles.successState}>
              <div className={styles.successIcon}>✓</div>
              <h3 className={styles.successTitle}>Pedido Registrado</h3>
              <p className={styles.successMessage}>
                Seu pedido foi registrado no sistema com segurança.
              </p>
              <div>
                <span className={styles.formLabel}>Código do Pedido</span>
                <br />
                <div className={styles.orderIdHighlight}>{orderId}</div>
              </div>
              <button
                onClick={() => {
                  setOrderId(null);
                  setIsCheckoutMode(false);
                  setCartOpen(false);
                  router.push("/");
                }}
                className={styles.emptyStateButton}
              >
                Voltar ao Catálogo
              </button>
            </div>
          ) : isCheckoutMode ? (
            /* Formulário de Checkout */
            <form onSubmit={handleCheckoutSubmit} className={styles.checkoutForm}>
              <button
                type="button"
                onClick={() => setIsCheckoutMode(false)}
                className={styles.backToCartBtn}
              >
                ← Voltar para as Compras
              </button>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px", margin: "10px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className={styles.formLabel}>Subtotal</span>
                  <span style={{ fontSize: "13px" }}>R$ {cartTotal.toFixed(2)}</span>
                </div>
                {activeShipping && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className={styles.formLabel}>Frete ({activeShipping.service})</span>
                    <span style={{ fontSize: "13px" }}>R$ {Number(activeShipping.price).toFixed(2)}</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "4px", borderTop: "1px solid rgba(0,0,0,0.1)" }}>
                  <span className={styles.formLabel}>Total do Pedido</span>
                  <span className={styles.totalValue}>R$ {finalTotal.toFixed(2)}</span>
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Nome Completo</label>
                <input
                  type="text"
                  required
                  disabled={isSubmitting}
                  className={styles.formInput}
                  placeholder="Seu nome completo"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>E-mail de Contato</label>
                <input
                  type="email"
                  required
                  disabled={isSubmitting}
                  className={styles.formInput}
                  placeholder="exemplo@dominio.com"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>CPF (para NF-e)</label>
                  <input
                    type="text"
                    required
                    disabled={isSubmitting}
                    className={styles.formInput}
                    placeholder="000.000.000-00"
                    value={customerCpf}
                    onChange={(e) => setCustomerCpf(e.target.value)}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>WhatsApp</label>
                  <input
                    type="tel"
                    required
                    disabled={isSubmitting}
                    className={styles.formInput}
                    placeholder="(27) 99999-9999"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>CEP de Entrega</label>
                  <input
                    type="text"
                    required
                    disabled={isSubmitting}
                    className={styles.formInput}
                    placeholder="29015-000"
                    value={shippingCep}
                    onChange={(e) => handleCepChange(e.target.value)}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Número</label>
                  <input
                    type="text"
                    required
                    disabled={isSubmitting}
                    className={styles.formInput}
                    placeholder="Ex: 474"
                    value={shippingNumber}
                    onChange={(e) => setShippingNumber(e.target.value)}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Rua / Logradouro</label>
                <input
                  type="text"
                  required
                  disabled={isSubmitting}
                  className={styles.formInput}
                  placeholder="Preenchido pelo CEP"
                  value={shippingStreet}
                  onChange={(e) => setShippingStreet(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "8px" }}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Cidade</label>
                  <input
                    type="text"
                    required
                    disabled={isSubmitting}
                    className={styles.formInput}
                    placeholder="Cidade"
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>UF</label>
                  <input
                    type="text"
                    required
                    maxLength={2}
                    disabled={isSubmitting}
                    className={styles.formInput}
                    placeholder="ES"
                    value={shippingUf}
                    onChange={(e) => setShippingUf(e.target.value.toUpperCase())}
                  />
                </div>
              </div>

              {shippingLoading && (
                <div style={{ fontSize: "11.5px", color: "#666", marginTop: "4px" }}>
                  Calculando opções de frete para o CEP...
                </div>
              )}

              {shippingOptions.length > 0 && (
                <div className={styles.formGroup} style={{ marginTop: "4px" }}>
                  <label className={styles.formLabel}>Opções de Frete</label>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
                    {shippingOptions.map((opt, idx) => (
                      <label
                        key={`${opt.service}-${idx}`}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "8px 10px",
                          border:
                            selectedShippingIdx === idx
                              ? "1px solid #111111"
                              : "1px solid rgba(0,0,0,0.15)",
                          background: selectedShippingIdx === idx ? "#F5F5F5" : "#FFFFFF",
                          cursor: "pointer",
                          fontSize: "12px",
                        }}
                      >
                        <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <input
                            type="radio"
                            name="ava_shipping_option"
                            checked={selectedShippingIdx === idx}
                            onChange={() => setSelectedShippingIdx(idx)}
                          />
                          <span>
                            <strong>{opt.service}</strong>{" "}
                            <span style={{ color: "#666", fontSize: "11px" }}>
                              ({opt.daysMin}–{opt.daysMax} dias úteis)
                            </span>
                          </span>
                        </span>
                        <strong>R$ {Number(opt.price).toFixed(2)}</strong>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {errorMessage && <div className={styles.errorBanner}>{errorMessage}</div>}

              <button
                type="submit"
                disabled={isSubmitting}
                className={styles.checkoutButton}
                style={{ marginTop: "10px" }}
              >
                {isSubmitting ? "Abrindo Mercado Pago..." : "Pagar com PIX ou Cartão"}
              </button>
            </form>
          ) : (
            /* Lista de Itens */
            cart.length === 0 ? (
              <div className={styles.emptyState}>
                <p className={styles.emptyStateMessage}>Sua sacola está vazia.</p>
                <button
                  onClick={() => {
                    setCartOpen(false);
                    router.push("/");
                  }}
                  className={styles.emptyStateButton}
                >
                  Voltar à Loja
                </button>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.variantId} className={styles.cartItem}>
                  {/* Imagem Vertical 9:16 */}
                  <div className={styles.itemImageContainer}>
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="90px"
                      className={styles.itemImage}
                    />
                  </div>

                  {/* Detalhes do Produto */}
                  <div className={styles.itemInfo}>
                    <h4 className={styles.itemName}>{item.name}</h4>
                    <div className={styles.itemMeta}>
                      <span>
                        Tam: <strong className={styles.itemMetaLabel}>{item.size}</strong>
                      </span>
                      <span>
                        Cor: <strong className={styles.itemMetaLabel}>{item.color}</strong>
                      </span>
                    </div>
                    <span className={styles.itemPrice}>
                      R$ {item.price.toFixed(2)}
                    </span>

                    {/* Ações (Quantidade e Remoção) */}
                    <div className={styles.itemActions}>
                      <div className={styles.quantitySelector}>
                        <button
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          className={styles.qtyButton}
                          aria-label="Diminuir quantidade"
                        >
                          -
                        </button>
                        <span className={styles.qtyValue}>{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          className={styles.qtyButton}
                          aria-label="Aumentar quantidade"
                        >
                          +
                        </button>
                      </div>

                      <button
                        onClick={() => removeFromCart(item.variantId)}
                        className={styles.removeButton}
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )
          )}
        </div>

        {/* Rodapé do Carrinho com Totais e Botão de Ação */}
        {cart.length > 0 && !isCheckoutMode && !orderId && (
          <div className={styles.drawerFooter}>
            <div className={styles.totalRow}>
              <span className={styles.totalLabel}>Subtotal</span>
              <span className={styles.totalValue}>
                R$ {cartTotal.toFixed(2)}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <button
                onClick={() => setIsCheckoutMode(true)}
                className={styles.checkoutButton}
              >
                Finalizar Compra
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  router.push("/");
                }}
                className={styles.continueShoppingButton}
              >
                Continuar Comprando
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
