export type TabId = "orders" | "bookkeeping" | "ads";
export type PeriodType = "all" | "today" | "yesterday" | "7days" | "30days";

export interface ToastItem {
  id: number;
  message: string;
  type: "success" | "error" | "info" | "warning";
}

export interface OrderRecord {
  id: number;
  order_no: string;
  order_status: string;
  tracking_no: string;
  shipping_option: string;
  payment_method: string;
  order_created_at: string;
  order_paid_at: string;
  order_completed_at: string;
  product_name: string;
  variation_name: string;
  model_type: string;
  has_bolt: number;
  pack_type: string;
  qty: number;
  price_unit: number;
  subtotal: number;
  seller_discount: number;
  seller_voucher: number;
  shopee_voucher: number;
  total_payment: number;
  net_revenue: number;
  shopee_admin_fee: number;
  shopee_process_fee: number;
  shopee_gratis_ongkir_xtra: number;
  shopee_promo_fee: number;
  shopee_pph22: number;
  total_shopee_deductions: number;
  net_payout: number;
  hpp_cover_unit: number;
  hpp_bolt_unit: number;
  total_hpp_cover: number;
  total_hpp_bolt: number;
  total_hpp: number;
  profit: number;
  margin_pct: number;
  buyer_username: string;
  recipient_name: string;
  city: string;
  province: string;
  raw_address: string;
  source_file: string;
  imported_at: string;
  actual_settlement?: number | null;
  settlement_date?: string | null;
}

export interface StatsResponse {
  total_orders: number;
  total_items: number;
  total_cover_qty: number;
  total_bolt_qty: number;
  total_tanpa_baut_qty: number;
  total_omzet: number;
  total_admin_fee: number;
  total_process_fee: number;
  total_gratis_ongkir_xtra: number;
  total_promo_fee: number;
  total_pph22: number;
  total_shopee_deductions: number;
  total_net_payout: number;
  total_hpp: number;
  total_hpp_cover: number;
  total_hpp_bolt: number;
  total_profit: number;
  avg_margin_pct: number;
  avg_profit_per_order: number;
  status_breakdown: Record<string, number>;
  model_breakdown: { model_type: string; total_qty: number; total_profit: number }[];
  bolt_breakdown: { label: string; qty: number; profit: number }[];
  available_provinces: string[];
}

