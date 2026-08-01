const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const el = {
  status: $("#dashboardStatus"),
  email: $("#dashboardEmail"),
  logout: $("#logoutButton"),
  tabs: $$("[data-dashboard-tab]"),
  panels: $$(".dashboard-tab-panel"),
  alert: $("#dashboardAlert"),
  donut: $("#allocationDonut"),
  assetCount: $("#assetCount"),
  totalValue: $("#totalAssetValue"),
  portfolioValue: $("#portfolioValueMetric"),
  invested: $("#investedMetric"),
  totalPnl: $("#totalPnlMetric"),
  unrealized: $("#unrealizedPnlMetric"),
  realized: $("#realizedPnlMetric"),
  ret: $("#returnMetric"),
  dayChange: $("#assetDayChange"),
  largest: $("#largestBalance"),
  bestAsset: $("#bestAsset"),
  worstAsset: $("#worstAsset"),
  age: $("#portfolioAge"),
  winRate: $("#winRateMetric"),
  closedTrades: $("#closedTradesMetric"),
  priceStatus: $("#priceStatus"),
  lastPrice: $("#lastPriceUpdate"),
  refresh: $("#refreshPricesButton"),
  monthLabel: $("#calendarMonth"),
  weekdays: $("#pnlCalendarWeekdays"),
  grid: $("#pnlCalendarGrid"),
  assetList: $("#assetList"),
  tradeList: $("#tradeList"),
  assetForm: $("#assetLogForm"),
  tradeForm: $("#tradeForm"),
  assetModal: $("#assetModal"),
  tradeModal: $("#tradeModal"),
  confirm: $("#confirmModal"),
  confirmDelete: $("#confirmDeleteButton"),
  assetMsg: $("#assetFormMessage"),
  tradeMsg: $("#tradeFormMessage"),
  assetSubmit: $("#assetSubmitButton"),
  tradeSubmit: $("#tradeSubmitButton"),
  openAsset: $("#openAssetModalButton"),
  openTrade: $("#openTradeModalButton"),
  assetSearch: $("#assetSearch"),
  assetSort: $("#assetSort"),
  assetOrder: $("#assetSortDirection"),
  tradeFilter: $("#tradeFilter"),
  tradeSort: $("#tradeSort"),
  tradeAsset: $("#tradeAssetSelect"),
  tradeAssetList: $("#tradeAssetList"),
  csvButton: $("#tradeCsvButton"),
  csv: $("#tradeCsvInput"),
  upload: $("#tradeUploadStatus"),
  tradePill: $("#tradeWinPill"),
  net: $("#netPnlMetric"),
  legacyWin: $("#legacyWinRateMetric"),
  factor: $("#profitFactorMetric"),
  avg: $("#avgWinLossMetric"),
  winGauge: $("#winGauge"),
  factorGauge: $("#profitGauge"),
  avgBar: $("#avgWinBar"),
  score: $("#insightScore"),
  scoreFill: $("#scoreFill"),
  radar: $("#radarValue"),
  catalog: $("#assetCatalogSelect"),
  cumulativeChart: $("#cumulativePnlChart"),
  dailyChart: $("#dailyPnlChart"),
  assetPnlChart: $("#assetPnlChart"),
  drawdownChart: $("#drawdownChart"),
  winLossChart: $("#winLossChart"),
  weekdayChart: $("#weekdayPnlChart"),
};

const colors = ["#8da0e5", "#aeeecf", "#f3b64c", "#ff7d8a", "#7fd2ff", "#b7a2ff", "#6be3a2"];
const catalog = window.INSIGHT_CRYPTO_CATALOG || [];
const coin = Object.fromEntries(catalog.map((item) => [item.symbol, item.providerId]));
const coinSymbol = Object.fromEntries(catalog.map((item) => [item.providerId, item.symbol]));
const state = {
  assets: [],
  trades: [],
  prices: {},
  updated: null,
  month: startMonth(new Date()),
  user: null,
  modal: null,
  focus: null,
  pending: null,
};

function number(value) {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").replace(/[$,%\s,]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function round(value) {
  return Math.round((number(value) + Number.EPSILON) * 100) / 100;
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(round(value));
}

function pct(value) {
  return Number.isFinite(value) ? `${value > 0 ? "+" : ""}${value.toFixed(1)}%` : "0%";
}

function key(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  const parsed = value ? new Date(`${value}T00:00:00`) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
}

function startMonth(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  copy.setDate(1);
  return copy;
}

function addDays(date, count) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + count);
  return copy;
}

