// script.js
/* ========= CONFIG ========= */
const PIN = "2468";
const TOTAL_FUND = 11288;

// We'll fill this once Firebase has loaded
let FS = null;

async function waitForFirebase() {
  // Wait until index.html exposes window.fs + window.db
  while (!window.fs || !window.db) {
    await new Promise(r => setTimeout(r, 20));
  }
  // If sign-in promise was exposed, wait for it too (prevents 400 errors)
  if (window.firebaseSignIn) {
    try { await window.firebaseSignIn; } catch (e) { console.error(e); }
  }
  FS = window.fs; // cache the helpers
}

/* ===== Firestore state layer ===== */
let stateRef, stateCache = {};

async function initCloudState() {
  await waitForFirebase(); // <-- ensure FS & auth exist

  // Single shared doc
  stateRef = window.stateRef || (window.stateRef = FS.doc(window.db, "apps", "vaishnavi"));

  // First load
  const snap = await FS.getDoc(stateRef);
  stateCache = snap.exists() ? snap.data() : {};

  // Live updates
  FS.onSnapshot(stateRef, (s) => {
    stateCache = s.data() || {};
    try {
      if (typeof renderAll === "function") renderAll();
      if (typeof updateTopBalance === "function") updateTopBalance();
    } catch {}
  });
}

// Drop-in replacements for your existing save/load
async function save(key, val) {
  stateCache = { ...stateCache, [key]: val };
  await FS.setDoc(stateRef, { [key]: val }, { merge: true });
}

function load(key, fallback) {
  return (stateCache[key] ?? fallback);
}


/* ========= THEME MANAGEMENT ========= */
function initTheme() {
  const themeToggle = $('#theme-toggle');
  const currentTheme = localStorage.getItem('theme') || 'light';
  
  // Set initial theme
  document.documentElement.setAttribute('data-theme', currentTheme);
  
  // Update toggle button state
  updateThemeToggle(currentTheme);
  
  // Add click event listener
  themeToggle.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    // Update theme
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    // Update toggle button
    updateThemeToggle(newTheme);
    
    // Add a subtle animation effect
    document.body.style.transform = 'scale(0.98)';
    setTimeout(() => {
      document.body.style.transform = 'scale(1)';
    }, 150);
  });
}

function updateThemeToggle(theme) {
  const themeToggle = $('#theme-toggle');
  if (theme === 'dark') {
    themeToggle.setAttribute('aria-label', 'Switch to light mode');
  } else {
    themeToggle.setAttribute('aria-label', 'Switch to dark mode');
  }
}

const PEOPLE = [
  "GADDAM / NIKHITHA RED",
  "ALLENKI / KEERTHI",
  "KOLIPYAKA / KALYAN RED",
  "MANDE / DINESH KUMAR",
  "ADHULA / SRIKANTH",
  "ANKENAPALLY / ABHISH",
  "JAIDI / SEVIKA",
  "NAREDLA / VAISHNAVI",
  "VALLAKONDA / PRASHAN",
  "JAIDI / TEJASWI REDDY",
  "CHINNOLLA / CHARAN RED",
  "PATLOORI / SRINIKA",
  "LAMBU / SRIJA",
  "NAKKALA / VIVEK REDDY",
  "VELPOOR / THIRUMALA",
  "SANDEEP",
  "PRUDHVI"
];

/* ========= UTIL ========= */
const $ = (sel, ctx=document) => ctx.querySelector(sel);
const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));
const fmtMoney = (n) => `$${(Number(n)||0).toLocaleString(undefined,{minimumFractionDigits:2, maximumFractionDigits:2})}`;
const confirmPin = () => {
  const entry = prompt("Enter PIN for Vaishnavi:");
  return entry === PIN;
};
const toast = (msg) => alert(msg); // lightweight

/* ========= NAV / SECTIONS ========= */
function showSection(id){
  $$('.section').forEach(s=>s.classList.add('hidden'));
  $('#home').classList.add('hidden');
  $(`#${id}`).classList.remove('hidden');
  window.scrollTo({top:0, behavior:'smooth'});
}
function goHome(){
  $$('.section').forEach(s=>s.classList.add('hidden'));
  $('#home').classList.remove('hidden');
}

