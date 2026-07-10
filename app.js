// --- STATE MANAGEMENT & INITIALIZATION ---
let employees = [];
let workLogs = [];

// Chart instances
let dailyChartInstance = null;
let statusChartInstance = null;

// Realtime loop interval ID
let activeTickerInterval = null;

// Form Modes: 'realtime' or 'manual'
let activeFormMode = 'realtime';

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  initTheme();
  setupEventListeners();
  navigateToTab('dashboard'); // Start on dashboard
  updateDateText();
  renderAll();
  startActiveTickers(); // Start ticking active shifts
});

// Load Data from LocalStorage (or inject sample data if empty)
function loadData() {
  const savedEmployees = localStorage.getItem('work_time_employees');
  const savedLogs = localStorage.getItem('work_time_logs');

  if (savedEmployees && savedLogs) {
    employees = JSON.parse(savedEmployees);
    workLogs = JSON.parse(savedLogs);
  } else {
    // Inject Sample Data for First-Time Wow Effect!
    employees = [
      { id: 'emp_1', name: 'สมชาย มีสุข', defaultWage: 50 },
      { id: 'emp_2', name: 'วิภา ดีเลิศ', defaultWage: 60 },
      { id: 'emp_3', name: 'มานะ อดทน', defaultWage: 45 }
    ];

    // Helper to get relative ISO date string YYYY-MM-DD
    const getRelativeDate = (offsetDays) => {
      const d = new Date();
      d.setDate(d.getDate() - offsetDays);
      return d.toISOString().split('T')[0];
    };

    workLogs = [
      {
        id: 'log_1',
        employeeId: 'emp_1',
        date: getRelativeDate(2),
        startTime: '08:00',
        endTime: '17:00',
        breakMinutes: 60,
        hourlyWage: 50,
        hoursWorked: 8.0,
        totalWage: 400,
        status: 'paid'
      },
      {
        id: 'log_2',
        employeeId: 'emp_2',
        date: getRelativeDate(1),
        startTime: '08:30',
        endTime: '17:30',
        breakMinutes: 60,
        hourlyWage: 60,
        hoursWorked: 8.0,
        totalWage: 480,
        status: 'unpaid'
      },
      // Currently active workers (Checked in today)
      {
        id: 'log_3',
        employeeId: 'emp_3',
        date: getRelativeDate(0),
        startTime: '08:00',
        endTime: null, // Active
        breakMinutes: 0,
        hourlyWage: 45,
        hoursWorked: 0,
        totalWage: 0,
        status: 'active'
      },
      {
        id: 'log_4',
        employeeId: 'emp_1',
        date: getRelativeDate(0),
        startTime: '09:30',
        endTime: null, // Active
        breakMinutes: 0,
        hourlyWage: 50,
        hoursWorked: 0,
        totalWage: 0,
        status: 'active'
      }
    ];

    saveDataToStorage();
    showToast('ยินดีต้อนรับ! โหลดข้อมูลตัวอย่างเช็คอินสดให้แล้ว', 'info');
  }
}

function saveDataToStorage() {
  localStorage.setItem('work_time_employees', JSON.stringify(employees));
  localStorage.setItem('work_time_logs', JSON.stringify(workLogs));
}

// --- THEME & DATE MANAGEMENT ---
function initTheme() {
  const savedTheme = localStorage.getItem('work_time_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeButtonUI(savedTheme);
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('work_time_theme', newTheme);
  updateThemeButtonUI(newTheme);
  
  // Re-render charts to adjust text colors
  renderCharts();
}

function updateThemeButtonUI(theme) {
  const themeBtn = document.getElementById('theme-toggle');
  if (theme === 'dark') {
    themeBtn.innerHTML = '<i class="fa-solid fa-sun"></i> <span>โหมดสว่าง</span>';
  } else {
    themeBtn.innerHTML = '<i class="fa-solid fa-moon"></i> <span>โหมดมืด</span>';
  }
}

function updateDateText() {
  const dateSpan = document.getElementById('current-date-text');
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  dateSpan.textContent = new Date().toLocaleDateString('th-TH', options);
  
  const todayStr = new Date().toISOString().split('T')[0];
  document.getElementById('rt-date').value = todayStr;
  document.getElementById('manual-date').value = todayStr;
  
  // Set current computer time for Check-in Start Time (24H format)
  const now = new Date();
  const hh = now.getHours().toString().padStart(2, '0');
  const mm = now.getMinutes().toString().padStart(2, '0');
  document.getElementById('rt-start-time').value = `${hh}:${mm}`;
}

// --- REAL-TIME TICKER LOOP ---
function startActiveTickers() {
  if (activeTickerInterval) clearInterval(activeTickerInterval);
  activeTickerInterval = setInterval(updateActiveTickersUI, 1000);
}

function updateActiveTickersUI() {
  const activeLogs = workLogs.filter(log => log.status === 'active');
  const grid = document.getElementById('active-workers-grid');
  
  document.getElementById('active-workers-count').textContent = `${activeLogs.length} คน`;
  
  if (activeLogs.length === 0) {
    grid.innerHTML = `
      <div class="no-active-workers text-center text-muted py-6">
        <i class="fa-solid fa-mug-hot icon-coffee mb-2"></i>
        <p>ขณะนี้ไม่มีพนักงานปฏิบัติงานอยู่ คุณสามารถทำการเช็คอินพนักงานเพื่อเริ่มจับเวลาได้</p>
      </div>
    `;
    return;
  }
  
  // Render cards
  grid.innerHTML = activeLogs.map(log => {
    const stats = getActiveDurationAndWage(log);
    return `
      <div class="active-worker-card" id="aw-card-${log.id}">
        <div class="aw-header">
          <div>
            <div class="aw-name">${getEmployeeName(log.employeeId)}</div>
            <div class="aw-wage-rate">${log.hourlyWage} บาท/ชั่วโมง</div>
          </div>
          <span class="badge badge-success"><span class="live-indicator" style="margin-right:2px; animation-duration:1s;"></span> กำลังทำงาน</span>
        </div>
        <div class="aw-body">
          <div class="aw-info-row">
            <span>วันที่เริ่ม:</span>
            <strong>${formatThaiDate(log.date)}</strong>
          </div>
          <div class="aw-info-row">
            <span>เวลาเช็คอิน:</span>
            <strong>${log.startTime} น. (24H)</strong>
          </div>
          <div class="aw-info-row">
            <span>ชั่วโมงพัก:</span>
            <strong>${log.breakMinutes > 0 ? (log.breakMinutes + ' นาที') : 'ไม่มี'}</strong>
          </div>
          <div class="aw-info-row">
            <span>เวลาทำงานรวม:</span>
            <strong>${stats.durationStr}</strong>
          </div>
          <div class="aw-live-earnings">
            <span>ค่าแรงสะสมขณะนี้:</span>
            <strong>${formatCurrency(stats.wageEarned)} ฿</strong>
          </div>
        </div>
        <button class="btn btn-danger w-full btn-sm" onclick="openCheckoutModal('${log.id}')">
          <i class="fa-solid fa-right-from-bracket"></i> เลิกงาน (Check Out)
        </button>
      </div>
    `;
  }).join('');
}

// Calculate active duration and wage based on current local computer time
function getActiveDurationAndWage(log) {
  // Compose full start datetime string in local format
  const startDateTime = new Date(log.date + 'T' + log.startTime + ':00');
  const now = new Date();
  
  let diffMs = now - startDateTime;
  if (diffMs < 0) diffMs = 0;
  
  // Calculate raw duration
  const totalSecs = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSecs / 3600);
  const minutes = Math.floor((totalSecs % 3600) / 60);
  const seconds = totalSecs % 60;
  const durationStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  
  // Net hours after break deduction
  let breakMs = (log.breakMinutes || 0) * 60 * 1000;
  let netDiffMs = diffMs - breakMs;
  if (netDiffMs < 0) netDiffMs = 0;
  
  const netHours = netDiffMs / (1000 * 60 * 60);
  const wageEarned = netHours * log.hourlyWage;
  
  return {
    durationStr,
    netHours,
    wageEarned
  };
}