function id(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function prefix() {
  return `insightLedger:${state.user?.email || "guest"}`;
}

function signed(node, value) {
  node.classList.toggle("positive", value > 0);
  node.classList.toggle("negative", value < 0);
  node.classList.toggle("status-neutral", value === 0);
}

function notify(message, type = "neutral") {
  el.alert.textContent = message;
  el.alert.dataset.type = type;
  el.alert.hidden = !message;
  if (message) setTimeout(() => { el.alert.hidden = true; }, 4200);
}

function readJson(name, fallback) {
  try {
    return JSON.parse(localStorage.getItem(name) || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function saveLocal() {
  localStorage.setItem("insightLedger:assets", JSON.stringify(state.assets));
  localStorage.setItem("insightLedger:trades", JSON.stringify(state.trades));
  localStorage.setItem(`${prefix()}:assets`, JSON.stringify(state.assets));
  localStorage.setItem(`${prefix()}:trades`, JSON.stringify(state.trades));
}

function savePrices() {
  localStorage.setItem(`${prefix()}:prices:USD`, JSON.stringify({ prices: state.prices, updatedAt: state.updated }));
}

function syncLegacyStorage() {
  if (state.assets.length || state.trades.length) saveLocal();
}

function savedArray(scopedKey, globalKey) {
  const scoped = readJson(scopedKey, []);
  const global = readJson(globalKey, []);
  return scoped.length ? scoped : global;
}

function focusCalendarOnLatestTrade() {
  const latest = state.trades
    .map((trade) => parseDate(tradeCalendarDate(trade)))
    .filter(Boolean)
    .sort((a, b) => b - a)[0];
  if (latest) state.month = startMonth(latest);
}

function tradeCalendarDate(trade) {
  return trade.closeDate || trade.openDate || key(new Date());
}

function session() {
  const demo = readJson("insightLedgerUser", {});
  state.user = { email: demo.email || "account@insightledger.local" };
  el.email.textContent = state.user.email;
  if (el.status) el.status.textContent = "";
}

function loadData() {
  state.assets = savedArray(`${prefix()}:assets`, "insightLedger:assets").map(normalizeAsset);
  state.trades = savedArray(`${prefix()}:trades`, "insightLedger:trades").map(normalizeTrade);
  const priceCache = readJson(`${prefix()}:prices:USD`, {});
  state.prices = priceCache.prices || {};
  state.updated = priceCache.updatedAt || null;
  syncLegacyStorage();
  focusCalendarOnLatestTrade();
}

function normalizeAsset(asset) {
  const symbol = String(asset.assetSymbol || "").toUpperCase();
  const catalogItem = catalog.find((item) => item.symbol === symbol);
  const assetType = catalogItem && (!asset.assetType || asset.assetType === "other") ? "cryptocurrency" : asset.assetType || (catalogItem ? "cryptocurrency" : "other");
  return {
    id: asset.id || id("asset"),
    assetName: asset.assetName || "",
    assetSymbol: symbol,
    externalAssetId: asset.externalAssetId || catalogItem?.providerId || coin[symbol] || "",
    assetType,
    quantity: number(asset.quantity),
    averagePurchasePrice: number(asset.averagePurchasePrice),
    purchaseDate: asset.purchaseDate || key(new Date()),
    notes: asset.notes || "",
    createdAt: asset.createdAt || new Date().toISOString(),
  };
}

function normalizeTrade(trade) {
  return {
    id: trade.id || id("trade"),
    assetId: trade.assetId || "",
    assetSymbol: String(trade.assetSymbol || "").toUpperCase(),
    tradeType: trade.tradeType || "long",
    entryPrice: number(trade.entryPrice),
    exitPrice: trade.exitPrice === null || trade.exitPrice === "" ? null : number(trade.exitPrice),
    quantity: number(trade.quantity),
    fees: number(trade.fees),
    importedNetPnl: trade.importedNetPnl === null || trade.importedNetPnl === undefined || trade.importedNetPnl === "" ? null : number(trade.importedNetPnl),
    status: trade.status || (trade.exitPrice ? "closed" : "open"),
    openDate: trade.openDate || key(new Date()),
    closeDate: trade.closeDate || "",
    notes: trade.notes || "",
    createdAt: trade.createdAt || new Date().toISOString(),
  };
}

function asset(rowId) {
  return state.assets.find((item) => item.id === rowId);
}

function assetLabel(assetRow) {
  if (!assetRow) return "";
  return `${assetRow.assetName || assetRow.assetSymbol} (${assetRow.assetSymbol})`;
}

function cleanSymbol(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/USD$|USDT$/, "");
}

function assetPrice(assetRow) {
  const providerId = assetRow.externalAssetId || coin[assetRow.assetSymbol];
  const cached = (providerId && state.prices[providerId]) || state.prices[assetRow.assetSymbol];
  if (assetRow.assetType === "cryptocurrency" && cached && Number.isFinite(cached.price)) {
    return { price: cached.price, change24h: cached.change24h || 0, stale: !!cached.stale };
  }
  return { price: assetRow.averagePurchasePrice, change24h: 0, stale: false };
}

function isPortfolioAsset(assetRow) {
  return ["cryptocurrency", "stock"].includes(assetRow.assetType);
}

function assetRows() {
  return state.assets.filter(isPortfolioAsset).map((item) => {
    const live = assetPrice(item);
    const invested = round(item.quantity * item.averagePurchasePrice);
    const currentValue = round(item.quantity * live.price);
    const pnl = round(currentValue - invested);
    const pnlPct = invested ? (pnl / invested) * 100 : 0;
    return { ...item, ...live, invested, currentValue, pnl, pnlPct, dayChangeValue: round(currentValue * live.change24h / 100) };
  });
}

function tradeCalc(trade) {
  const closed = trade.status === "closed" && trade.exitPrice !== null;
  if (trade.importedNetPnl !== null && trade.importedNetPnl !== undefined) {
    const net = round(trade.importedNetPnl);
    const base = trade.entryPrice * trade.quantity;
    return { ...trade, status: "closed", gross: net, net, returnPct: base ? (net / base) * 100 : 0, outcome: net > 0 ? "winning" : net < 0 ? "losing" : "breakeven" };
  }
  if (!closed) return { ...trade, gross: 0, net: 0, returnPct: 0, outcome: "open" };
  const short = ["short", "sell"].includes(String(trade.tradeType).toLowerCase());
  const gross = short ? (trade.entryPrice - trade.exitPrice) * trade.quantity : (trade.exitPrice - trade.entryPrice) * trade.quantity;
  const net = round(gross - trade.fees);
  const base = trade.entryPrice * trade.quantity;
  return { ...trade, gross: round(gross), net, returnPct: base ? (net / base) * 100 : 0, outcome: net > 0 ? "winning" : net < 0 ? "losing" : "breakeven" };
}

function tradeStats() {
  const rows = state.trades.map(tradeCalc);
  const closed = rows.filter((trade) => trade.status === "closed");
  const wins = closed.filter((trade) => trade.net > 0);
  const losses = closed.filter((trade) => trade.net < 0);
  const grossWin = wins.reduce((sum, trade) => sum + trade.net, 0);
  const grossLoss = losses.reduce((sum, trade) => sum + trade.net, 0);
  const net = closed.reduce((sum, trade) => sum + trade.net, 0);
  return {
    rows,
    total: rows.length,
    closed: closed.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    net,
    avgWin: wins.length ? grossWin / wins.length : 0,
    avgLoss: losses.length ? Math.abs(grossLoss) / losses.length : 0,
    profitFactor: grossLoss ? grossWin / Math.abs(grossLoss) : null,
  };
}

function render() {
  const rows = assetRows();
  const stats = tradeStats();
  const invested = rows.reduce((sum, row) => sum + row.invested, 0);
  const current = rows.reduce((sum, row) => sum + row.currentValue, 0);
  const day = rows.reduce((sum, row) => sum + row.dayChangeValue, 0);
  const unrealized = round(current - invested);
  const totalPnl = round(unrealized + stats.net);
  const highest = [...rows].sort((a, b) => b.currentValue - a.currentValue)[0];
  const best = [...rows].sort((a, b) => b.change24h - a.change24h)[0];
  const worst = [...rows].sort((a, b) => a.change24h - b.change24h)[0];
  const oldest = rows.map((row) => parseDate(row.purchaseDate)).filter(Boolean).sort((a, b) => a - b)[0];
  const stale = rows.some((row) => row.stale);

  el.portfolioValue.textContent = money(current);
  el.totalValue.textContent = money(current);
  el.assetCount.textContent = `${rows.length} Asset${rows.length === 1 ? "" : "s"}`;
  el.invested.textContent = money(invested);
  el.totalPnl.textContent = money(totalPnl);
  el.unrealized.textContent = money(unrealized);
  el.realized.textContent = money(stats.net);
  el.ret.textContent = pct(invested ? (unrealized / invested) * 100 : 0);
  el.dayChange.textContent = `${day >= 0 ? "+" : ""}${money(day)}`;
  el.largest.textContent = highest ? `${highest.assetSymbol} ${money(highest.currentValue)}` : "-";
  el.bestAsset.textContent = best ? `${best.assetSymbol} ${pct(best.change24h)}` : "-";
  el.worstAsset.textContent = worst ? `${worst.assetSymbol} ${pct(worst.change24h)}` : "-";
  el.age.textContent = oldest ? `${Math.floor((Date.now() - oldest.getTime()) / 86400000)} days` : "-";
  el.winRate.textContent = pct(stats.winRate).replace("+", "");
  el.closedTrades.textContent = stats.closed;
  signed(el.totalPnl, totalPnl);
  signed(el.unrealized, unrealized);
  signed(el.realized, stats.net);
  signed(el.dayChange, day);

  renderDonut(rows, current);
  renderTradeMetrics(stats);
  renderAnalytics(stats.rows);
  renderCalendar(stats.rows);
  renderAssets(rows);
  renderTrades(stats.rows);
  renderAssetOptions();

  el.priceStatus.textContent = state.updated ? (stale ? "Cached prices shown" : "Live prices loaded") : "Prices not loaded";
  el.lastPrice.textContent = state.updated ? `Updated ${new Date(state.updated).toLocaleString()}` : "Never refreshed";
}

function renderDonut(rows, total) {
  if (!rows.length || !total) {
    el.donut.style.background = "conic-gradient(rgba(255,255,255,.12) 0deg 360deg)";
    return;
  }
  let start = 0;
  el.donut.style.background = `conic-gradient(${rows.map((row, index) => {
    const end = start + (row.currentValue / total) * 360;
    const segment = `${colors[index % colors.length]} ${start}deg ${end}deg`;
    start = end;
    return segment;
  }).join(",")})`;
}

function renderTradeMetrics(stats) {
  el.upload.textContent = `${stats.total} trade${stats.total === 1 ? "" : "s"} loaded`;
  el.tradePill.textContent = `${pct(stats.winRate).replace("+", "")} win rate`;
  el.net.textContent = money(stats.net);
  signed(el.net, stats.net);
  el.legacyWin.textContent = pct(stats.winRate).replace("+", "");
  el.factor.textContent = stats.profitFactor === null ? "-" : stats.profitFactor.toFixed(2);
  el.avg.textContent = `${stats.avgWin ? money(stats.avgWin) : "-"} / ${stats.avgLoss ? money(stats.avgLoss) : "-"}`;
  const winDegrees = Math.max(0, Math.min(100, stats.winRate)) * 3.6;
  const factorDegrees = stats.profitFactor ? Math.min(stats.profitFactor / 4, 1) * 360 : 0;
  el.winGauge.style.background = `conic-gradient(var(--dashboard-positive) 0 ${winDegrees}deg,var(--dashboard-negative) ${winDegrees}deg 360deg)`;
  el.factorGauge.style.background = `conic-gradient(var(--dashboard-positive) 0 ${factorDegrees}deg,rgba(255,255,255,.18) ${factorDegrees}deg 360deg)`;
  el.avgBar.style.width = `${stats.avgWin + stats.avgLoss ? stats.avgWin / (stats.avgWin + stats.avgLoss) * 100 : 0}%`;
  const score = Math.max(0, Math.min(100, stats.winRate * 0.45 + (Math.min(stats.profitFactor || 0, 4) / 4 * 35) + (stats.net > 0 ? 20 : 0)));
  el.score.textContent = score.toFixed(1);
  el.scoreFill.style.width = `${score}%`;
  el.radar.setAttribute("points", radar([stats.winRate, Math.min((stats.profitFactor || 0) / 4 * 100, 100), stats.avgWin + stats.avgLoss ? stats.avgWin / (stats.avgWin + stats.avgLoss) * 100 : 0, stats.net > 0 ? 82 : stats.net < 0 ? 28 : 50, 70, Math.min(stats.closed * 12, 100)]));
}

function renderAnalytics(rows) {
  const closed = rows.filter((trade) => trade.status === "closed").sort((a, b) => new Date(a.closeDate || a.openDate) - new Date(b.closeDate || b.openDate));
  const daily = new Map();
  const byAsset = new Map();
  const byWeekday = new Map([["Sun", 0], ["Mon", 0], ["Tue", 0], ["Wed", 0], ["Thu", 0], ["Fri", 0], ["Sat", 0]]);
  const distribution = new Map([["Wins", 0], ["Losses", 0], ["Flat", 0]]);
  let cumulative = 0;
  let peak = 0;
  const cumulativeRows = [];
  const drawdownRows = [];

  closed.forEach((trade) => {
    const dateKey = trade.closeDate || trade.openDate;
    const label = dateKey ? new Date(`${dateKey}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "No date";
    const symbol = asset(trade.assetId)?.assetSymbol || trade.assetSymbol || "Unknown";
    cumulative = round(cumulative + trade.net);
    peak = Math.max(peak, cumulative);
    cumulativeRows.push({ label, value: cumulative });
    drawdownRows.push({ label, value: round(cumulative - peak) });
    daily.set(dateKey, round((daily.get(dateKey) || 0) + trade.net));
    byAsset.set(symbol, round((byAsset.get(symbol) || 0) + trade.net));
    const weekday = dateKey ? new Date(`${dateKey}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" }) : "No date";
    byWeekday.set(weekday, round((byWeekday.get(weekday) || 0) + trade.net));
    distribution.set(trade.net > 0 ? "Wins" : trade.net < 0 ? "Losses" : "Flat", (distribution.get(trade.net > 0 ? "Wins" : trade.net < 0 ? "Losses" : "Flat") || 0) + 1);
  });

  renderBarChart(el.cumulativeChart, cumulativeRows.slice(-8));
  renderBarChart(el.dailyChart, [...daily.entries()].slice(-8).map(([dateKey, value]) => ({ label: new Date(`${dateKey}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }), value })));
  renderBarChart(el.assetPnlChart, [...byAsset.entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8).map(([label, value]) => ({ label, value })));
  renderBarChart(el.drawdownChart, drawdownRows.slice(-8));
  renderBarChart(el.winLossChart, [...distribution.entries()].map(([label, value]) => ({ label, value, count: true })));
  renderBarChart(el.weekdayChart, [...byWeekday.entries()].map(([label, value]) => ({ label, value })));
}

function renderBarChart(container, rows) {
  if (!container) return;
  const validRows = rows.filter((row) => row && row.label !== "Invalid Date");
  const max = Math.max(...validRows.map((row) => Math.abs(row.value)), 0);
  if (!validRows.length || max === 0) {
    container.replaceChildren(Object.assign(document.createElement("p"), { className: "chart-empty", textContent: "No closed trade data yet." }));
    return;
  }
  container.replaceChildren(...validRows.map((row) => {
    const item = document.createElement("div");
    const label = document.createElement("span");
    const track = document.createElement("span");
    const fill = document.createElement("span");
    const value = document.createElement("strong");
    item.className = "chart-bar-row";
    track.className = "chart-bar-track";
    fill.className = `chart-bar-fill ${row.value < 0 ? "negative-fill" : ""}`;
    fill.style.width = `${Math.max(6, Math.abs(row.value) / max * 100)}%`;
    label.textContent = row.label;
    value.textContent = row.count ? String(row.value) : `${row.value >= 0 ? "+" : ""}${money(row.value)}`;
    track.append(fill);
    item.append(label, track, value);
    return item;
  }));
}

function radar(values) {
  return values.map((value, index) => {
    const angle = (-90 + index * 60) * Math.PI / 180;
    const radius = Math.max(0, Math.min(100, value)) / 100 * 102;
    return `${120 + Math.cos(angle) * radius},${120 + Math.sin(angle) * radius}`;
  }).join(" ");
}

function renderCalendar(rows) {
  const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const month = startMonth(state.month);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const today = key(new Date());
  const tradingDays = [];
  for (let date = new Date(month); date <= last; date = addDays(date, 1)) {
    const day = date.getDay();
    if (day >= 1 && day <= 5) tradingDays.push(new Date(date));
  }
  const cellCount = Math.max(20, Math.ceil(tradingDays.length / 5) * 5);

  el.monthLabel.textContent = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  el.weekdays.replaceChildren(...names.map((name) => Object.assign(document.createElement("span"), { textContent: name })));
  el.grid.replaceChildren(...Array.from({ length: cellCount }, (_, index) => {
    const date = tradingDays[index];
    const dateKey = date ? key(date) : "";
    const muted = !date;
    const trades = muted ? [] : rows.filter((trade) => trade.status === "closed" && tradeCalendarDate(trade) === dateKey);
    const net = trades.reduce((sum, trade) => sum + trade.net, 0);
    const wins = trades.filter((trade) => trade.net > 0).length;
    const winRate = trades.length ? wins / trades.length * 100 : 100;
    const button = document.createElement("button");
    const value = document.createElement("strong");
    const count = document.createElement("span");
    const rate = document.createElement("small");
    const tradeWord = "Trade";
    button.type = "button";
    button.className = `pnl-day ${net > 0 ? "pnl-day-win" : net < 0 ? "pnl-day-loss" : "pnl-day-flat"}${muted ? " is-muted" : ""}${dateKey === today ? " is-today" : ""}`;
    button.setAttribute("aria-label", date ? `${date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}: ${money(net)}, ${trades.length} ${tradeWord}, ${Math.round(winRate)}% win rate` : "No trading day");
    value.textContent = money(net);
    count.textContent = `${trades.length} ${tradeWord}`;
    rate.textContent = `${Math.round(winRate)}%`;
    button.append(value, count, rate);
    return button;
  }));
}

function renderAssets(rows) {
  const query = el.assetSearch.value.toLowerCase();
  const direction = el.assetOrder.value === "asc" ? 1 : -1;
  const list = rows.filter((row) => !query || `${row.assetName} ${row.assetSymbol} ${row.assetType}`.toLowerCase().includes(query));
  list.sort((a, b) => el.assetSort.value === "value" ? (a.currentValue - b.currentValue) * direction : el.assetSort.value === "performance" ? (a.pnlPct - b.pnlPct) * direction : a.assetType.localeCompare(b.assetType) * direction || a.assetName.localeCompare(b.assetName));
  if (!list.length) {
    el.assetList.replaceChildren(empty("No assets added yet.", "Add Asset", () => openAsset()));
    return;
  }
  el.assetList.replaceChildren(...list.map(assetRow));
}

function cell(label, text, value) {
  const element = document.createElement("em");
  element.dataset.label = label;
  element.textContent = text;
  if (value !== undefined) signed(element, value);
  return element;
}

function assetRow(rowData) {
  const row = document.createElement("article");
  row.className = "asset-row";
  const identity = document.createElement("div");
  identity.className = "asset-identity";
  const img = document.createElement("img");
  img.src = `img/coin-${rowData.assetSymbol.toLowerCase()}.png`;
  img.alt = `${rowData.assetSymbol} icon`;
  img.onerror = () => img.replaceWith(token(rowData.assetSymbol));
  const text = document.createElement("div");
  text.append(Object.assign(document.createElement("strong"), { textContent: rowData.assetName }), Object.assign(document.createElement("small"), { textContent: rowData.assetType }));
  identity.append(img, text);
  row.append(identity, cell("Symbol", rowData.assetSymbol), cell("Quantity", number(rowData.quantity).toLocaleString(undefined, { maximumFractionDigits: 8 })), cell("Avg Price", money(rowData.averagePurchasePrice)), cell("Live Price", `${money(rowData.price)}${rowData.stale ? " stale" : ""}`), cell("Invested", money(rowData.invested)), cell("Current", money(rowData.currentValue)), cell("P/L", `${rowData.pnl >= 0 ? "+" : ""}${money(rowData.pnl)} (${pct(rowData.pnlPct)})`, rowData.pnl), cell("24H", pct(rowData.change24h), rowData.change24h));
  const actions = document.createElement("div");
  actions.className = "row-actions";
  actions.append(actionButton("View", () => openAsset(rowData.id, true)), actionButton("Edit", () => openAsset(rowData.id)), actionButton("Delete", () => ask("asset", rowData.id, `Delete ${rowData.assetName}?`)));
  row.append(actions);
  return row;
}

function renderTrades(rows) {
  const filter = el.tradeFilter.value;
  const sort = el.tradeSort.value;
  const list = rows.filter((trade) => filter === "all" || trade.status === filter || trade.outcome === filter);
  list.sort((a, b) => sort === "oldest" ? new Date(a.closeDate || a.openDate) - new Date(b.closeDate || b.openDate) : sort === "highestProfit" ? b.net - a.net : sort === "highestLoss" ? a.net - b.net : new Date(b.closeDate || b.openDate) - new Date(a.closeDate || a.openDate));
  if (!list.length) {
    el.tradeList.replaceChildren(empty("No trades loaded yet."));
    return;
  }
  el.tradeList.replaceChildren(...list.map(tradeRow));
}

function tradeRow(rowData) {
  const row = document.createElement("article");
  row.className = "trade-row";
  const linkedAsset = asset(rowData.assetId);
  const identity = document.createElement("div");
  identity.className = "trade-identity";
  const text = document.createElement("div");
  text.append(Object.assign(document.createElement("strong"), { textContent: linkedAsset?.assetSymbol || rowData.assetSymbol || "-" }), Object.assign(document.createElement("small"), { textContent: linkedAsset?.assetName || "Asset unavailable" }));
  identity.append(token(linkedAsset?.assetSymbol || rowData.assetSymbol || "?"), text);
  const pnl = document.createElement("div");
  pnl.className = "trade-pnl-cell";
  const value = document.createElement("strong");
  value.textContent = rowData.status === "closed" ? `${rowData.net < 0 ? "-" : rowData.net > 0 ? "+" : ""}${money(Math.abs(rowData.net))}` : "-";
  signed(value, rowData.status === "closed" ? rowData.net : 0);
  pnl.append(value, Object.assign(document.createElement("small"), { textContent: rowData.status === "closed" ? rowData.closeDate : "Open trade" }));
  const actions = document.createElement("div");
  actions.className = "row-actions";
  actions.append(actionButton("Edit", () => openTrade(rowData.id)), actionButton("Delete", () => ask("trade", rowData.id, "Delete this trade?")));
  row.append(identity, pnl, actions);
  return row;
}

function empty(message, label, fn) {
  const box = document.createElement("div");
  box.className = "dashboard-empty-state";
  box.append(Object.assign(document.createElement("p"), { textContent: message }));
  if (label && fn) box.append(actionButton(label, fn, "dashboard-action-button"));
  return box;
}

function token(symbol) {
  const element = document.createElement("span");
  element.className = "asset-token";
  element.textContent = String(symbol || "?")[0].toUpperCase();
  return element;
}

function actionButton(text, fn, className = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.className = className;
  if (text === "Delete") button.dataset.action = "delete";
  button.addEventListener("click", fn);
  return button;
}

async function priceRequest(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) throw new Error(`Price API returned ${response.status}`);
    return response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchUrl(url) {
  const sameOriginProxy = `/api/price?url=${encodeURIComponent(url)}`;
  const localhostProxy = `http://localhost:5173/api/price?url=${encodeURIComponent(url)}`;
  const attempts = location.protocol.startsWith("http")
    ? [sameOriginProxy, localhostProxy, url]
    : [localhostProxy, url];
  let lastError;
  for (const attempt of attempts) {
    try {
      return await priceRequest(attempt);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Price request failed");
}

async function fetchCoinGecko(ids) {
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids.map(encodeURIComponent).join(",")}&vs_currencies=usd&include_24hr_change=true`;
  const data = await fetchUrl(url);
  const next = {};
  ids.forEach((providerId) => {
    const price = number(data[providerId]?.usd);
    if (price > 0) next[providerId] = { price, change24h: number(data[providerId]?.usd_24h_change), stale: false };
  });
  return next;
}

async function fetchCoinbase(ids) {
  const entries = await Promise.all(ids.map(async (providerId) => {
    const symbol = coinSymbol[providerId];
    if (!symbol) return null;
    if (symbol === "USDT" || symbol === "USDC") return [providerId, { price: 1, change24h: 0, stale: false }];
    const data = await fetchUrl(`https://api.coinbase.com/v2/exchange-rates?currency=${encodeURIComponent(symbol)}`);
    const price = number(data?.data?.rates?.USD);
    return price > 0 ? [providerId, { price, change24h: 0, stale: false }] : null;
  }));
  return Object.fromEntries(entries.filter(Boolean));
}

function hasFreshPrices(ids) {
  return ids.every((providerId) => {
    const symbol = coinSymbol[providerId];
    return state.prices[providerId]?.price || (symbol && state.prices[symbol]?.price);
  });
}

async function refresh({ silent = false } = {}) {
  const ids = [...new Set(state.assets.filter((assetRow) => assetRow.assetType === "cryptocurrency").map((assetRow) => assetRow.externalAssetId || coin[assetRow.assetSymbol]).filter(Boolean))];
  if (!ids.length) {
    if (!silent) render();
    return false;
  }
  const cache = readJson(`${prefix()}:prices:USD`, {});
  if (silent && cache.updatedAt && Date.now() - new Date(cache.updatedAt) < 300000) {
    state.prices = cache.prices || {};
    if (hasFreshPrices(ids)) {
      state.updated = cache.updatedAt;
      return true;
    }
  }
  el.refresh.disabled = true;
  try {
    let next = {};
    try {
      next = await fetchCoinGecko(ids);
    } catch {}
    const missing = ids.filter((providerId) => !next[providerId]);
    if (missing.length) {
      try {
        next = { ...next, ...await fetchCoinbase(missing) };
      } catch {}
    }
    if (!Object.keys(next).length) throw new Error("No prices returned");
    state.prices = { ...state.prices, ...next };
    Object.entries(next).forEach(([providerId, value]) => {
      const symbol = coinSymbol[providerId];
      if (symbol) state.prices[symbol] = value;
    });
    state.updated = new Date().toISOString();
    savePrices();
    if (!silent) notify("Prices refreshed.", "success");
    return true;
  } catch {
    Object.keys(state.prices).forEach((providerId) => { state.prices[providerId].stale = true; });
    savePrices();
    if (!silent) notify("Live prices could not load. On localhost, run local-price-server.js or deploy to Vercel with an /api/price proxy.", "error");
    return false;
  } finally {
    el.refresh.disabled = false;
    if (!silent) render();
  }
}

function modal(element) {
  state.focus = document.activeElement;
  state.modal = element;
  element.classList.add("is-open");
  element.setAttribute("aria-hidden", "false");
  document.body.classList.add("auth-open");
  element.querySelector("input,select,button,textarea")?.focus();
}

function close() {
  if (!state.modal) return;
  state.modal.classList.remove("is-open");
  state.modal.setAttribute("aria-hidden", "true");
  state.modal = null;
  document.body.classList.remove("auth-open");
  state.focus?.focus?.();
}

function syncCatalogSelection(assetRow) {
  if (!el.catalog) return;
  el.catalog.value = assetRow?.externalAssetId || coin[assetRow?.assetSymbol] || "";
}

function openAsset(rowId = "", read = false) {
  el.assetForm.reset();
  el.assetMsg.textContent = "";
  const row = rowId ? state.assets.find((item) => item.id === rowId) : null;
  const fields = el.assetForm.elements;
  fields.id.value = row?.id || "";
  fields.assetName.value = row?.assetName || "";
  fields.assetSymbol.value = row?.assetSymbol || "";
  fields.assetType.value = row?.assetType || "cryptocurrency";
  fields.externalAssetId.value = row?.externalAssetId || coin[row?.assetSymbol] || "";
  fields.quantity.value = row?.quantity || "";
  fields.averagePurchasePrice.value = row?.averagePurchasePrice || "";
  fields.purchaseDate.value = row?.purchaseDate || key(new Date());
  fields.notes.value = row?.notes || "";
  syncCatalogSelection(row);
  $("#assetModalTitle").textContent = read ? "Asset details" : row ? "Edit asset" : "Add asset";
  [...el.assetForm.elements].forEach((field) => { if (field.name) field.disabled = read; });
  if (el.catalog) el.catalog.disabled = read;
  el.assetSubmit.hidden = read;
  modal(el.assetModal);
}

function openTrade(rowId = "") {
  renderAssetOptions();
  el.tradeForm.reset();
  el.tradeMsg.textContent = "";
  const row = rowId ? state.trades.find((item) => item.id === rowId) : null;
  const linkedAsset = asset(row?.assetId);
  const fields = el.tradeForm.elements;
  fields.id.value = row?.id || "";
  fields.assetId.value = row?.assetId || "";
  fields.assetInput.value = linkedAsset ? assetLabel(linkedAsset) : row?.assetSymbol || "";
  fields.tradeType.value = row?.tradeType || "long";
  fields.entryPrice.value = row?.entryPrice || "";
  fields.exitPrice.value = row?.exitPrice ?? "";
  fields.quantity.value = row?.quantity || "";
  fields.fees.value = row?.fees ?? 0;
  fields.openDate.value = row?.openDate || key(new Date());
  fields.closeDate.value = row?.closeDate || "";
  fields.status.value = row?.status || "open";
  fields.notes.value = row?.notes || "";
  $("#tradeModalTitle").textContent = row ? "Edit trade" : "Log trade";
  modal(el.tradeModal);
}

function renderAssetOptions() {
  el.tradeAssetList?.replaceChildren(...state.assets.map((row) => {
    const option = document.createElement("option");
    option.value = assetLabel(row);
    option.label = row.assetSymbol;
    return option;
  }));
}

function assetFromForm(formData) {
  const selected = catalog.find((item) => item.providerId === formData.get("externalAssetId"));
  const row = normalizeAsset({
    id: formData.get("id") || id("asset"),
    assetName: String(formData.get("assetName") || selected?.name || "").trim(),
    assetSymbol: String(formData.get("assetSymbol") || selected?.symbol || "").trim(),
    assetType: formData.get("assetType"),
    externalAssetId: String(formData.get("externalAssetId") || "").trim(),
    quantity: formData.get("quantity"),
    averagePurchasePrice: formData.get("averagePurchasePrice"),
    purchaseDate: formData.get("purchaseDate"),
    notes: String(formData.get("notes") || "").trim(),
  });
  if (!row.assetName) throw new Error("Asset name is required.");
  if (!row.assetSymbol) throw new Error("Symbol is required.");
  if (row.quantity <= 0) throw new Error("Quantity must be greater than zero.");
  if (row.averagePurchasePrice < 0) throw new Error("Average purchase price cannot be negative.");
  if (!parseDate(row.purchaseDate)) throw new Error("Purchase date must be valid.");
  if (row.assetType === "cryptocurrency" && !row.externalAssetId) row.externalAssetId = coin[row.assetSymbol] || "";
  return row;
}

function tradeAssetFromForm(formData) {
  const typed = String(formData.get("assetInput") || "").trim();
  const existingById = asset(formData.get("assetId"));
  if (existingById && (!typed || typed === assetLabel(existingById))) return existingById;
  if (!typed) throw new Error("Asset is required.");

  const symbolFromParentheses = typed.match(/\(([A-Z0-9.-]+)\)\s*$/i)?.[1];
  const symbol = cleanSymbol(symbolFromParentheses || typed.split(/\s+/)[0] || typed);
  if (!symbol) throw new Error("Asset needs at least one letter or number.");
  const normalizedTyped = typed.toLowerCase();
  const existing = state.assets.find((item) => {
    const labels = [assetLabel(item), item.assetName, item.assetSymbol].map((value) => String(value || "").toLowerCase());
    return labels.includes(normalizedTyped) || item.assetSymbol === symbol;
  });
  if (existing) return existing;

  const catalogItem = catalog.find((item) => item.symbol === symbol || item.name.toLowerCase() === normalizedTyped);
  const newAsset = normalizeAsset({
    assetName: catalogItem?.name || typed.replace(/\s*\([^)]+\)\s*$/, "").trim() || symbol,
    assetSymbol: catalogItem?.symbol || symbol,
    assetType: catalogItem ? "cryptocurrency" : "other",
    externalAssetId: catalogItem?.providerId || coin[symbol] || "",
    quantity: formData.get("quantity") || 1,
    averagePurchasePrice: formData.get("entryPrice") || 1,
    purchaseDate: formData.get("openDate") || key(new Date()),
  });
  state.assets.push(newAsset);
  return newAsset;
}

function tradeFromForm(formData) {
  const entryPrice = number(formData.get("entryPrice"));
  const exitPrice = formData.get("exitPrice") === "" ? null : number(formData.get("exitPrice"));
  const quantity = number(formData.get("quantity"));
  const status = formData.get("status");
  if (entryPrice <= 0) throw new Error("Entry price must be valid.");
  if (quantity <= 0) throw new Error("Quantity must be greater than zero.");
  if (status === "closed" && (!exitPrice || exitPrice <= 0)) throw new Error("Closed trades require an exit price.");
  if (status === "closed" && !formData.get("closeDate")) throw new Error("Closed trades require a close date.");

  const linkedAsset = tradeAssetFromForm(formData);
  const row = normalizeTrade({
    id: formData.get("id") || id("trade"),
    assetId: linkedAsset.id,
    assetSymbol: linkedAsset?.assetSymbol || "",
    tradeType: formData.get("tradeType"),
    entryPrice,
    exitPrice,
    quantity,
    fees: formData.get("fees"),
    openDate: formData.get("openDate"),
    closeDate: formData.get("closeDate"),
    status,
    notes: String(formData.get("notes") || "").trim(),
  });
  return row;
}

function ask(type, rowId, message) {
  state.pending = { type, rowId };
  $("#confirmMessage").textContent = message;
  modal(el.confirm);
}

function splitCsvLine(line) {
  const cells = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && line[index + 1] === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = splitCsvLine(lines[0]).map((header) => header.toLowerCase().replace(/[^a-z0-9]/g, ""));
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] || ""]));
  });
}

