const API_URL = "http://localhost:8000/api/dashboard";
const palette = ["#5877e8", "#3bb38a", "#f0a64a", "#a176df", "#e36c83", "#42a9be"];
const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const integerFormat = new Intl.NumberFormat("en-US");

const stateElement = document.getElementById("dashboard-state");
const contentElement = document.getElementById("dashboard-content");
const refreshButton = document.getElementById("refresh-button");

function svgElement(name, attributes = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}

function showState(message, isError = false) {
  stateElement.hidden = false;
  stateElement.className = isError ? "state-message error" : "state-message";
  stateElement.textContent = message;
  contentElement.hidden = true;
}

function setMetric(id, value, format = numberFormat) {
  document.getElementById(id).textContent = format.format(Number(value) || 0);
}

function renderSalesChart(sales) {
  const root = document.getElementById("sales-chart");
  root.replaceChildren();

  if (!sales.length || sales.every((item) => Number(item.revenue) === 0)) {
    root.innerHTML = '<div class="chart-empty">No sales recorded in this period</div>';
    return;
  }

  const width = 640;
  const height = 220;
  const left = 42;
  const right = 12;
  const top = 14;
  const bottom = 28;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maximum = Math.max(1, ...sales.map((item) => Number(item.revenue)));
  const tickInterval = Math.ceil((maximum * 1.1) / 4 / 10) * 10 || maximum;
  const roundedMaximum = tickInterval * 4;
  const svg = svgElement("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": "Revenue over the last six months" });
  const defs = svgElement("defs");
  const gradient = svgElement("linearGradient", { id: "sales-gradient", x1: "0", x2: "0", y1: "0", y2: "1" });
  gradient.append(svgElement("stop", { offset: "0%", "stop-color": "#7890f0", "stop-opacity": ".28" }));
  gradient.append(svgElement("stop", { offset: "100%", "stop-color": "#7890f0", "stop-opacity": ".01" }));
  defs.append(gradient);
  svg.append(defs);

  for (let index = 0; index <= 4; index += 1) {
    const y = top + (plotHeight / 4) * index;
    const value = roundedMaximum * (4 - index) / 4;
    svg.append(svgElement("line", { x1: left, x2: width - right, y1: y, y2: y, class: "grid-line" }));
    const label = svgElement("text", { x: left - 8, y: y + 3, "text-anchor": "end", class: "axis-label" });
    label.textContent = numberFormat.format(value);
    svg.append(label);
  }

  const points = sales.map((item, index) => ({
    x: left + (sales.length === 1 ? plotWidth / 2 : (plotWidth / (sales.length - 1)) * index),
    y: top + plotHeight - (Number(item.revenue) / roundedMaximum) * plotHeight,
    item,
  }));
  const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${top + plotHeight} L ${points[0].x} ${top + plotHeight} Z`;
  svg.append(svgElement("path", { d: areaPath, class: "area-fill" }));
  svg.append(svgElement("path", { d: linePath, class: "area-line" }));

  points.forEach((point) => {
    svg.append(svgElement("circle", { cx: point.x, cy: point.y, r: 4, class: "area-point" }));
    const label = svgElement("text", { x: point.x, y: height - 7, "text-anchor": "middle", class: "axis-label" });
    label.textContent = point.item.month;
    svg.append(label);
  });

  root.append(svg);
}

function renderCategoryChart(categories) {
  const chart = document.getElementById("category-chart");
  const legend = document.getElementById("category-legend");
  chart.replaceChildren();
  legend.replaceChildren();
  const activeCategories = categories.filter((category) => Number(category.revenue) > 0);
  const total = activeCategories.reduce((sum, category) => sum + Number(category.revenue), 0);

  if (!activeCategories.length) {
    chart.innerHTML = '<div class="chart-empty">No category sales yet</div>';
    return;
  }

  const svg = svgElement("svg", { viewBox: "0 0 180 180", role: "img", "aria-label": "Revenue by category" });
  const circumference = 2 * Math.PI * 62;
  let offset = 0;

  activeCategories.forEach((category, index) => {
    const value = Number(category.revenue);
    const length = (value / total) * circumference;
    const circle = svgElement("circle", {
      cx: "90",
      cy: "90",
      r: "62",
      fill: "none",
      stroke: palette[index % palette.length],
      "stroke-width": "22",
      "stroke-dasharray": `${length} ${circumference - length}`,
      "stroke-dashoffset": -offset,
      transform: "rotate(-90 90 90)",
    });
    svg.append(circle);
    offset += length;

    const item = document.createElement("div");
    item.className = "legend-item";
    const dot = document.createElement("span");
    dot.className = "legend-dot";
    dot.style.backgroundColor = palette[index % palette.length];
    const name = document.createElement("span");
    name.className = "legend-name";
    name.textContent = category.name;
    const amount = document.createElement("span");
    amount.className = "legend-value";
    amount.textContent = numberFormat.format(value);
    item.append(dot, name, amount);
    legend.append(item);
  });

  const totalLabel = svgElement("text", { x: "90", y: "87", class: "donut-total" });
  totalLabel.textContent = numberFormat.format(total);
  const caption = svgElement("text", { x: "90", y: "104", class: "donut-caption" });
  caption.textContent = "TOTAL REVENUE";
  svg.append(totalLabel, caption);
  chart.append(svg);
}

function renderTopProducts(products) {
  const root = document.getElementById("products-chart");
  root.replaceChildren();

  if (!products.length) {
    root.innerHTML = '<div class="chart-empty">No product sales recorded yet</div>';
    return;
  }

  const maximum = Math.max(...products.map((product) => Number(product.revenue)));
  products.forEach((product, index) => {
    const row = document.createElement("div");
    row.className = "product-row";
    const name = document.createElement("span");
    name.className = "product-name";
    name.textContent = product.name;
    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${maximum > 0 ? (Number(product.revenue) / maximum) * 100 : 0}%`;
    fill.style.background = `linear-gradient(90deg, ${palette[index % palette.length]}, #9aacf5)`;
    track.append(fill);
    const amount = document.createElement("span");
    amount.className = "product-value";
    amount.textContent = numberFormat.format(Number(product.revenue));
    row.append(name, track, amount);
    root.append(row);
  });
}

function renderDashboard(data) {
  setMetric("metric-revenue", data.summary.revenue);
  setMetric("metric-orders", data.summary.orders, integerFormat);
  setMetric("metric-products", data.summary.products, integerFormat);
  setMetric("metric-customers", data.summary.customers, integerFormat);
  renderSalesChart(data.monthly_sales);
  renderCategoryChart(data.category_sales);
  renderTopProducts(data.top_products);
  stateElement.hidden = true;
  contentElement.hidden = false;
}

async function loadDashboard() {
  refreshButton.disabled = true;
  showState("Loading your store data…");

  try {
    const response = await fetch(API_URL, { headers: { Accept: "application/json" } });
    if (!response.ok) {
      throw new Error(`The dashboard API returned HTTP ${response.status}.`);
    }

    renderDashboard(await response.json());
  } catch (error) {
    showState("Could not load dashboard data.", true);
    const detail = document.createElement("small");
    detail.textContent = `${error.message} Make sure the Laravel API and its database are running.`;
    stateElement.append(detail);
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener("click", loadDashboard);
loadDashboard();
