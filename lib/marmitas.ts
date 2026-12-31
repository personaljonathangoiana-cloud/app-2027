export const ORDER_STATUS = ["aguardando", "pago", "preparo", "entregue", "cancelado"] as const;
export type OrderStatus = (typeof ORDER_STATUS)[number];
export const ORDER_LABEL: Record<OrderStatus, string> = { aguardando: "Aguardando pagamento", pago: "Pago", preparo: "Em preparo", entregue: "Entregue", cancelado: "Cancelado" };
export const ORDER_BADGE: Record<OrderStatus, string> = { aguardando: "badge-gold", pago: "badge-blue", preparo: "badge-blue", entregue: "badge-green", cancelado: "badge-gray" };
export type Pack = { id: string; name: string; quantity: number; price: number | string; description: string | null; pay_url: string | null; sort_order: number; active: boolean; photo_url: string | null; kcal: number | null; protein_g: number | null; menu: string | null; badge: string | null; featured: boolean; custom?: boolean };
export type Order = { id: string; student_id: string | null; pack_id: string | null; pack_name: string; quantity: number; price: number | string; status: OrderStatus; student_paid_at: string | null; created_at: string; delivery_method: string; delivery_fee: number | string; customer_name: string | null; customer_phone: string | null; customer_address: string | null; ip_link: string | null; mp_qr?: string | null; mp_qr_b64?: string | null; mp_expires_at?: string | null; choices?: Choice[] | null };
export type Choice = { name: string; qty: number };
export type Dish = { id: string; name: string; detail: string | null; sort_order: number; active: boolean };
/** "7x Tilápia, 7x Frango" para mensagens e listas. */
export const choicesLabel = (c: Choice[] | null | undefined) => (c || []).map(x => `${x.qty}x ${x.name}`).join(", ");