function field(row, names) {
  return names.map((name) => row[name.toLowerCase().replace(/[^a-z0-9]/g, "")]).find((value) => value !== undefined && value !== "") || "";
}

function normalizeCsvDate(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const numeric = Number(raw);
    if (numeric > 1000000000000) {
      const date = new Date(numeric);
      if (!Number.isNaN(date.getTime())) return key(date);
    }
    if (numeric > 1000000000) {
      const date = new Date(numeric * 1000);
      if (!Number.isNaN(date.getTime())) return key(date);
    }
    if (numeric > 20000 && numeric < 80000) {
      const excelDate = new Date(Math.round((numeric - 25569) * 86400 * 1000));
      if (!Number.isNaN(excelDate.getTime())) return key(excelDate);
    }
  }
  const dateTimeParts = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)?$/i);
  if (dateTimeParts) {
    const year = Number(dateTimeParts[3].length === 2 ? `20${dateTimeParts[3]}` : dateTimeParts[3]);
    const month = Number(dateTimeParts[1]);
    const day = Number(dateTimeParts[2]);
    const date = new Date(year, month - 1, day);
    if (!Number.isNaN(date.getTime())) return key(date);
  }
  const iso = parseDate(raw);
  if (iso) return key(iso);
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return key(parsed);
  const parts = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (!parts) return "";
  const year = Number(parts[3].length === 2 ? `20${parts[3]}` : parts[3]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? "" : key(date);
}