/* ========= BALANCE (Top Right) ========= */
function getLedgerEntries(){
  return load('ledgerEntries', Array.from({length:50}, (_,i)=>({
    sno:i+1, by:"", amount:"", reason:"", pic:""
  })));
}
function setLedgerEntries(arr){
  save('ledgerEntries', arr);
}
function calcTotalSpent(){
  return getLedgerEntries().reduce((sum, r)=> sum + (Number(r.amount)||0), 0);
}
function calcTotalDuesPaid(){
  const duesPaid = getDuesPaid();
  return Object.values(duesPaid).reduce((sum, amount) => sum + (Number(amount) || 0), 0);
}
function updateTopBalance(){
  const totalDuesPaid = calcTotalDuesPaid();
  const totalSpent = calcTotalSpent();
  const moneyLeft = totalDuesPaid - totalSpent;
  $('#current-balance').textContent = fmtMoney(moneyLeft);
  $('#money-left') && ($('#money-left').textContent = fmtMoney(moneyLeft));
}

/* ========= PAY BILLS -> DUES TABLE ========= */
function getDuesAmount(){
  return load('duesAmount', 664);
}
function setDuesAmount(amount){
  save('duesAmount', amount);
}

function getDuesPaid(){
  // map name -> amount paid
  return load('duesPaid', Object.fromEntries(PEOPLE.map(n=>[n,0])));
}
function setDuesPaid(map){
  save('duesPaid', map);
}
function renderDuesTable(){
  const tbody = $('#dues-table tbody');
  tbody.innerHTML = '';
  const paid = getDuesPaid();
  const duesAmount = getDuesAmount();
  PEOPLE.forEach((name, idx)=>{
    const tr = document.createElement('tr');

    const tdSno = document.createElement('td'); tdSno.textContent = (idx+1);
    const tdName = document.createElement('td'); tdName.textContent = name;

    const tdPaid = document.createElement('td');
    const inp = document.createElement('input');
    inp.type = 'number'; inp.min = '0'; inp.step = '0.01'; inp.value = paid[name] ?? 0;
    inp.addEventListener('input', ()=>{
      const map = getDuesPaid();
      map[name] = Number(inp.value)||0;
      setDuesPaid(map);
      // update row values
      const pending = Math.max(duesAmount - (Number(inp.value)||0), 0);
      tdPending.textContent = fmtMoney(pending);
      tdStatus.innerHTML = pending <= 0 ? `<span class="status-paid">PAID</span>` : `<span class="status-pending">PENDING</span>`;
      // update top balance
      updateTopBalance();
    });
    tdPaid.appendChild(inp);

    const tdPending = document.createElement('td');
    const pendingVal = Math.max(duesAmount - (Number(paid[name])||0), 0);
    tdPending.textContent = fmtMoney(pendingVal);

    const tdStatus = document.createElement('td');
    tdStatus.innerHTML = pendingVal <= 0 ? `<span class="status-paid">PAID</span>` : `<span class="status-pending">PENDING</span>`;

    tr.append(tdSno, tdName, tdPaid, tdPending, tdStatus);
    tbody.appendChild(tr);
  });
}
function handleShowPending(){
  if (!confirmPin()) { toast("Incorrect PIN."); return; }
  const paid = getDuesPaid();
  const duesAmount = getDuesAmount();
  const list = Object.entries(paid)
    .map(([name, amt]) => ({name, pending: Math.max(duesAmount - (Number(amt)||0), 0)}))
    .filter(x=>x.pending>0)
    .sort((a,b)=> b.pending - a.pending);

  const wrap = $('#pending-list');
  wrap.innerHTML = '';
  if (list.length===0){
    wrap.innerHTML = `<div class="pending-item"><span>All settled 🎉</span><span>₹0.00</span></div>`;
  } else {
    list.forEach(item=>{
      const div = document.createElement('div');
      div.className = 'pending-item';
      div.innerHTML = `<span>${item.name}</span><span>${fmtMoney(item.pending)} pending</span>`;
      wrap.appendChild(div);
    });
  }
  $('#pending-modal').showModal();
}

/* ========= ENHANCED BILLS NEED (EXPENSE SPLITTING & SETTLEMENT) ========= */
function getBNInput(){
  return load('bnInput', Array.from({length:10}, (_,i)=>({
    sno:i+1, name:"", amount:"", reason:"", pic:""
  })));
}
function setBNInput(rows){ save('bnInput', rows); }

function getBNAuto(){
  // map name -> net position (positive = owes money, negative = should receive money)
  return load('bnAuto', Object.fromEntries(PEOPLE.map(n=>[n,0])));
}
function setBNAuto(map){ save('bnAuto', map); }

