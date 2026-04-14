const express = require("express");
const fs = require("fs");
const path = require("path");
const app = express();

app.use(express.json());

function isAdminAuthenticated(req) {
  const cookieHeader = req.headers.cookie || "";
  return cookieHeader.split(";").some(part => part.trim() === "admin_auth=1");
}

app.use((req, res, next) => {
  const protectedPaths = ["/admin", "/admin.html", "/admin2", "/admin2.html"];
  if (protectedPaths.includes(req.path) && !isAdminAuthenticated(req)) {
    return res.redirect("/auth.html");
  }
  next();
});

app.use(express.static("public"));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "customer.html"));
});

app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.get("/admin2", (req, res) => {
  res.redirect("/admin");
});

app.get("/admin2.html", (req, res) => {
  res.redirect("/admin");
});

const DB = "./data.json";
const PASS_DB = "./pass.json";

function read(){
  return JSON.parse(fs.readFileSync(DB));
}

function write(data){
  fs.writeFileSync(DB, JSON.stringify(data, null, 2));
}

function readPass(){
  if (!fs.existsSync(PASS_DB)) {
    const defaults = { username: "admin", password: "admin123" };
    fs.writeFileSync(PASS_DB, JSON.stringify(defaults, null, 2));
    return defaults;
  }
  return JSON.parse(fs.readFileSync(PASS_DB));
}

/* ================= FULL DATA API ================= */

app.get("/api/data", (req, res) => {
  res.json(read());
});

app.post("/api/data", (req, res) => {
  write(req.body || { items: [], transactions: [] });
  res.json({ msg: "saved" });
});

/* ================= AUTH ================= */

app.post("/api/admin-auth", (req, res) => {
  const { username, password } = req.body || {};
  const creds = readPass();
  const user = String(username || "").trim();
  const pass = String(password || "").trim();
  const storedUser = String(creds.username || "").trim();
  const storedPass = String(creds.password || "").trim();
  const ok = user === storedUser && pass === storedPass;
  if (!ok) {
    return res.status(401).json({ ok: false, msg: "Invalid credentials" });
  }
  res.setHeader("Set-Cookie", "admin_auth=1; Path=/; HttpOnly; SameSite=Lax");
  res.json({ ok: true });
});


/* ================= ITEMS ================= */

app.get("/items",(req,res)=>{
  res.json(read().items);
});

app.post("/items",(req,res)=>{
  let db = read();
  db.items.push({ id: Date.now(), ...req.body });
  write(db);
  res.json({msg:"added"});
});

app.put("/items/:id",(req,res)=>{
  let db = read();
  db.items = db.items.map(i =>
    i.id == req.params.id ? { ...i, ...req.body } : i
  );
  write(db);
  res.json({msg:"updated"});
});

app.delete("/items/:id",(req,res)=>{
  let db = read();
  db.items = db.items.filter(i => i.id != req.params.id);
  write(db);
  res.json({msg:"deleted"});
});

/* ================= CHECKOUT ================= */

app.post("/checkout",(req,res)=>{
  let db = read();

  db.transactions.push({
    id: Date.now(),
    items: req.body.items,
    total: req.body.total,
    date: new Date()
  });

  write(db);
  res.json({msg:"saved"});
});

app.listen(3000, ()=>console.log("http://localhost:3000"));