function csvDateField(row, names) {
  const wanted = names.map((name) => name.toLowerCase().replace(/[^a-z0-9]/g, ""));
  for (const [header, value] of Object.entries(row)) {
    const normalizedHeader = header.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!wanted.includes(normalizedHeader)) continue;
    const parsed = normalizeCsvDate(value);
    if (parsed) return parsed;
  }
  for (const [header, value] of Object.entries(row)) {
    const normalizedHeader = header.toLowerCase().replace(/[^a-z0-9]/g, "");
    const looksRelevant = wanted.some((name) => normalizedHeader.includes(name));
    if (!looksRelevant) continue;
    const parsed = normalizeCsvDate(value);
    if (parsed) return parsed;
  }
  return "";
}

async function importCsv(file) {
  const rows = parseCsv(await file.text());
  let imported = 0;
  let skipped = 0;
  rows.forEach((row) => {
    const symbol = cleanSymbol(field(row, ["symbol", "asset", "ticker", "coin", "instrument", "market", "pair"]));
    const pnl = field(row, ["pnl", "pl", "netpnl", "netpl", "profit", "profitloss", "realizedpnl", "realizedpl", "amount"]);
    const entry = field(row, ["buyPrice", "boughtPrice", "purchasePrice", "entryPrice", "entry", "entryprice", "openprice", "price", "avgprice"]);
    const exit = field(row, ["sellPrice", "soldPrice", "exitPrice", "exit", "exitprice", "closeprice", "closingprice"]);
    if (!symbol || (!pnl && !entry && !exit)) {
      skipped += 1;
      return;
    }
    let linkedAsset = state.assets.find((item) => item.assetSymbol === symbol);
    if (!linkedAsset) {
      const catalogItem = catalog.find((item) => item.symbol === symbol);
      const fallbackPrice = number(entry || exit) || 1;
      linkedAsset = normalizeAsset({
        assetName: catalogItem?.name || symbol,
        assetSymbol: symbol,
        assetType: catalogItem ? "cryptocurrency" : "trade-instrument",
        externalAssetId: catalogItem?.providerId || coin[symbol] || "",
        quantity: 1,
        averagePurchasePrice: fallbackPrice,
        purchaseDate: csvDateField(row, ["boughtTimestamp", "buyTimestamp", "purchaseTimestamp", "boughtTime", "buyTime", "purchaseTime", "boughtDate", "buyDate", "openDate", "openTime", "openingTime", "entryDate", "entryTime", "date", "tradeDate", "opened", "timestamp"]) || key(new Date()),
      });
      state.assets.push(linkedAsset);
    }
    const openDate = csvDateField(row, ["boughtTimestamp", "buyTimestamp", "purchaseTimestamp", "boughtTime", "buyTime", "purchaseTime", "boughtDate", "buyDate", "openDate", "openTime", "openingTime", "entryDate", "entryTime", "date", "tradeDate", "opened", "timestamp"]) || key(new Date());
    const closeDate = csvDateField(row, ["soldTimestamp", "sellTimestamp", "soldTime", "sellTime", "soldDate", "sellDate", "closeDate", "closeTime", "closingTime", "exitDate", "exitTime", "closedDate", "closedTime", "closed", "date", "tradeDate", "timestamp"]) || openDate;
    const hasPnl = pnl !== "";
    const hasExit = exit !== "";
    state.trades.push(normalizeTrade({
      assetId: linkedAsset.id,
      assetSymbol: symbol,
      tradeType: field(row, ["side", "type", "tradeType", "direction"]) || "long",
      entryPrice: number(entry) || linkedAsset.averagePurchasePrice || 1,
      exitPrice: hasExit ? exit : null,
      importedNetPnl: hasPnl ? pnl : null,
      quantity: field(row, ["quantity", "qty", "size", "shares", "contracts", "units"]) || 1,
      fees: field(row, ["fees", "fee", "commission"]) || 0,
      openDate,
      closeDate: hasPnl || hasExit ? closeDate : "",
      status: hasPnl || hasExit ? "closed" : "open",
      notes: field(row, ["notes", "note", "setup", "description"]),
    }));
    imported += 1;
  });
  saveLocal();
  await refresh({ silent: true });
  focusCalendarOnLatestTrade();
  render();
  notify(`Imported ${imported} trade${imported === 1 ? "" : "s"}${skipped ? `, skipped ${skipped}` : ""}.`, imported ? "success" : "error");
}