function recomputeBNAuto(){
  // Reset all positions
  const netPositions = Object.fromEntries(PEOPLE.map(n=>[n,0]));
  const rows = getBNInput();
  let totalExpenses = 0;

  // Process each expense entry
  rows.forEach(r=>{
    const payer = r.name; // Now using exact match from dropdown
    const amt = Number(r.amount)||0;
    if (!payer || amt<=0) return;
    
    totalExpenses += amt;
    const perPersonShare = amt / PEOPLE.length; // Divide equally among all 17 people
    
    // Since we're using dropdown, payer will always be in the PEOPLE list
    const payerIndex = PEOPLE.findIndex(n => n === payer);
    
    if (payerIndex !== -1) {
      // Payer is in the list - they keep their share, others owe their portion
      PEOPLE.forEach((person, index) => {
        if (index === payerIndex) {
          // Payer: they spent the money, so they should receive (amt - perPersonShare)
          netPositions[person] += (amt - perPersonShare);
        } else {
          // Others: they owe their share
          netPositions[person] += perPersonShare;
        }
      });
    }
  });

  setBNAuto(netPositions);
  updateSettlementStats(totalExpenses);
  renderSettlementTable();
}

function updateSettlementStats(totalExpenses) {
  const perPersonShare = totalExpenses / PEOPLE.length;
  const netPositions = getBNAuto();
  const peopleOwing = Object.values(netPositions).filter(pos => pos > 0.01).length;
  
  $('#total-expenses').textContent = fmtMoney(totalExpenses);
  $('#per-person-share').textContent = fmtMoney(perPersonShare);
  $('#people-owing').textContent = peopleOwing;
}

function renderBNTables(){
  // Table 1
  const tbody1 = $('#bn-input tbody');
  tbody1.innerHTML = '';
  const rows = getBNInput();
  rows.forEach((r, idx)=>{
    const tr = document.createElement('tr');

    const tdSno = document.createElement('td'); tdSno.textContent = r.sno;

    const tdName = document.createElement('td');
    const selectName = document.createElement('select');
    selectName.addEventListener('change', ()=>{ 
      rows[idx].name = selectName.value; 
      setBNInput(rows); 
      recomputeBNAuto(); 
      renderBNAuto(); 
    });

    // Add default option
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'Select person...';
    defaultOption.disabled = true;
    defaultOption.selected = !r.name;
    selectName.appendChild(defaultOption);

    // Add all 17 people as options
    PEOPLE.forEach(person => {
      const option = document.createElement('option');
      option.value = person;
      option.textContent = person;
      if (r.name === person) {
        option.selected = true;
      }
      selectName.appendChild(option);
    });

    const tdAmt = document.createElement('td');
    const inAmt = document.createElement('input'); inAmt.type='number'; inAmt.step='0.01'; inAmt.min='0'; inAmt.value = r.amount;
    inAmt.placeholder = "0.00";
    inAmt.addEventListener('input', ()=>{ 
      rows[idx].amount = inAmt.value; 
      setBNInput(rows); 
      recomputeBNAuto(); 
      renderBNAuto(); 
    });

    const tdReason = document.createElement('td');
    const inReason = document.createElement('input'); inReason.type='text'; inReason.value = r.reason;
    inReason.placeholder = "What was this for?";
    inReason.addEventListener('input', ()=>{ rows[idx].reason = inReason.value; setBNInput(rows); });

    const tdPic = document.createElement('td');
    const inPic = document.createElement('input'); inPic.type='url'; inPic.placeholder="https://image...";
    inPic.value = r.pic;
    inPic.addEventListener('input', ()=>{ rows[idx].pic = inPic.value; setBNInput(rows); });

    tdName.appendChild(selectName); tdAmt.appendChild(inAmt); tdReason.appendChild(inReason); tdPic.appendChild(inPic);
    tr.append(tdSno, tdName, tdAmt, tdReason, tdPic);
    tbody1.appendChild(tr);
  });

  // Table 2
  renderBNAuto();
}