// --- CALCULATION LOGIC ---
function calculateNetHours(startTime, endTime, breakMinutes) {
  if (!startTime || !endTime) return 0;
  
  let [startH, startM] = startTime.split(':').map(Number);
  let [endH, endM] = endTime.split(':').map(Number);
  
  let startTotalM = startH * 60 + startM;
  let endTotalM = endH * 60 + endM;
  
  // Overnight shift: end time is less than start time
  if (endTotalM < startTotalM) {
    endTotalM += 24 * 60; // Add 24 hours in minutes
  }
  
  let diffMinutes = endTotalM - startTotalM - Number(breakMinutes || 0);
  if (diffMinutes < 0) diffMinutes = 0;
  
  // Option A: exact minutes as decimal
  return Number((diffMinutes / 60).toFixed(2));
}

function calculateRawHours(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  
  let [startH, startM] = startTime.split(':').map(Number);
  let [endH, endM] = endTime.split(':').map(Number);
  
  let startTotalM = startH * 60 + startM;
  let endTotalM = endH * 60 + endM;
  
  if (endTotalM < startTotalM) {
    endTotalM += 24 * 60;
  }
  
  let diffMinutes = endTotalM - startTotalM;
  return Number((diffMinutes / 60).toFixed(2));
}

// Update Live Preview on Manual Form
function updateManualFormPreview() {
  const startTime = document.getElementById('manual-start-time').value;
  const endTime = document.getElementById('manual-end-time').value;
  const breakMin = document.getElementById('manual-break').value;
  const wage = parseFloat(document.getElementById('manual-hourly-wage').value) || 0;
  
  const rawHours = calculateRawHours(startTime, endTime);
  const netHours = calculateNetHours(startTime, endTime, breakMin);
  const totalWage = netHours * wage;
  
  document.getElementById('manual-preview-raw-hours').textContent = `${rawHours.toFixed(2)} ชั่วโมง`;
  document.getElementById('manual-preview-break').textContent = `-${(Number(breakMin || 0) / 60).toFixed(2)} ชั่วโมง (${breakMin || 0} นาที)`;
  document.getElementById('manual-preview-net-hours').textContent = `${netHours.toFixed(2)} ชั่วโมง`;
  document.getElementById('manual-preview-total-wage').textContent = `${formatCurrency(totalWage)} บาท`;
}

// Update Live Preview on Edit Modal Form
function updateEditFormPreview() {
  const startTime = document.getElementById('edit-log-start-time').value;
  const endTime = document.getElementById('edit-log-end-time').value;
  const breakMin = document.getElementById('edit-log-break').value;
  const wage = parseFloat(document.getElementById('edit-log-hourly-wage').value) || 0;
  
  const netHours = calculateNetHours(startTime, endTime, breakMin);
  const totalWage = netHours * wage;
  
  document.getElementById('edit-calc-preview-net-hours').textContent = `${netHours} ชั่วโมง`;
  document.getElementById('edit-calc-preview-total-wage').textContent = `${formatCurrency(totalWage)} บาท`;
}

// Update Live Preview on Check-out Modal Form
function updateCheckoutFormPreview() {
  const startTime = document.getElementById('co-start-time').value;
  const endTime = document.getElementById('co-end-time').value;
  const breakMin = parseInt(document.getElementById('co-break').value) || 0;
  const wage = parseFloat(document.getElementById('co-hourly-wage').value) || 0;
  
  const netHours = calculateNetHours(startTime, endTime, breakMin);
  const totalWage = netHours * wage;
  
  document.getElementById('co-calc-preview-net').textContent = `${netHours} ชั่วโมง`;
  document.getElementById('co-calc-preview-wage').textContent = `${formatCurrency(totalWage)} บาท`;
}

// Helper to format currency
function formatCurrency(amount) {
  return Number(amount).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Helper to translate payment status
function getStatusBadgeHtml(status) {
  if (status === 'paid') {
    return `<span class="badge badge-success"><i class="fa-solid fa-circle-check"></i> จ่ายแล้ว</span>`;
  } else {
    return `<span class="badge badge-warning"><i class="fa-solid fa-clock-rotate-left"></i> ยังไม่จ่าย</span>`;
  }
}

// Helper to convert date to Thai Buddhist calendar short form
function formatThaiDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
}

// Helper to resolve employee name from id
function getEmployeeName(empId) {
  const emp = employees.find(e => e.id === empId);
  return emp ? emp.name : '<ไม่พบพนักงาน>';
}

// --- RENDER FUNCTIONS ---
function renderAll() {
  renderEmployeeDropdowns();
  renderKPIs();
  renderCharts();
  renderRecentLogs();
  renderAllLogsTable();
  renderEmployeeSummaryTable();
  renderDailySummaryTable();
  renderEmployeesListTable();
  updateActiveTickersUI();
}

function renderEmployeeDropdowns() {
  const rtSelect = document.getElementById('rt-employee-id');
  const manualSelect = document.getElementById('manual-employee-id');
  const filterSelect = document.getElementById('filter-employee');
  
  // Clear previous options (except first option)
  rtSelect.innerHTML = '<option value="">-- เลือกพนักงาน --</option>';
  manualSelect.innerHTML = '<option value="">-- เลือกพนักงาน --</option>';
  filterSelect.innerHTML = '<option value="">-- พนักงานทั้งหมด --</option>';
  
  employees.sort((a, b) => a.name.localeCompare(b.name, 'th')).forEach(emp => {
    // Check-in Select
    const opt1 = document.createElement('option');
    opt1.value = emp.id;
    opt1.textContent = emp.name;
    rtSelect.appendChild(opt1);
    
    // Manual Select
    const opt2 = document.createElement('option');
    opt2.value = emp.id;
    opt2.textContent = emp.name;
    manualSelect.appendChild(opt2);
    
    // Filter select options
    const opt3 = document.createElement('option');
    opt3.value = emp.id;
    opt3.textContent = emp.name;
    filterSelect.appendChild(opt3);
  });
}