export interface OrdersResponse {
  orders: OrderRecord[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface ChartsResponse {
  timeline: { date: string; orders_count: number; total_qty: number; omzet: number; profit: number }[];
  hourly: { hour: string; orders_count: number; total_qty: number; omzet: number; profit: number }[];
  days_of_week: { dow: string; day_name: string; orders_count: number; total_qty: number; omzet: number; profit: number }[];
  monthly: { month: string; label: string; orders_count: number; total_qty: number; omzet: number; profit: number }[];
  cities: { city: string; province: string; orders_count: number; total_qty: number; omzet: number; profit: number }[];
  provinces: { province: string; orders_count: number; total_qty: number; omzet: number; profit: number }[];
  top_products: {
    product_name: string;
    orders_count: number;
    total_qty: number;
    total_omzet: number;
    total_profit: number;
    margin_pct: number;
  }[];
  top_variants: {
    product_name: string;
    variation_name: string;
    model_type: string;
    has_bolt: number;
    pack_type: string;
    orders_count: number;
    total_qty: number;
    total_omzet: number;
    total_profit: number;
    margin_pct: number;
  }[];
  models_summary: { model_type: string; orders_count: number; total_qty: number; total_omzet: number; total_profit: number }[];
  bolts_summary: { has_bolt: number; orders_count: number; total_qty: number; total_omzet: number; total_profit: number }[];
  best_insights: {
    best_day: string;
    best_hour: string;
    best_month: string;
    best_city: string;
    best_product: string;
    best_variant: string;
  };
}

export interface AdsStatsResponse {
  total_campaign_records: number;
  total_products: number;
  total_periods: number;
  total_impressions: number;
  total_clicks: number;
  total_conversions: number;
  total_units_sold: number;
  total_ad_gmv: number;
  total_ad_spend: number;
  overall_roas: number;
  overall_acos_pct: number;
  overall_ctr_pct: number;
  overall_cpc: number;
  overall_cpa: number;
}

export interface AdsRecord {
  id: number;
  ad_name: string;
  ad_status: string;
  ad_type: string;
  product_id: string;
  bidding_mode: string;
  placement: string;
  period_raw: string;
  period_start: string;
  period_end: string;
  target_roas: number | null;
  impressions: number;
  clicks: number;
  ctr_pct: number;
  add_to_cart: number;
  conversions: number;
  units_sold: number;
  ad_gmv: number;
  ad_spend: number;
  actual_roas: number;
  acos_pct: number;
  cpc: number;
  cpa: number;
}

export interface AdsHistoryResponse {
  records: AdsRecord[];
  available_periods: string[];
  available_products: { product_id: string; ad_name: string }[];
}

export interface AdsChartsResponse {
  period_trends: { period_raw: string; total_units: number; total_gmv: number; total_spend: number; roas: number; acos_pct: number }[];
  roas_correlation: { id: number; ad_name: string; period_raw: string; target_roas: number | null; actual_roas: number; units_sold: number; ad_gmv: number; ad_spend: number }[];
  product_performance: { product_id: string; ad_name: string; target_roas: number | null; total_units: number; total_gmv: number; total_spend: number; avg_roas: number }[];
}

export interface ExpenseRecord {
  id: number;
  expense_date: string;
  category: string;
  title: string;
  amount: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ExpensesResponse {
  expenses: ExpenseRecord[];
  total_count: number;
  total_amount: number;
  category_breakdown: { category: string; total_cat: number; count_cat: number }[];
  available_categories: string[];
}

export interface PnlResponse {
  sales: {
    total_orders: number;
    total_qty: number;
    min_date?: string | null;
    max_date?: string | null;
    total_omzet: number;
    total_deductions: number;
    net_payout: number;
    total_hpp: number;
    gross_profit: number;
  };
  expenses: {
    total_expenses: number;
    total_count: number;
    categories: { category: string; amount: number; count: number }[];
  };
  pnl: {
    total_omzet: number;
    total_deductions: number;
    net_payout: number;
    total_hpp: number;
    gross_profit: number;
    gross_margin_pct: number;
    total_extra_expenses: number;
    net_business_profit: number;
    net_business_margin_pct: number;
  };
  sold_items: {
    product_name: string;
    variation_name: string;
    model_type: string;
    has_bolt: number;
    order_count: number;
    total_qty: number;
    first_sold_at?: string | null;
    last_sold_at?: string | null;
    total_omzet: number;
    total_deductions: number;
    total_hpp: number;
    total_net_profit: number;
    profit_margin_pct: number;
  }[];
  sold_transactions: {
    order_no: string;
    order_created_at: string;
    product_name: string;
    variation_name: string;
    model_type: string;
    has_bolt: number;
    qty: number;
    price_unit: number;
    subtotal: number;
    total_shopee_deductions: number;
    total_hpp: number;
    net_profit: number;
    margin_pct: number;
    city: string;
    province: string;
    order_status: string;
  }[];
}

export interface AppSettings {
  hpp_cover: number;
  hpp_bolt: number;
  extra_bubble_cost: number;
  shopee_admin_fee_pct: number;
  shopee_process_fee_flat: number;
  shopee_gratis_ongkir_xtra_pct: number;
  shopee_promo_auto_topup_pct: number;
  shopee_pph22_pct: number;
  watch_folder: string;
  watch_folder_iklan: string;
  port?: number;
  shopee_partner_id?: string;
  shopee_partner_key?: string;
  shopee_env?: "sandbox" | "live";
}

export interface ShopeeShopInfo {
  shop_id: string;
  shop_name: string | null;
  env: "sandbox" | "live";
  token_valid: boolean;
  updated_at: string | null;
  is_active?: number;
}

export interface ShopeeStatusResponse {
  configured: boolean;
  env: "sandbox" | "live";
  partner_id: string;
  redirect_url: string;
  connected: boolean;
  shop_id: string | null;
  shop_name: string | null;
  token_valid: boolean;
  updated_at: string | null;
  shops?: ShopeeShopInfo[];
}

export interface ResiFileInfo {
  filename: string;
  tracking_no: string;
  order_no: string;
  recipient: string;
  pages: number;
  size_kb: number;
  mtime: string;
  is_duplicate?: boolean;
  duplicate_count?: number;
  duplicate_details?: string[];
}

export interface ResiStatusResponse {
  online: boolean;
  url: string;
  printer: unknown;
  resi_files_count: number;
  resi_dir: string;
}

export interface ResiScanResponse {
  status: string;
  filename: string;
  total_pages: number;
  has_duplicates: boolean;
  duplicate_count: number;
  duplicate_pages: number[];
  pages: {
    page: number;
    tracking_no: string;
    order_no: string;
    recipient: string;
    is_duplicate: boolean;
    duplicate_reason: string;
    other_file_match: string;
    history_match?: string;
  }[];
}

export interface ResiPrintHistoryItem {
  id: number;
  tracking_no: string;
  order_no: string;
  recipient: string;
  filename: string;
  page_num: number;
  printed_at: string;
  deleted_after_print: number;
  print_count: number;
  is_double: boolean;
}

export interface ResiDoubleSummary {
  tracking_no: string;
  order_no: string;
  recipient: string;
  count: number;
  printed_times: string[];
  filenames: string[];
}

export interface ResiHistoryResponse {
  status: string;
  days: number;
  retention_days: number;
  total_prints: number;
  unique_resi: number;
  double_count: number;
  doubles: ResiDoubleSummary[];
  items: ResiPrintHistoryItem[];
}