function renderBNAuto(){
  const tbody2 = $('#bn-auto tbody');
  tbody2.innerHTML = '';
  const netPositions = getBNAuto();
  
  PEOPLE.forEach(name=>{
    const tr = document.createElement('tr');
    const tdN = document.createElement('td'); 
    tdN.textContent = name;
    tdN.style.fontWeight = '600';
    
    const tdOwed = document.createElement('td');
    const owedAmount = Math.max(netPositions[name] || 0, 0);
    tdOwed.textContent = fmtMoney(owedAmount);
    if (owedAmount > 0.01) {
      tdOwed.className = 'balance-negative';
    }
    
    const tdNet = document.createElement('td');
    const netAmount = netPositions[name] || 0;
    tdNet.textContent = fmtMoney(Math.abs(netAmount));
    
    // Color code the net position
    if (netAmount > 0.01) {
      tdNet.className = 'balance-negative'; // Owing money
    } else if (netAmount < -0.01) {
      tdNet.className = 'balance-positive'; // Should receive money
    } else {
      tdNet.className = 'balance-zero'; // Balanced
    }
    
    const tdStatus = document.createElement('td');
    let statusText, statusClass;
    if (netAmount > 0.01) {
      statusText = 'Owing';
      statusClass = 'status-owing';
    } else if (netAmount < -0.01) {
      statusText = 'Receiving';
      statusClass = 'status-receiving';
    } else {
      statusText = 'Balanced';
      statusClass = 'status-balanced';
    }
    tdStatus.textContent = statusText;
    tdStatus.className = statusClass;
    
    tr.append(tdN, tdOwed, tdNet, tdStatus);
    tbody2.appendChild(tr);
  });
}

function renderSettlementTable() {
  const tbody = $('#settlement-table tbody');
  tbody.innerHTML = '';
  
  const netPositions = getBNAuto();
  const settlements = calculateSettlements(netPositions);
  
  // Update settlements needed count
  $('#settlements-needed').textContent = settlements.length;
  
  if (settlements.length === 0) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td colspan="5" style="text-align: center; color: var(--muted); font-style: italic; padding: 2rem;">All accounts are balanced! 🎉</td>';
    tbody.appendChild(tr);
    return;
  }
  
  settlements.forEach((settlement, index) => {
    const tr = document.createElement('tr');
    tr.className = 'settlement-row';
    
    const tdNumber = document.createElement('td');
    tdNumber.textContent = index + 1;
    tdNumber.className = 'settlement-number';
    
    const tdFrom = document.createElement('td');
    tdFrom.textContent = settlement.from;
    tdFrom.className = 'payer-name';
    
    const tdTo = document.createElement('td');
    tdTo.textContent = settlement.to;
    tdTo.className = 'receiver-name';
    
    const tdAmount = document.createElement('td');
    tdAmount.textContent = fmtMoney(settlement.amount);
    tdAmount.className = 'settlement-amount';
    
    const tdAction = document.createElement('td');
    tdAction.textContent = `Pay ${fmtMoney(settlement.amount)}`;
    tdAction.className = 'settlement-action';
    
    tr.append(tdNumber, tdFrom, tdTo, tdAmount, tdAction);
    tbody.appendChild(tr);
  });
}

function calculateSettlements(netPositions) {
  const settlements = [];
  const positions = Object.entries(netPositions).map(([name, amount]) => ({ name, amount }));
  
  // Separate creditors (should receive money) and debtors (owe money)
  const creditors = positions.filter(p => p.amount < -0.01).sort((a, b) => a.amount - b.amount);
  const debtors = positions.filter(p => p.amount > 0.01).sort((a, b) => b.amount - a.amount);
  
  let creditorIndex = 0;
  let debtorIndex = 0;
  
  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];
    
    const settlementAmount = Math.min(Math.abs(creditor.amount), debtor.amount);
    
    if (settlementAmount > 0.01) {
      settlements.push({
        from: debtor.name,
        to: creditor.name,
        amount: settlementAmount,
        reason: `Settlement ${settlements.length + 1}`
      });
      
      // Update positions
      creditor.amount += settlementAmount;
      debtor.amount -= settlementAmount;
      
      // Move to next creditor/debtor if current one is settled
      if (Math.abs(creditor.amount) < 0.01) creditorIndex++;
      if (debtor.amount < 0.01) debtorIndex++;
    } else {
      break;
    }
  }
  
  return settlements;
}