function renderKPIs() {
  let totalCost = 0;
  let paidCost = 0;
  let unpaidCost = 0;
  let totalHours = 0;
  
  // We only sum finished logs for final KPIs to keep metrics solid
  const finishedLogs = workLogs.filter(log => log.status !== 'active');
  
  finishedLogs.forEach(log => {
    totalCost += log.totalWage;
    totalHours += log.hoursWorked;
    if (log.status === 'paid') {
      paidCost += log.totalWage;
    } else {
      unpaidCost += log.totalWage;
    }
  });
  
  document.getElementById('kpi-total-cost').textContent = `${formatCurrency(totalCost)} ฿`;
  document.getElementById('kpi-paid-cost').textContent = `${formatCurrency(paidCost)} ฿`;
  document.getElementById('kpi-unpaid-cost').textContent = `${formatCurrency(unpaidCost)} ฿`;
  document.getElementById('kpi-total-hours').textContent = `${totalHours.toFixed(2)} ชม.`;
  document.getElementById('kpi-total-sessions').textContent = `${finishedLogs.length} รายการเสร็จสิ้น`;
  
  // Percentages
  const paidPercent = totalCost > 0 ? Math.round((paidCost / totalCost) * 100) : 0;
  const unpaidPercent = totalCost > 0 ? Math.round((unpaidCost / totalCost) * 100) : 0;
  
  document.getElementById('kpi-paid-percent').textContent = `${paidPercent}% ของทั้งหมด`;
  document.getElementById('kpi-unpaid-percent').textContent = `${unpaidPercent}% ของทั้งหมด`;
}