function fillCatalog() {
  if (!el.catalog) return;
  el.catalog.replaceChildren(Object.assign(document.createElement("option"), { value: "", textContent: "Select coin" }), ...catalog.map((item) => {
    const option = document.createElement("option");
    option.value = item.providerId;
    option.textContent = `${item.symbol} - ${item.name}`;
    option.dataset.symbol = item.symbol;
    option.dataset.name = item.name;
    return option;
  }));
}

function events() {
  el.tabs.forEach((tab) => tab.addEventListener("click", () => {
    const name = tab.dataset.dashboardTab;
    el.tabs.forEach((button) => {
      const active = button === tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    el.panels.forEach((panel) => {
      const active = panel.id === `${name}Preview`;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    });
  }));

  el.openAsset.addEventListener("click", () => openAsset());
  el.openTrade?.addEventListener("click", () => openTrade());
  el.refresh.addEventListener("click", () => refresh());
  $("#previousWeekButton").addEventListener("click", () => { state.month = startMonth(new Date(state.month.getFullYear(), state.month.getMonth() - 1, 1)); render(); });
  $("#nextWeekButton").addEventListener("click", () => { state.month = startMonth(new Date(state.month.getFullYear(), state.month.getMonth() + 1, 1)); render(); });
  $("#todayWeekButton").addEventListener("click", () => { state.month = startMonth(new Date()); render(); });
  [el.assetSearch, el.assetSort, el.assetOrder, el.tradeFilter, el.tradeSort].forEach((control) => control.addEventListener("input", render));

  el.catalog?.addEventListener("change", () => {
    const option = el.catalog.selectedOptions[0];
    const fields = el.assetForm.elements;
    fields.externalAssetId.value = el.catalog.value;
    if (option?.dataset.symbol) fields.assetSymbol.value = option.dataset.symbol;
    if (option?.dataset.name) fields.assetName.value = option.dataset.name;
    fields.assetType.value = el.catalog.value ? "cryptocurrency" : fields.assetType.value;
  });

  el.assetForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    el.assetSubmit.disabled = true;
    try {
      const row = assetFromForm(new FormData(el.assetForm));
      const index = state.assets.findIndex((item) => item.id === row.id);
      index >= 0 ? state.assets[index] = row : state.assets.push(row);
      saveLocal();
      close();
      await refresh({ silent: true });
      render();
      notify("Asset saved.", "success");
    } catch (error) {
      el.assetMsg.textContent = error.message;
      el.assetMsg.dataset.type = "error";
    } finally {
      el.assetSubmit.disabled = false;
    }
  });

  el.tradeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    el.tradeSubmit.disabled = true;
    try {
      const row = tradeFromForm(new FormData(el.tradeForm));
      const index = state.trades.findIndex((item) => item.id === row.id);
      index >= 0 ? state.trades[index] = row : state.trades.push(row);
      saveLocal();
      close();
      await refresh({ silent: true });
      focusCalendarOnLatestTrade();
      render();
      notify("Trade saved.", "success");
    } catch (error) {
      el.tradeMsg.textContent = error.message;
      el.tradeMsg.dataset.type = "error";
    } finally {
      el.tradeSubmit.disabled = false;
    }
  });

  el.confirmDelete.addEventListener("click", () => {
    if (!state.pending) return;
    if (state.pending.type === "asset") {
      state.assets = state.assets.filter((item) => item.id !== state.pending.rowId);
      state.trades = state.trades.filter((item) => item.assetId !== state.pending.rowId);
    } else {
      state.trades = state.trades.filter((item) => item.id !== state.pending.rowId);
    }
    saveLocal();
    close();
    render();
    state.pending = null;
    notify("Deleted.", "success");
  });

  el.csvButton.addEventListener("click", () => el.csv.click());
  el.csv.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (file) await importCsv(file);
    event.target.value = "";
  });

  $$("[data-close-modal]").forEach((button) => button.addEventListener("click", close));
  $$(".dashboard-modal").forEach((modalElement) => modalElement.addEventListener("click", (event) => { if (event.target === modalElement) close(); }));
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  el.logout.addEventListener("click", () => {
    saveLocal();
    localStorage.removeItem("insightLedgerUser");
    location.href = "index.html";
  });
  window.addEventListener("beforeunload", saveLocal);
}

function init() {
  fillCatalog();
  session();
  loadData();
  events();
  render();
  refresh({ silent: true }).then((ok) => { if (ok) render(); });
  setInterval(() => refresh({ silent: true }).then((ok) => { if (ok) render(); }), 600000);
}

init();