/* ========= UPDATE BILLS (LEDGER, 50 rows) ========= */
function renderLedger(){
  const tbody = $('#ledger tbody');
  tbody.innerHTML = '';
  const rows = getLedgerEntries();
  rows.forEach((r, idx)=>{
    const tr = document.createElement('tr');

    const cSno = document.createElement('td'); cSno.textContent = r.sno;

    const cBy = document.createElement('td');
    const selectBy = document.createElement('select');
    selectBy.addEventListener('change', ()=>{ 
      rows[idx].by = selectBy.value; 
      setLedgerEntries(rows); 
    });

    // Add default option
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'Select person...';
    defaultOption.disabled = true;
    defaultOption.selected = !r.by;
    selectBy.appendChild(defaultOption);

    // Add the three names as options
    const names = ['SRIJA', 'TEJASWI', 'KEERTHI'];
    names.forEach(name => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      if (r.by === name) {
        option.selected = true;
      }
      selectBy.appendChild(option);
    });

    const cAmt = document.createElement('td');
    const inAmt = document.createElement('input'); inAmt.type='number'; inAmt.step='0.01'; inAmt.min='0'; inAmt.value = r.amount;
    inAmt.addEventListener('input', ()=>{ rows[idx].amount = inAmt.value; setLedgerEntries(rows); updateTopBalance(); });

    const cReason = document.createElement('td');
    const inReason = document.createElement('input'); inReason.type='text'; inReason.value = r.reason;
    inReason.addEventListener('input', ()=>{ rows[idx].reason = inReason.value; setLedgerEntries(rows); });

    const cPic = document.createElement('td');
    const inPic = document.createElement('input'); inPic.type='url'; inPic.placeholder="https://image...";
    inPic.value = r.pic;
    inPic.addEventListener('input', ()=>{ rows[idx].pic = inPic.value; setLedgerEntries(rows); });

    cBy.appendChild(selectBy); cAmt.appendChild(inAmt); cReason.appendChild(inReason); cPic.appendChild(inPic);
    tr.append(cSno, cBy, cAmt, cReason, cPic);
    tbody.appendChild(tr);
  });
  updateTopBalance();
}

/* ========= EVENTS / INIT ========= */
function initNav(){
  // Home action buttons
  $$('#home .actions .btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const target = btn.getAttribute('data-target');
      showSection(target);
    });
  });

  // PAY BILLS unlock button
  $('#unlock-pay-bills').addEventListener('click', ()=>{
    if (!confirmPin()){ toast("Incorrect PIN."); return; }
    $('#pay-bills-locked').classList.add('hidden');
    $('#dues-area').classList.remove('hidden');
    renderDuesTable();
  });

  // Dues amount input
  $('#dues-amount').addEventListener('input', ()=>{
    const amount = Number($('#dues-amount').value) || 0;
    setDuesAmount(amount);
    renderDuesTable();
    updateTopBalance();
  });

  // Remove click functionality from flowchart names (KEERTHI, TEJASWI, SRIJA)
  $$('.flowchart .small-node').forEach(node=>{
    node.style.cursor = 'default';
    // Remove any existing click listeners by replacing the element
    const newElement = node.cloneNode(true);
    node.parentNode.replaceChild(newElement, node);
  });

  // Show pending (PIN gated)
  $('#show-pending-btn').addEventListener('click', handleShowPending);

  // Bills Need unlock
  $('#unlock-bills-need').addEventListener('click', ()=>{
    if (!confirmPin()){ toast("Incorrect PIN."); return; }
    $('#bills-need-locked').classList.add('hidden');
    $('#bills-need-content').classList.remove('hidden');
    renderBNTables();
    recomputeBNAuto();
  });

  // Update Bills unlock
  $('#unlock-update-bills').addEventListener('click', ()=>{
    if (!confirmPin()){ toast("Incorrect PIN."); return; }
    $('#update-bills-locked').classList.add('hidden');
    $('#update-bills-content').classList.remove('hidden');
  });

  // Back button functionality
  $('#back-from-pay-bills').addEventListener('click', goHome);
  $('#back-from-bills-need').addEventListener('click', goHome);
  $('#back-from-update-bills').addEventListener('click', goHome);
}

function ensureStorageDefaults(){
  // Dues
  const dues = getDuesPaid();
  setDuesPaid(dues);
  const duesAmount = getDuesAmount();
  setDuesAmount(duesAmount);
  // Set the input value
  $('#dues-amount').value = duesAmount;
  // Bills Need
  setBNInput(getBNInput());
  recomputeBNAuto();
  // Ledger
  setLedgerEntries(getLedgerEntries());
}

function renderAll(){
  renderDuesTable(); // not visible until unlocked, but OK
  renderBNTables();
  renderLedger();
  updateTopBalance();
}

document.addEventListener('DOMContentLoaded', async ()=>{
  await initCloudState();       // <-- wait for Firestore
  initTheme();
  ensureStorageDefaults();
  initNav();
  renderAll();
});

/* ========= OPTIONAL: keyboard shortcuts ========= */
document.addEventListener('keydown', (e)=>{
  if (e.key.toLowerCase() === 'h') goHome();
  if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    $('#theme-toggle').click();
  }
  if (e.key === 'Escape') {
    // Check if any section is visible (not home)
    const visibleSection = document.querySelector('.section:not(.hidden)');
    if (visibleSection && visibleSection.id !== 'home') {
      goHome();
    }
  }
});