function renderCharts() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? 'rgba(75, 85, 99, 0.2)' : 'rgba(226, 232, 240, 0.8)';
  
  const finishedLogs = workLogs.filter(log => log.status !== 'active');
  
  // --- 1. Daily Expenses Chart (Last 7 Days) ---
  const dailyCosts = {};
  
  // Generate last 7 days date strings
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    dailyCosts[dateStr] = 0;
  }
  
  // Sum cost per day
  finishedLogs.forEach(log => {
    if (dailyCosts.hasOwnProperty(log.date)) {
      dailyCosts[log.date] += log.totalWage;
    }
  });
  
  const labels = Object.keys(dailyCosts).map(d => formatThaiDate(d));
  const datasetData = Object.values(dailyCosts);
  
  const dailyCtx = document.getElementById('dailyExpensesChart').getContext('2d');
  
  if (dailyChartInstance) {
    dailyChartInstance.destroy();
  }
  
  dailyChartInstance = new Chart(dailyCtx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'ค่าจ้างรวมรายวัน (บาท)',
        data: datasetData,
        backgroundColor: 'rgba(99, 102, 241, 0.75)',
        borderColor: '#6366f1',
        borderWidth: 1.5,
        borderRadius: 6,
        hoverBackgroundColor: 'rgba(99, 102, 241, 0.95)'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: {
          ticks: { color: textColor, font: { family: 'Prompt', size: 10 } },
          grid: { display: false }
        },
        y: {
          ticks: { color: textColor, font: { family: 'Prompt', size: 10 } },
          grid: { color: gridColor }
        }
      }
    }
  });
  
  // --- 2. Paid vs Unpaid Doughnut Chart ---
  let paidTotal = 0;
  let unpaidTotal = 0;
  
  finishedLogs.forEach(log => {
    if (log.status === 'paid') paidTotal += log.totalWage;
    else unpaidTotal += log.totalWage;
  });
  
  const totalAmount = paidTotal + unpaidTotal;
  
  const statusCtx = document.getElementById('paymentStatusChart').getContext('2d');
  
  if (statusChartInstance) {
    statusChartInstance.destroy();
  }
  
  statusChartInstance = new Chart(statusCtx, {
    type: 'doughnut',
    data: {
      labels: ['จ่ายแล้ว', 'ค้างจ่าย'],
      datasets: [{
        data: [paidTotal, unpaidTotal],
        backgroundColor: ['rgba(16, 185, 129, 0.8)', 'rgba(245, 158, 11, 0.8)'],
        borderColor: isDark ? '#111827' : '#ffffff',
        borderWidth: 2,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      cutout: '70%'
    }
  });
  
  // Render Custom Legend HTML
  const legendContainer = document.getElementById('status-legend-container');
  legendContainer.innerHTML = `
    <div class="legend-item">
      <div class="legend-color-label">
        <span class="legend-dot" style="background-color: #10b981;"></span>
        <span>จ่ายแล้ว (Paid)</span>
      </div>
      <strong>${formatCurrency(paidTotal)} ฿ (${totalAmount > 0 ? Math.round(paidTotal/totalAmount*100) : 0}%)</strong>
    </div>
    <div class="legend-item">
      <div class="legend-color-label">
        <span class="legend-dot" style="background-color: #f59e0b;"></span>
        <span>ค้างจ่าย (Unpaid)</span>
      </div>
      <strong>${formatCurrency(unpaidTotal)} ฿ (${totalAmount > 0 ? Math.round(unpaidTotal/totalAmount*100) : 0}%)</strong>
    </div>
  `;
}

function renderRecentLogs() {
  const tbody = document.getElementById('recent-logs-tbody');
  
  // Show only finalized logs (finished)
  const finishedLogs = workLogs.filter(log => log.status !== 'active');
  const sortedLogs = [...finishedLogs].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 5);
  
  if (sortedLogs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-6">ไม่มีข้อมูลประวัติเวลาปฏิบัติงาน</td></tr>`;
    return;
  }
  
  tbody.innerHTML = sortedLogs.map(log => {
    const hoursText = log.hoursWorked.toFixed(2);
    return `
      <tr>
        <td><strong>${formatThaiDate(log.date)}</strong></td>
        <td>${getEmployeeName(log.employeeId)}</td>
        <td><i class="fa-regular fa-clock text-muted"></i> ${log.startTime} - ${log.endTime}</td>
        <td>${log.breakMinutes} นาที</td>
        <td><strong>${hoursText} ชม.</strong></td>
        <td>${log.hourlyWage} ฿</td>
        <td><strong class="text-primary">${formatCurrency(log.totalWage)} ฿</strong></td>
        <td>
          <div class="status-toggle" onclick="toggleLogStatus('${log.id}')">
            ${getStatusBadgeHtml(log.status)}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderAllLogsTable() {
  const tbody = document.getElementById('all-logs-tbody');
  
  // Get Filter Values
  const filterEmpId = document.getElementById('filter-employee').value;
  const filterStart = document.getElementById('filter-start-date').value;
  const filterEnd = document.getElementById('filter-end-date').value;
  const filterStatus = document.getElementById('filter-status').value;
  
  // Filter only finished logs
  let finishedLogs = workLogs.filter(log => log.status !== 'active');
  
  let filteredLogs = finishedLogs.filter(log => {
    if (filterEmpId && log.employeeId !== filterEmpId) return false;
    if (filterStart && log.date < filterStart) return false;
    if (filterEnd && log.date > filterEnd) return false;
    if (filterStatus && log.status !== filterStatus) return false;
    return true;
  });
  
  filteredLogs.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  
  document.getElementById('logs-count-badge').textContent = `${filteredLogs.length} รายการ`;
  
  if (filteredLogs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-6">ไม่มีข้อมูลประวัติเวลาทำงานที่ค้นหา</td></tr>`;
    return;
  }
  
  tbody.innerHTML = filteredLogs.map(log => {
    const hoursText = log.hoursWorked.toFixed(2);
    return `
      <tr>
        <td><strong>${formatThaiDate(log.date)}</strong></td>
        <td>${getEmployeeName(log.employeeId)}</td>
        <td><i class="fa-regular fa-clock text-muted"></i> ${log.startTime} - ${log.endTime}</td>
        <td>${log.breakMinutes} นาที</td>
        <td><strong>${hoursText} ชม.</strong></td>
        <td>${log.hourlyWage} ฿</td>
        <td><strong class="text-primary">${formatCurrency(log.totalWage)} ฿</strong></td>
        <td>
          <div class="status-toggle" onclick="toggleLogStatus('${log.id}')" title="กดเพื่อสลับสถานะจ่ายเงิน">
            ${getStatusBadgeHtml(log.status)}
          </div>
        </td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-secondary btn-sm btn-icon-only" onclick="openEditModal('${log.id}')" title="แก้ไขรายการ">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button class="btn btn-danger btn-sm btn-icon-only" onclick="deleteLog('${log.id}')" title="ลบรายการ">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderEmployeeSummaryTable() {
  const tbody = document.getElementById('employee-summary-tbody');
  
  if (employees.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-6">ไม่มีข้อมูลสรุปยอดพนักงาน</td></tr>`;
    return;
  }
  
  const summary = employees.map(emp => {
    // Sum finished logs + currently active logs (to make it real-time updated!)
    const empLogs = workLogs.filter(log => log.employeeId === emp.id);
    let totalHours = 0;
    let unpaidAmount = 0;
    let paidAmount = 0;
    let totalAmount = 0;
    let isCurrentlyWorking = false;
    
    empLogs.forEach(log => {
      if (log.status === 'active') {
        isCurrentlyWorking = true;
        const stats = getActiveDurationAndWage(log);
        totalHours += stats.netHours;
        totalAmount += stats.wageEarned;
        unpaidAmount += stats.wageEarned; // Active hours are accrued as unpaid until checked out
      } else {
        totalHours += log.hoursWorked;
        totalAmount += log.totalWage;
        if (log.status === 'paid') {
          paidAmount += log.totalWage;
        } else {
          unpaidAmount += log.totalWage;
        }
      }
    });
    
    return {
      id: emp.id,
      name: emp.name,
      totalHours,
      unpaidAmount,
      paidAmount,
      totalAmount,
      isCurrentlyWorking
    };
  });
  
  summary.sort((a, b) => a.name.localeCompare(b.name, 'th'));
  
  tbody.innerHTML = summary.map(row => {
    return `
      <tr>
        <td>
          <strong>${row.name}</strong>
          ${row.isCurrentlyWorking ? '<span class="badge badge-success ml-2" style="padding:0.15rem 0.4rem; font-size:0.65rem;"><span class="live-indicator" style="width:6px; height:6px; margin-right:2px; animation-duration:1.2s;"></span> Live</span>' : ''}
        </td>
        <td class="text-right"><strong>${row.totalHours.toFixed(2)}</strong> ชม.</td>
        <td class="text-right text-warning"><strong class="text-warning">${formatCurrency(row.unpaidAmount)}</strong> ฿</td>
        <td class="text-right text-success"><strong>${formatCurrency(row.paidAmount)}</strong> ฿</td>
        <td class="text-right"><strong class="text-primary">${formatCurrency(row.totalAmount)}</strong> ฿</td>
        <td>
          <div class="actions-cell">
            ${row.unpaidAmount > 0 ? `
              <button class="btn btn-success btn-sm" onclick="payAllUnpaidForEmployee('${row.id}')">
                <i class="fa-solid fa-money-bill-check"></i> จ่ายยอดคงค้าง
              </button>
            ` : `
              <span class="text-success text-center w-full font-semibold" style="font-size:0.85rem">จ่ายเงินครบแล้ว</span>
            `}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderDailySummaryTable() {
  const tbody = document.getElementById('daily-summary-tbody');
  
  // Aggregate finished logs by date
  const dailySummary = {};
  const finishedLogs = workLogs.filter(log => log.status !== 'active');
  
  finishedLogs.forEach(log => {
    if (!dailySummary[log.date]) {
      dailySummary[log.date] = {
        date: log.date,
        employeesSet: new Set(),
        totalHours: 0,
        paidAmount: 0,
        unpaidAmount: 0,
        totalAmount: 0
      };
    }
    
    const day = dailySummary[log.date];
    day.employeesSet.add(log.employeeId);
    day.totalHours += log.hoursWorked;
    day.totalAmount += log.totalWage;
    if (log.status === 'paid') {
      day.paidAmount += log.totalWage;
    } else {
      day.unpaidAmount += log.totalWage;
    }
  });
  
  const sortedDates = Object.values(dailySummary).sort((a, b) => b.date.localeCompare(a.date));
  
  if (sortedDates.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-6">ไม่มีข้อมูลค่าใช้จ่ายรายวัน</td></tr>`;
    return;
  }
  
  tbody.innerHTML = sortedDates.map(day => {
    return `
      <tr>
        <td><strong>${formatThaiDate(day.date)}</strong></td>
        <td class="text-right"><strong>${day.employeesSet.size}</strong> คน</td>
        <td class="text-right"><strong>${day.totalHours.toFixed(2)}</strong> ชม.</td>
        <td class="text-right text-success"><strong>${formatCurrency(day.paidAmount)}</strong> ฿</td>
        <td class="text-right text-warning"><strong>${formatCurrency(day.unpaidAmount)}</strong> ฿</td>
        <td class="text-right"><strong class="text-primary">${formatCurrency(day.totalAmount)}</strong> ฿</td>
      </tr>
    `;
  }).join('');
}

function renderEmployeesListTable() {
  const tbody = document.getElementById('employees-tbody');
  
  document.getElementById('emp-count-badge').textContent = `${employees.length} คน`;
  
  if (employees.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" class="text-center text-muted py-6">ยังไม่มีรายชื่อพนักงานในระบบ</td></tr>`;
    return;
  }
  
  const sortedEmployees = [...employees].sort((a, b) => a.name.localeCompare(b.name, 'th'));
  
  tbody.innerHTML = sortedEmployees.map(emp => {
    return `
      <tr>
        <td><strong>${emp.name}</strong></td>
        <td><strong>${emp.defaultWage}</strong> บาท/ชม.</td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-secondary btn-sm btn-icon-only" onclick="editEmployeeInline('${emp.id}')" title="แก้ไขข้อมูล">
              <i class="fa-solid fa-user-pen"></i>
            </button>
            <button class="btn btn-danger btn-sm btn-icon-only" onclick="deleteEmployee('${emp.id}')" title="ลบพนักงาน">
              <i class="fa-solid fa-user-minus"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// --- ACTION HANDLERS ---

// Toggle payment status from tables
function toggleLogStatus(logId) {
  const log = workLogs.find(l => l.id === logId);
  if (log && log.status !== 'active') {
    log.status = log.status === 'paid' ? 'unpaid' : 'paid';
    saveDataToStorage();
    renderAll();
    showToast('อัปเดตสถานะชำระเงินเรียบร้อยแล้ว', 'success');
  }
}

// Pay all unpaid logs for a specific employee
function payAllUnpaidForEmployee(empId) {
  // Only pay finished logs
  const empLogs = workLogs.filter(l => l.employeeId === empId && l.status === 'unpaid');
  if (empLogs.length === 0) {
    showToast('ไม่มีรายการค้างจ่ายที่ทำเสร็จแล้วสำหรับพนักงานคนนี้', 'info');
    return;
  }
  
  empLogs.forEach(l => l.status = 'paid');
  saveDataToStorage();
  renderAll();
  showToast(`จ่ายค่าจ้างพนักงาน: ${getEmployeeName(empId)} สำเร็จเรียบร้อย`, 'success');
}

// Pay all unpaid logs for everyone
function payAllUnpaidForEveryone() {
  const unpaidLogs = workLogs.filter(l => l.status === 'unpaid');
  if (unpaidLogs.length === 0) {
    showToast('ไม่มีรายการค้างจ่ายในระบบ', 'info');
    return;
  }
  
  if (confirm(`คุณต้องการยืนยันจ่ายเงินสำหรับรายการค้างชำระทั้งหมดจำนวน ${unpaidLogs.length} รายการ หรือไม่?`)) {
    unpaidLogs.forEach(l => l.status = 'paid');
    saveDataToStorage();
    renderAll();
    showToast('บันทึกการเคลียร์ยอดค้างจ่ายทั้งหมดเรียบร้อยแล้ว', 'success');
  }
}

// 1. Submit Real-time Check-in
function handleRealtimeCheckIn(e) {
  e.preventDefault();
  
  const empId = document.getElementById('rt-employee-id').value;
  const date = document.getElementById('rt-date').value;
  const startTime = document.getElementById('rt-start-time').value;
  const breakMinutes = parseInt(document.getElementById('rt-break').value) || 0;
  const hourlyWage = parseFloat(document.getElementById('rt-hourly-wage').value);
  
  if (!empId || !date || !startTime || isNaN(hourlyWage)) {
    showToast('กรุณากรอกข้อมูลให้ครบถ้วน', 'error');
    return;
  }
  
  // Check if employee is already clocked in
  if (workLogs.some(log => log.employeeId === empId && log.status === 'active')) {
    showToast('พนักงานคนนี้ได้รับการเช็คอินและกำลังทำงานอยู่แล้ว', 'error');
    return;
  }
  
  const newActiveLog = {
    id: 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    employeeId: empId,
    date,
    startTime,
    endTime: null,
    breakMinutes,
    hourlyWage,
    hoursWorked: 0,
    totalWage: 0,
    status: 'active'
  };
  
  workLogs.push(newActiveLog);
  saveDataToStorage();
  renderAll();
  showToast(`เช็คอินเริ่มงาน: ${getEmployeeName(empId)} แล้ว`, 'success');
  
  // Redirect to dashboard where they can see ticking card
  navigateToTab('dashboard');
}

// 2. Submit Manual Backdate Log
function handleManualLogSubmit(e) {
  e.preventDefault();
  
  const empId = document.getElementById('manual-employee-id').value;
  const date = document.getElementById('manual-date').value;
  const startTime = document.getElementById('manual-start-time').value;
  const endTime = document.getElementById('manual-end-time').value;
  const breakMinutes = parseInt(document.getElementById('manual-break').value) || 0;
  const hourlyWage = parseFloat(document.getElementById('manual-hourly-wage').value);
  const status = document.querySelector('input[name="manual-status"]:checked').value;
  
  if (!empId || !date || !startTime || !endTime || isNaN(hourlyWage)) {
    showToast('กรุณากรอกข้อมูลให้ครบถ้วน', 'error');
    return;
  }
  
  const hoursWorked = calculateNetHours(startTime, endTime, breakMinutes);
  const totalWage = hoursWorked * hourlyWage;
  
  const newLog = {
    id: 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    employeeId: empId,
    date,
    startTime,
    endTime,
    breakMinutes,
    hourlyWage,
    hoursWorked,
    totalWage,
    status
  };
  
  workLogs.push(newLog);
  saveDataToStorage();
  renderAll();
  
  // Clear/Reset Form
  document.getElementById('manual-backdate-form').reset();
  updateDateText();
  updateManualFormPreview();
  
  showToast('บันทึกประวัติการทำงานย้อนหลังสำเร็จ', 'success');
  navigateToTab('logs');
}

// Add New Employee
function handleAddEmployee(e) {
  e.preventDefault();
  const nameInput = document.getElementById('emp-name');
  const wageInput = document.getElementById('emp-wage');
  
  const name = nameInput.value.trim();
  const defaultWage = parseFloat(wageInput.value);
  
  if (!name || isNaN(defaultWage)) {
    showToast('กรุณากรอกข้อมูลพนักงานให้ถูกต้อง', 'error');
    return;
  }
  
  if (employees.some(emp => emp.name.toLowerCase() === name.toLowerCase())) {
    showToast('มีพนักงานชื่อนี้อยู่ในระบบแล้ว', 'error');
    return;
  }
  
  const newEmp = {
    id: 'emp_' + Date.now(),
    name,
    defaultWage
  };
  
  employees.push(newEmp);
  saveDataToStorage();
  
  nameInput.value = '';
  wageInput.value = '';
  
  renderAll();
  showToast(`ลงทะเบียนพนักงาน: ${name} เรียบร้อยแล้ว`, 'success');
}

// Delete Employee
function deleteEmployee(empId) {
  const emp = employees.find(e => e.id === empId);
  if (!emp) return;
  
  const relatedLogs = workLogs.filter(l => l.employeeId === empId);
  const warningText = relatedLogs.length > 0 
    ? `คำเตือน! ประวัติเวลาปฏิบัติงานทั้งหมดของพนักงานคนนี้จำนวน ${relatedLogs.length} รายการจะถูกลบตามไปด้วย\n\n`
    : '';
    
  if (confirm(`${warningText}คุณแน่ใจว่าต้องการลบพนักงาน "${emp.name}" หรือไม่?`)) {
    employees = employees.filter(e => e.id !== empId);
    workLogs = workLogs.filter(l => l.employeeId !== empId);
    saveDataToStorage();
    renderAll();
    showToast('ลบข้อมูลพนักงานเรียบร้อยแล้ว', 'success');
  }
}

// Edit Employee (simple inline prompt)
function editEmployeeInline(empId) {
  const emp = employees.find(e => e.id === empId);
  if (!emp) return;
  
  const newName = prompt('แก้ไขชื่อพนักงาน:', emp.name);
  if (newName === null) return;
  const trimmedName = newName.trim();
  if (!trimmedName) {
    showToast('ชื่อพนักงานไม่สามารถเว้นว่างได้', 'error');
    return;
  }
  
  const newWageStr = prompt('แก้ไขค่าจ้างต่อชั่วโมง (บาท):', emp.defaultWage);
  if (newWageStr === null) return;
  const newWage = parseFloat(newWageStr);
  if (isNaN(newWage) || newWage <= 0) {
    showToast('ค่าจ้างต้องเป็นตัวเลขที่มากกว่า 0', 'error');
    return;
  }
  
  emp.name = trimmedName;
  emp.defaultWage = newWage;
  saveDataToStorage();
  renderAll();
  showToast('แก้ไขข้อมูลพนักงานเรียบร้อย', 'success');
}

// Delete Log Entry
function deleteLog(logId) {
  if (confirm('คุณต้องการยืนยันการลบรายการบันทึกเวลานี้ใช่หรือไม่?')) {
    workLogs = workLogs.filter(l => l.id !== logId);
    saveDataToStorage();
    renderAll();
    showToast('ลบรายการบันทึกเวลาทำงานเรียบร้อยแล้ว', 'success');
  }
}

// Edit Log Entry - Modal Flow
function openEditModal(logId) {
  const log = workLogs.find(l => l.id === logId);
  if (!log) return;
  
  document.getElementById('edit-log-id').value = log.id;
  document.getElementById('edit-log-employee-display').value = getEmployeeName(log.employeeId);
  document.getElementById('edit-log-date').value = log.date;
  document.getElementById('edit-log-hourly-wage').value = log.hourlyWage;
  document.getElementById('edit-log-start-time').value = log.startTime;
  document.getElementById('edit-log-end-time').value = log.endTime;
  document.getElementById('edit-log-break').value = log.breakMinutes;
  
  if (log.status === 'paid') {
    document.getElementById('edit-status-paid').checked = true;
  } else {
    document.getElementById('edit-status-unpaid').checked = true;
  }
  
  updateEditFormPreview();
  document.getElementById('edit-log-modal').classList.add('active');
}

function closeEditModal() {
  document.getElementById('edit-log-modal').classList.remove('active');
}

function handleEditWorkLogSubmit(e) {
  e.preventDefault();
  
  const logId = document.getElementById('edit-log-id').value;
  const log = workLogs.find(l => l.id === logId);
  if (!log) {
    closeEditModal();
    return;
  }
  
  const date = document.getElementById('edit-log-date').value;
  const hourlyWage = parseFloat(document.getElementById('edit-log-hourly-wage').value);
  const startTime = document.getElementById('edit-log-start-time').value;
  const endTime = document.getElementById('edit-log-end-time').value;
  const breakMinutes = parseInt(document.getElementById('edit-log-break').value) || 0;
  const status = document.querySelector('input[name="edit-log-status"]:checked').value;
  
  if (!date || !startTime || !endTime || isNaN(hourlyWage)) {
    showToast('กรุณากรอกข้อมูลให้ครบถ้วน', 'error');
    return;
  }
  
  const hoursWorked = calculateNetHours(startTime, endTime, breakMinutes);
  const totalWage = hoursWorked * hourlyWage;
  
  log.date = date;
  log.hourlyWage = hourlyWage;
  log.startTime = startTime;
  log.endTime = endTime;
  log.breakMinutes = breakMinutes;
  log.hoursWorked = hoursWorked;
  log.totalWage = totalWage;
  log.status = status;
  
  saveDataToStorage();
  renderAll();
  closeEditModal();
  showToast('แก้ไขบันทึกเวลาทำงานเรียบร้อยแล้ว', 'success');
}

// --- REAL-TIME CHECK-OUT MODAL FLOW ---
function openCheckoutModal(logId) {
  const log = workLogs.find(l => l.id === logId);
  if (!log) return;
  
  document.getElementById('co-log-id').value = log.id;
  document.getElementById('co-employee-name').textContent = getEmployeeName(log.employeeId);
  document.getElementById('co-start-time').value = log.startTime;
  document.getElementById('co-break').value = log.breakMinutes || 0;
  document.getElementById('co-hourly-wage').value = log.hourlyWage;
  
  // Set end time automatically to current local time (24H format)
  const now = new Date();
  const hh = now.getHours().toString().padStart(2, '0');
  const mm = now.getMinutes().toString().padStart(2, '0');
  document.getElementById('co-end-time').value = `${hh}:${mm}`;
  
  updateCheckoutFormPreview();
  
  document.getElementById('checkout-confirm-modal').classList.add('active');
}

function closeCheckoutModal() {
  document.getElementById('checkout-confirm-modal').classList.remove('active');
}

function handleCheckoutConfirmSubmit(e) {
  e.preventDefault();
  
  const logId = document.getElementById('co-log-id').value;
  const log = workLogs.find(l => l.id === logId);
  if (!log) {
    closeCheckoutModal();
    return;
  }
  
  const endTime = document.getElementById('co-end-time').value;
  const breakMinutes = parseInt(document.getElementById('co-break').value) || 0;
  const hourlyWage = parseFloat(document.getElementById('co-hourly-wage').value);
  const status = document.querySelector('input[name="co-status"]:checked').value;
  
  if (!endTime || isNaN(hourlyWage)) {
    showToast('กรุณาระบุเวลาเลิกงาน', 'error');
    return;
  }
  
  const hoursWorked = calculateNetHours(log.startTime, endTime, breakMinutes);
  const totalWage = hoursWorked * hourlyWage;
  
  // Transition log from active to finished log
  log.endTime = endTime;
  log.breakMinutes = breakMinutes;
  log.hourlyWage = hourlyWage;
  log.hoursWorked = hoursWorked;
  log.totalWage = totalWage;
  log.status = status; // paid or unpaid
  
  saveDataToStorage();
  renderAll();
  closeCheckoutModal();
  showToast(`เช็คเอาท์พนักงาน ${getEmployeeName(log.employeeId)} สำเร็จ ยอดชั่วโมงสุทธิ ${hoursWorked.toFixed(2)} ชม.`, 'success');
}

// --- REAL-TIME CHECK-OUT ALL FLOW ---
function openCheckoutAllModal() {
  const activeLogs = workLogs.filter(l => l.status === 'active');
  if (activeLogs.length === 0) {
    showToast('ไม่มีพนักงานกำลังทำงานอยู่ในขณะนี้', 'error');
    return;
  }
  
  const now = new Date();
  const hh = now.getHours().toString().padStart(2, '0');
  const mm = now.getMinutes().toString().padStart(2, '0');
  document.getElementById('co-all-end-time').value = `${hh}:${mm}`;
  document.getElementById('co-all-break').value = 0;
  
  document.getElementById('checkout-all-modal').classList.add('active');
}

function closeCheckoutAllModal() {
  document.getElementById('checkout-all-modal').classList.remove('active');
}

function handleCheckoutAllConfirmSubmit(e) {
  e.preventDefault();
  
  const activeLogs = workLogs.filter(l => l.status === 'active');
  if (activeLogs.length === 0) {
    closeCheckoutAllModal();
    return;
  }
  
  const endTime = document.getElementById('co-all-end-time').value;
  const breakMinutes = parseInt(document.getElementById('co-all-break').value) || 0;
  const status = document.querySelector('input[name="co-all-status"]:checked').value;
  
  if (!endTime) {
    showToast('กรุณาระบุเวลาเลิกงาน', 'error');
    return;
  }
  
  let count = 0;
  activeLogs.forEach(log => {
    const hoursWorked = calculateNetHours(log.startTime, endTime, breakMinutes);
    const totalWage = hoursWorked * log.hourlyWage;
    
    log.endTime = endTime;
    log.breakMinutes = breakMinutes;
    log.hoursWorked = hoursWorked;
    log.totalWage = totalWage;
    log.status = status;
    count++;
  });
  
  saveDataToStorage();
  renderAll();
  closeCheckoutAllModal();
  showToast(`บันทึกเลิกงานพนักงานเรียบร้อยทั้งหมด ${count} คน`, 'success');
}

// --- QUICK ADD EMPLOYEE FROM LOG FORM ---
function openQuickEmpModal() {
  document.getElementById('quick-add-employee-form').reset();
  document.getElementById('quick-add-emp-modal').classList.add('active');
}

function closeQuickEmpModal() {
  document.getElementById('quick-add-emp-modal').classList.remove('active');
}

function handleQuickAddEmployee(e) {
  e.preventDefault();
  const name = document.getElementById('quick-emp-name').value.trim();
  const wage = parseFloat(document.getElementById('quick-emp-wage').value);
  
  if (!name || isNaN(wage)) {
    showToast('กรุณากรอกข้อมูลให้ถูกต้อง', 'error');
    return;
  }
  
  if (employees.some(emp => emp.name.toLowerCase() === name.toLowerCase())) {
    showToast('มีพนักงานชื่อนี้อยู่ในระบบแล้ว', 'error');
    return;
  }
  
  const newEmp = {
    id: 'emp_' + Date.now(),
    name,
    defaultWage: wage
  };
  
  employees.push(newEmp);
  saveDataToStorage();
  
  // Re-render dropdowns & populate this newly created employee in the check-in form
  renderEmployeeDropdowns();
  document.getElementById('rt-employee-id').value = newEmp.id;
  document.getElementById('rt-hourly-wage').value = newEmp.defaultWage;
  
  closeQuickEmpModal();
  showToast(`ลงทะเบียนพนักงาน: ${name} สำเร็จและเลือกทันที`, 'success');
}

// --- EXPORT & IMPORT (BACKUP/RESTORE) ---
function exportData() {
  const data = {
    employees: employees,
    logs: workLogs,
    exportedAt: new Date().toISOString()
  };
  
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const tempLink = document.createElement('a');
  tempLink.href = url;
  tempLink.download = `worktime_backup_${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(tempLink);
  tempLink.click();
  
  document.body.removeChild(tempLink);
  URL.revokeObjectURL(url);
  
  showToast('ส่งออกข้อมูลสำรองดาวน์โหลดเรียบร้อยแล้ว', 'success');
}

function triggerRestoreInput() {
  document.getElementById('restore-file-input').click();
}

function restoreData(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const parsedData = JSON.parse(evt.target.result);
      
      if (Array.isArray(parsedData.employees) && Array.isArray(parsedData.logs)) {
        if (confirm('คุณต้องการนำเข้าข้อมูลนี้? ข้อมูลเก่าในเบราว์เซอร์จะถูกเขียนทับทั้งหมด!')) {
          employees = parsedData.employees;
          workLogs = parsedData.logs;
          
          saveDataToStorage();
          renderAll();
          showToast('นำเข้าและกู้คืนข้อมูลสำเร็จแล้ว!', 'success');
        }
      } else {
        showToast('รูปแบบไฟล์สำรองไม่ถูกต้อง', 'error');
      }
    } catch(err) {
      showToast('ไม่สามารถอ่านไฟล์ได้ รูปแบบไฟล์ JSON เสียหาย', 'error');
    }
  };
  reader.readAsText(file);
  
  e.target.value = '';
}

// --- TOAST NOTIFICATIONS ---
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = 'fa-circle-info';
  if (type === 'success') icon = 'fa-circle-check';
  if (type === 'error') icon = 'fa-circle-exclamation';
  
  toast.innerHTML = `
    <i class="fa-solid ${icon}"></i>
    <span>${message}</span>
  `;
  
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.classList.add('fade-out');
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 4000);
}

// --- NAVIGATION & EVENT LISTENERS ---
function navigateToTab(tabId) {
  document.querySelectorAll('.menu-item').forEach(item => {
    if (item.getAttribute('data-tab') === tabId) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  document.querySelectorAll('.tab-panel').forEach(panel => {
    if (panel.id === `tab-${tabId}`) {
      panel.classList.add('active');
    } else {
      panel.classList.remove('active');
    }
  });
  
  const pageTitle = document.getElementById('page-title');
  const pageSubtitle = document.getElementById('page-subtitle');
  
  switch(tabId) {
    case 'dashboard':
      pageTitle.textContent = 'แดชบอร์ดสรุปภาพรวม';
      pageSubtitle.textContent = 'เช็คอินเวลาเริ่มงาน บันทึกชั่วโมงการทำงาน และสรุปสถิติจ่ายเงินแบบเรียลไทม์';
      break;
    case 'add-log':
      pageTitle.textContent = 'เช็คอินเริ่มงาน / บันทึกประวัติ';
      pageSubtitle.textContent = 'เช็คอินเพื่อเริ่มจับเวลาเรียลไทม์ หรือบันทึกประวัติการทำงานย้อนหลัง';
      break;
    case 'logs':
      pageTitle.textContent = 'ประวัติบันทึกการทำงาน';
      pageSubtitle.textContent = 'ตารางประวัติเวลาทำงานที่ทำงานเสร็จสิ้นทั้งหมด ค้นหา แก้ไข และลบข้อมูล';
      break;
    case 'employee-summary':
      pageTitle.textContent = 'สรุปค่าจ่ายพนักงานรายบุคคล';
      pageSubtitle.textContent = 'สรุปชั่วโมงสะสมรวม ยอดจ่ายแล้ว ยอดค้างจ่าย แยกรายบุคคล (รวมคาดการณ์เวลาทำงานปัจจุบัน)';
      break;
    case 'daily-summary':
      pageTitle.textContent = 'สรุปรายจ่ายในแต่ละวัน';
      pageSubtitle.textContent = 'รายงานบัญชีรวมเงินเดือนแยกตามวัน เพื่อตรวจสอบรายจ่ายรายวัน';
      break;
    case 'employees':
      pageTitle.textContent = 'จัดการรายชื่อพนักงาน';
      pageSubtitle.textContent = 'ลงทะเบียนพนักงานใหม่ และตั้งค่าอัตราค่าจ้างเริ่มต้น';
      break;
  }
}

function toggleFormMode(mode) {
  activeFormMode = mode;
  const rtForm = document.getElementById('realtime-checkin-form');
  const manualForm = document.getElementById('manual-backdate-form');
  const btnRt = document.getElementById('btn-mode-realtime');
  const btnManual = document.getElementById('btn-mode-manual');
  
  if (mode === 'realtime') {
    rtForm.classList.remove('d-none');
    manualForm.classList.add('d-none');
    btnRt.classList.add('active');
    btnManual.classList.remove('active');
  } else {
    rtForm.classList.add('d-none');
    manualForm.classList.remove('d-none');
    btnRt.classList.remove('active');
    btnManual.classList.add('active');
    updateManualFormPreview();
  }
}

function setupEventListeners() {
  // Sidebar tab click
  document.querySelectorAll('.menu-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const tabId = item.getAttribute('data-tab');
      navigateToTab(tabId);
    });
  });

  // Toggle Check-in form modes
  document.getElementById('btn-mode-realtime').addEventListener('click', () => toggleFormMode('realtime'));
  document.getElementById('btn-mode-manual').addEventListener('click', () => toggleFormMode('manual'));

  // Theme Toggle
  document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
  
  // Backup / Restore
  document.getElementById('backup-btn').addEventListener('click', exportData);
  document.getElementById('restore-btn').addEventListener('click', triggerRestoreInput);
  document.getElementById('restore-file-input').addEventListener('change', restoreData);

  // Forms submit
  document.getElementById('realtime-checkin-form').addEventListener('submit', handleRealtimeCheckIn);
  document.getElementById('manual-backdate-form').addEventListener('submit', handleManualLogSubmit);
  document.getElementById('add-employee-form').addEventListener('submit', handleAddEmployee);
  
  // Quick Add Employee modal flow
  document.getElementById('rt-quick-add-btn').addEventListener('click', openQuickEmpModal);
  document.getElementById('close-quick-emp-btn').addEventListener('click', closeQuickEmpModal);
  document.getElementById('cancel-quick-emp-btn').addEventListener('click', closeQuickEmpModal);
  document.getElementById('quick-add-employee-form').addEventListener('submit', handleQuickAddEmployee);

  // Edit Log submit and Cancel flow
  document.getElementById('edit-worklog-form').addEventListener('submit', handleEditWorkLogSubmit);
  document.getElementById('close-edit-modal-btn').addEventListener('click', closeEditModal);
  document.getElementById('cancel-edit-modal-btn').addEventListener('click', closeEditModal);

  // Check-out Modal submit and cancel
  document.getElementById('checkout-confirm-form').addEventListener('submit', handleCheckoutConfirmSubmit);
  document.getElementById('close-checkout-modal-btn').addEventListener('click', closeCheckoutModal);
  document.getElementById('cancel-checkout-modal-btn').addEventListener('click', closeCheckoutModal);

  // Employee Selection updates wage rate
  document.getElementById('rt-employee-id').addEventListener('change', (e) => {
    const empId = e.target.value;
    const emp = employees.find(emp => emp.id === empId);
    const wageInput = document.getElementById('rt-hourly-wage');
    if (emp) {
      wageInput.value = emp.defaultWage;
    } else {
      wageInput.value = '';
    }
  });

  document.getElementById('manual-employee-id').addEventListener('change', (e) => {
    const empId = e.target.value;
    const emp = employees.find(emp => emp.id === empId);
    const wageInput = document.getElementById('manual-hourly-wage');
    if (emp) {
      wageInput.value = emp.defaultWage;
    } else {
      wageInput.value = '';
    }
    updateManualFormPreview();
  });
  
  // Form input changes trigger Live Previews
  const manualPreviewInputs = ['manual-start-time', 'manual-end-time', 'manual-break', 'manual-hourly-wage'];
  manualPreviewInputs.forEach(id => {
    document.getElementById(id).addEventListener('input', updateManualFormPreview);
  });
  
  const editPreviewInputs = ['edit-log-start-time', 'edit-log-end-time', 'edit-log-break', 'edit-log-hourly-wage'];
  editPreviewInputs.forEach(id => {
    document.getElementById(id).addEventListener('input', updateEditFormPreview);
  });
  
  const checkoutPreviewInputs = ['co-end-time', 'co-break', 'co-hourly-wage'];
  checkoutPreviewInputs.forEach(id => {
    document.getElementById(id).addEventListener('input', updateCheckoutFormPreview);
  });
  
  // Filters trigger table updates
  const filterInputs = ['filter-employee', 'filter-start-date', 'filter-end-date', 'filter-status'];
  filterInputs.forEach(id => {
    document.getElementById(id).addEventListener('change', renderAllLogsTable);
  });
  
  // Clear Filters button
  document.getElementById('clear-filters-btn').addEventListener('click', () => {
    document.getElementById('filter-employee').value = '';
    document.getElementById('filter-start-date').value = '';
    document.getElementById('filter-end-date').value = '';
    document.getElementById('filter-status').value = '';
    renderAllLogsTable();
    showToast('ล้างการกรองข้อมูลแล้ว', 'info');
  });
  
  // Pay All Unpaid button in Individual tab
  document.getElementById('pay-all-unpaid-btn').addEventListener('click', payAllUnpaidForEveryone);
  
  // Checkout All modal listeners
  document.getElementById('checkout-all-btn').addEventListener('click', openCheckoutAllModal);
  document.getElementById('close-checkout-all-btn').addEventListener('click', closeCheckoutAllModal);
  document.getElementById('cancel-checkout-all-btn').addEventListener('click', closeCheckoutAllModal);
  document.getElementById('checkout-all-form').addEventListener('submit', handleCheckoutAllConfirmSubmit);
}
