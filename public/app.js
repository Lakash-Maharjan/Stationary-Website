
let cart = [];
let inventory = [];

function showDialog(message, title = "Notice"){
  const overlay = document.getElementById("dialog-overlay");
  const titleEl = document.getElementById("dialog-title");
  const messageEl = document.getElementById("dialog-message");
  const actionsEl = document.getElementById("dialog-actions");
  if (!overlay || !titleEl || !messageEl || !actionsEl) return;

  titleEl.textContent = title;
  messageEl.textContent = message;
  actionsEl.innerHTML = `<button class="dialog-btn primary" onclick="closeDialog()">OK</button>`;
  overlay.classList.add("show");
}

function showConfirm(message, onYes, title = "Confirm"){
  const overlay = document.getElementById("dialog-overlay");
  const titleEl = document.getElementById("dialog-title");
  const messageEl = document.getElementById("dialog-message");
  const actionsEl = document.getElementById("dialog-actions");
  if (!overlay || !titleEl || !messageEl || !actionsEl) return;

  titleEl.textContent = title;
  messageEl.textContent = message;
  actionsEl.innerHTML = `
    <button class="dialog-btn" onclick="closeDialog()">Cancel</button>
    <button class="dialog-btn primary" id="dialog-ok-btn">Yes</button>
  `;
  overlay.classList.add("show");
  const okBtn = document.getElementById("dialog-ok-btn");
  if (okBtn) {
    okBtn.onclick = () => {
      closeDialog();
      if (typeof onYes === "function") onYes();
    };
  }
}

function closeDialog(){
  const overlay = document.getElementById("dialog-overlay");
  if (overlay) overlay.classList.remove("show");
}

/* ================= LOAD ================= */

async function load(){
  let res = await fetch("/items");
  let data = await res.json();
  inventory = Array.isArray(data) ? data : [];
  render(inventory);
}

/* ================= RENDER ================= */

function render(data){

  let search = document.getElementById("search")?.value?.toLowerCase() || "";
  let category = document.getElementById("categoryFilter")?.value || "all";
  let sort = document.getElementById("sort")?.value || "default";

  updateCategoryFilter(data);

  let filtered = data.filter(i => {
    const matchesSearch = i.name.toLowerCase().includes(search);
    const matchesCategory = category === "all" ? true : String(i.category || "") === category;
    return matchesSearch && matchesCategory;
  });

  if (sort === "name-asc") filtered.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "name-desc") filtered.sort((a, b) => b.name.localeCompare(a.name));
  if (sort === "price-asc") filtered.sort((a, b) => Number(a.price) - Number(b.price));
  if (sort === "price-desc") filtered.sort((a, b) => Number(b.price) - Number(a.price));
  if (sort === "stock-asc") filtered.sort((a, b) => Number(a.stock || 0) - Number(b.stock || 0));
  if (sort === "stock-desc") filtered.sort((a, b) => Number(b.stock || 0) - Number(a.stock || 0));

  let html = "";

  filtered.forEach(i=>{
    const stock = Number(i.stock || 0);
    const outOfStock = stock <= 0;
    html += `
    <div class="card">
      <h3>${i.name}</h3>
      <p>${i.category}</p>
      <p>₹${i.price}</p>
      <p>${outOfStock ? "Out of stock" : `In stock: ${stock}`}</p>

      <button class="btn-blue" onclick="addToCartById(${i.id})" ${outOfStock ? "disabled" : ""}>
        Add
      </button>
    </div>`;
  });

  document.getElementById("items").innerHTML = html || "<p>No items found.</p>";

  renderAdmin(data);
}

function updateCategoryFilter(data){
  const sel = document.getElementById("categoryFilter");
  if (!sel) return;
  const current = sel.value || "all";
  const categories = [...new Set(data.map(i => String(i.category || "Uncategorized")))].sort((a, b) => a.localeCompare(b));
  sel.innerHTML = `<option value="all">All Categories</option>` +
    categories.map(c => `<option value="${c}">${c}</option>`).join("");
  if (current === "all" || categories.includes(current)) {
    sel.value = current;
  }
}

/* ================= ADD ITEM ================= */

async function addItem(){

  let item = {
    name: name.value,
    category: category.value,
    price: price.value,
    stock: stock.value
  };

  await fetch("/items",{
    method:"POST",
    headers:{ "Content-Type":"application/json" },
    body: JSON.stringify(item)
  });

  load();
}

/* ================= DELETE ================= */

async function deleteItem(id){

  await fetch("/items/"+id,{
    method:"DELETE"
  });

  load();
}

/* ================= EDIT ================= */

async function editItem(id){

  let name = prompt("New name");
  let price = prompt("New price");

  await fetch("/items/"+id,{
    method:"PUT",
    headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({name,price})
  });

  load();
}

/* ================= ADMIN ================= */

function renderAdmin(data){
  const adminEl = document.getElementById("adminItems");
  if (!adminEl) return;

  let html = "";

  data.forEach(i=>{
    html += `
    <div class="card">

      <h3>${i.name}</h3>
      <p>₹${i.price}</p>

      <button class="btn-blue" onclick="editItem(${i.id})">Edit</button>
      <button class="btn-red" onclick="deleteItem(${i.id})">Delete</button>

    </div>`;
  });

  adminEl.innerHTML = html;
}

/* ================= CART ================= */

function addToCart(item){
  const stock = Number(item.stock || 0);
  if (stock <= 0) {
    showDialog("This item is out of stock.", "Out of Stock");
    return;
  }

  const existing = cart.find(c => c.id === item.id);
  if (existing) {
    if (existing.qty >= stock) {
      showDialog("You have reached the maximum available stock for this item.");
      return;
    }
    existing.qty += 1;
  } else {
    cart.push({ ...item, qty: 1 });
  }
  renderCart();
}

function addToCartById(id){
  const item = inventory.find(i => i.id === id);
  if (!item) {
    showDialog("Item not found.");
    return;
  }
  addToCart(item);
}

function renderCart(){

  let html = "";
  let total = 0;

  cart.forEach((c,i)=>{
    const qty = Number(c.qty || 1);
    const lineTotal = Number(c.price) * qty;
    total += lineTotal;
    const inv = inventory.find(it => it.id === c.id);
    const stock = Number(inv?.stock || 0);
    const canInc = qty < stock;

    html += `
    <p>
      ${c.name} - ₹${c.price} x ${qty} = ₹${lineTotal}
      <span>
        <button onclick="changeQty(${i}, -1)">-</button>
        <button onclick="changeQty(${i}, 1)" ${canInc ? "" : "disabled"}>+</button>
        <button onclick="remove(${i})">X</button>
      </span>
    </p>`;
  });

  document.getElementById("cart").innerHTML = html || "<p>Cart is empty.</p>";
  document.getElementById("total").innerText = total;
}

function remove(i){
  cart.splice(i,1);
  renderCart();
}

function changeQty(i, delta){
  const current = cart[i];
  if (!current) return;
  const inv = inventory.find(it => it.id === current.id);
  const stock = Number(inv?.stock || 0);
  const nextQty = Number(current.qty || 1) + delta;
  if (nextQty <= 0) {
    remove(i);
    return;
  }
  if (nextQty > stock) {
    showDialog("Cannot increase quantity. Not enough stock.");
    return;
  }
  current.qty = nextQty;
  renderCart();
}

function clearCart(){
  if (!cart.length) return;

  showConfirm("Clear all items from cart?", () => {
    cart = [];
    renderCart();
    showDialog("Cart cleared successfully.", "Done");
  });
}

function openAdminAuth(){
  window.location.href = "/auth.html";
}

/* ================= INIT ================= */

load();