// ============================================================
// EQUIPMENT - ASSETS APPROVAL SYSTEM v4.1 (02/12/2026: + Mai, Minh Trang; Khang = saigon1; đăng nhập @mani.inc;
//   Giám đốc thấy cả đề xuất của người không có HOD). Report Hub đề xuất / duyệt qua backend management ▸ MMH_AssetOut.gs
//   (AO.PEOPLE ở đó phải khớp EMAIL_MAP / HOD_TEAMS ở đây).
// Flow: PIC → HOD → Director
// ============================================================

var SHEET_NAME = "Equipment-assets approval";
var DATA_START_ROW = 4;
var SHEET_URL = "https://docs.google.com/spreadsheets/d/1ePdhd69If-OACzbB34pGn00-K3WWaGLrUAa5oJzc4jc/edit?gid=1348114428#gid=1348114428";

var EMAIL_MAP = {
  "Dao": "manithailand@manimedicalhanoi.com",
  "Yong": "manithailand2@manimedicalhanoi.com",
  "Man": "manithailand3@manimedicalhanoi.com",
  "Sui": "manithailand1@manimedicalhanoi.com",
  "Tuyen": "tt.tuyen@manimedicalhanoi.com",
  "Nguyen Ha": "nt.ha@manimedicalhanoi.com",
  "Thuong": "marketing.mmh@manimedicalhanoi.com",
  "Trang": "marketing.mmh2@manimedicalhanoi.com",
  "Duc Anh": "marketing.mmh1@manimedicalhanoi.com",
  "Giang": "mmh.product@manimedicalhanoi.com",
  "Minh Trang": "mmh.admin@manimedicalhanoi.com",
  "Vinh": "mmh.danang@manimedicalhanoi.com",
  "Minh Viet": "mmh.hanoi@manimedicalhanoi.com",
  "Phuong": "mmh.saigon@manimedicalhanoi.com",
  "Viet Ha": "mmh.hanoi2@manimedicalhanoi.com",
  "Khang": "mmh.saigon1@manimedicalhanoi.com",
  "Thang": "mmh.hanoi3@manimedicalhanoi.com",
  "Hoa": "vtt.hoa@manimedicalhanoi.com",
  "Ngoc": "mmh.hanoi1@manimedicalhanoi.com",
  "Hau": "mmh.backoffice1@manimedicalhanoi.com",
  "Dam Viet": "mmh.order@manimedicalhanoi.com",
  "Dam Ha": "mmh.backoffice@manimedicalhanoi.com",
  "Mai": "mmh.account@manimedicalhanoi.com",
  "Test": "nguyendoantruonggiang@gmail.com"
};

// ============================================================
// ROLE DEFINITIONS
// ============================================================
var DIRECTOR_NAME = "Nguyen Ha";
var DIRECTOR_EMAIL = EMAIL_MAP[DIRECTOR_NAME];
var ACCOUNTANT_NAME = "Hoa";
var ACCOUNTANT_EMAIL = EMAIL_MAP[ACCOUNTANT_NAME];
var TEST_NAME = "Test";
var TEST_EMAIL = EMAIL_MAP[TEST_NAME];
var TEST_CC = "mmh.product@manimedicalhanoi.com";

// HOD mapping: HOD name → list of PICs they manage
var HOD_TEAMS = {
  "Tuyen": ["Thuong", "Trang", "Duc Anh", "Giang", "Minh Trang", "Vinh", "Minh Viet", "Phuong", "Viet Ha", "Khang", "Thang"],
  "Hoa": ["Ngoc", "Hau", "Dam Viet", "Dam Ha", "Mai"]
};

// Build reverse lookup: PIC name → HOD name
var PIC_TO_HOD = {};
for (var hod in HOD_TEAMS) {
  var team = HOD_TEAMS[hod];
  for (var t = 0; t < team.length; t++) {
    PIC_TO_HOD[team[t]] = hod;
  }
}

// HOD list
var HOD_LIST = Object.keys(HOD_TEAMS);

// ============================================================
// HELPER: Get role of a person
// Returns: "director", "hod", "pic", or "test"
// ============================================================
function getRole(name) {
  if (name === TEST_NAME) return "test";
  if (name === DIRECTOR_NAME) return "director";
  if (HOD_LIST.indexOf(name) !== -1) return "hod";
  return "pic";
}

// ============================================================
// HELPER: Get the approver for a person
// PIC → their HOD
// HOD → Director
// Director → auto-approved (notify Accountant)
// ============================================================
function getApproverName(picName) {
  var role = getRole(picName);
  if (role === "director") return null; // auto-approved
  if (role === "hod") return DIRECTOR_NAME;
  if (PIC_TO_HOD[picName]) return PIC_TO_HOD[picName];
  return DIRECTOR_NAME; // fallback for PICs without HOD (e.g. Dao, Yong, Man, Sui)
}

// ============================================================
// MENU
// ============================================================
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu("📋 Equipment Approval")
    .addItem("Đề xuất / Proposal", "showProposalDialog")
    .addItem("Phê duyệt / Approval", "showApprovalDialog")
    .addToUi();
}

// ============================================================
// HELPERS
// ============================================================
function getCurrentPIC() {
  var userEmail = Session.getActiveUser().getEmail().toLowerCase();
  if (!userEmail) return null;
  var local = userEmail.split("@")[0], dom = userEmail.split("@")[1] || "";
  var company = /^(manimedicalhanoi\.com|mani\.inc)$/.test(dom);
  for (var name in EMAIL_MAP) {
    var e = EMAIL_MAP[name].toLowerCase();
    if (e === userEmail) return name;
    if (company && /@manimedicalhanoi\.com$/.test(e) && e.split("@")[0] === local) return name;   // cùng tài khoản, miền @mani.inc
  }
  return null;
}

function getAllData() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  var lastRow = sheet.getLastRow();
  if (lastRow < DATA_START_ROW) return [];
  var values = sheet.getRange(DATA_START_ROW, 2, lastRow - DATA_START_ROW + 1, 10).getValues();
  var rows = [];
  for (var i = 0; i < values.length; i++) {
    rows.push({
      row: DATA_START_ROW + i,
      no: values[i][0],
      month: values[i][1],
      proposalId: String(values[i][2]).trim(),
      fromDate: values[i][3],
      toDate: values[i][4],
      pic: String(values[i][5]).trim(),
      equipment: values[i][6],
      qty: values[i][7],
      purpose: values[i][8],
      status: String(values[i][9]).trim()
    });
  }
  return rows;
}

function isRowComplete(r) {
  return r.fromDate !== "" && r.toDate !== "" && r.pic !== "" &&
         r.equipment !== "" && r.qty !== "" && r.purpose !== "";
}

function fmtDate(d) {
  if (d instanceof Date) {
    return Utilities.formatDate(d, Session.getScriptTimeZone(), "dd/MM/yyyy");
  }
  return String(d);
}

function daysBetween(d1, d2) {
  if (d1 instanceof Date && d2 instanceof Date) {
    return Math.ceil(Math.abs(d2 - d1) / 86400000);
  }
  return "N/A";
}

// ============================================================
// Unique CC list builder (no duplicates, exclude TO address)
// ============================================================
function buildCC(toEmail, ccList) {
  var seen = {};
  seen[toEmail.toLowerCase()] = true;
  var result = [];
  for (var i = 0; i < ccList.length; i++) {
    var e = ccList[i].toLowerCase();
    if (!seen[e]) {
      seen[e] = true;
      result.push(ccList[i]);
    }
  }
  return result.join(",");
}

// ============================================================
// PROPOSAL DIALOG
// ============================================================
function showProposalDialog() {
  var picName = getCurrentPIC();
  if (!picName) {
    SpreadsheetApp.getUi().alert("Your account (" + Session.getActiveUser().getEmail() + ") is not found in the system.");
    return;
  }
  if (picName === TEST_NAME) {
    SpreadsheetApp.getUi().alert("Test account detected. Please run test functions from Apps Script editor.");
    return;
  }

  var html = buildProposalDialogHtml(picName, "processProposal");
  if (!html) { SpreadsheetApp.getUi().alert("No pending proposals to submit."); return; }

  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(660).setHeight(500),
    "Equipment & Assets - Proposal"
  );
}

// ============================================================
// APPROVAL DIALOG
// ============================================================
function showApprovalDialog() {
  var picName = getCurrentPIC();
  if (!picName) {
    SpreadsheetApp.getUi().alert("Your account (" + Session.getActiveUser().getEmail() + ") is not found in the system.");
    return;
  }

  var role = getRole(picName);
  if (role !== "director" && role !== "hod") {
    SpreadsheetApp.getUi().alert("Only HOD or Director can use this function.\n\nYour account: " + Session.getActiveUser().getEmail());
    return;
  }

  var allData = getAllData();
  var pending;

  if (role === "director") {
    // Director approves HOD proposals only
    pending = allData.filter(function(r) {
      return r.status === "Already sent proposal Email" &&
             r.pic !== DIRECTOR_NAME && getApproverName(r.pic) === DIRECTOR_NAME;   // HOD + người không có HOD
    });
  } else {
    // HOD approves their team's PIC proposals
    var myTeam = HOD_TEAMS[picName] || [];
    pending = allData.filter(function(r) {
      return r.status === "Already sent proposal Email" &&
             myTeam.indexOf(r.pic) !== -1;
    });
  }

  if (!pending.length) { SpreadsheetApp.getUi().alert("No proposals pending approval."); return; }

  var html = buildApprovalHtml(pending, "processApproval");
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(880).setHeight(520),
    "Approve / Reject Proposals"
  );
}

// ============================================================
// PROCESS PROPOSAL
// ============================================================
function processProposal(selectedIds) {
  var picName = getCurrentPIC();
  if (!picName) return "Account not found.";
  if (picName === TEST_NAME) return "Please use Test functions.";

  var role = getRole(picName);
  var isDirector = (role === "director");
  var allData = getAllData();

  var grouped = {};
  allData.forEach(function(r) {
    if (selectedIds.indexOf(r.proposalId) !== -1 && r.pic === picName && isRowComplete(r)) {
      if (!grouped[r.proposalId]) grouped[r.proposalId] = [];
      grouped[r.proposalId].push(r);
    }
  });
  var pids = Object.keys(grouped);
  if (!pids.length) return "No matching data found.";

  // Determine recipient based on role
  var approverName = getApproverName(picName);
  var recipientName, recipientEmail;

  if (isDirector) {
    // Director auto-approved → notify Accountant
    recipientName = ACCOUNTANT_NAME;
    recipientEmail = ACCOUNTANT_EMAIL;
  } else {
    // PIC/HOD → send to approver
    recipientName = approverName;
    recipientEmail = EMAIL_MAP[approverName];
  }

  var body = buildProposalEmailBody(picName, grouped, isDirector, recipientName);
  var allPidsStr = pids.join(", ");
  var tag = isDirector ? "Approved" : "Proposal";
  var subject = "[" + tag + "] Equipment - Assets Approval_" + allPidsStr;

  // Build CC list: Director + Accountant + PIC (+ HOD if applicable), exclude TO
  var ccList = [DIRECTOR_EMAIL, ACCOUNTANT_EMAIL, EMAIL_MAP[picName], EMAIL_MAP["Dam Ha"]];
if (role === "pic" && approverName) {
  ccList.push(EMAIL_MAP[approverName]);
}
  var ccStr = buildCC(recipientEmail, ccList);

  GmailApp.sendEmail(recipientEmail, subject, "", { htmlBody: body, cc: ccStr });

  // Update status
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  var newStatus = isDirector ? "Approved" : "Already sent proposal Email";
  for (var p = 0; p < pids.length; p++) {
    var items = grouped[pids[p]];
    for (var i = 0; i < items.length; i++) {
      sheet.getRange(items[i].row, 11).setValue(newStatus);
    }
  }

  return "Email sent successfully for " + pids.length + " proposal(s)!";
}

// ============================================================
// PROCESS APPROVAL
// ============================================================
function processApproval(decisions) {
  var approverName = getCurrentPIC();
  if (!approverName) return "Account not found.";
  var role = getRole(approverName);
  if (role !== "director" && role !== "hod") return "No permission.";

  // Validate: director can only approve HODs, HOD can only approve their team
  if (role === "hod") {
    var myTeam = HOD_TEAMS[approverName] || [];
    for (var v = 0; v < decisions.length; v++) {
      if (myTeam.indexOf(decisions[v].pic) === -1) return "You can only approve your own team members.";
    }
  } else if (role === "director") {
    for (var v = 0; v < decisions.length; v++) {
      if (decisions[v].pic === DIRECTOR_NAME) return "Director proposals are auto-approved.";
    }
  }

  return executeApproval(decisions, false, approverName);
}

// ============================================================
// TEST FUNCTIONS (run from Apps Script editor)
// ============================================================
function testShowProposalPIC() {
  if (getCurrentPIC() !== TEST_NAME) { SpreadsheetApp.getUi().alert("Test account only."); return; }
  var html = buildProposalDialogHtml(TEST_NAME, "processProposalTestPIC");
  if (!html) { SpreadsheetApp.getUi().alert("No pending proposals."); return; }
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(660).setHeight(500), "Test - Proposal (as PIC)");
}

function testShowProposalDirector() {
  if (getCurrentPIC() !== TEST_NAME) { SpreadsheetApp.getUi().alert("Test account only."); return; }
  var html = buildProposalDialogHtml(TEST_NAME, "processProposalTestDirector");
  if (!html) { SpreadsheetApp.getUi().alert("No pending proposals."); return; }
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(660).setHeight(500), "Test - Proposal (as Director)");
}

function testShowApproval() {
  if (getCurrentPIC() !== TEST_NAME) { SpreadsheetApp.getUi().alert("Test account only."); return; }
  var allData = getAllData();
  var pending = allData.filter(function(r) {
    return r.status === "Already sent proposal Email" && r.pic === TEST_NAME;
  });
  if (!pending.length) { SpreadsheetApp.getUi().alert("No proposals pending."); return; }
  var html = buildApprovalHtml(pending, "processApprovalTest");
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(880).setHeight(520), "Test - Approve / Reject");
}

function processProposalTestPIC(selectedIds) {
  return processProposalTest_(selectedIds, false);
}

function processProposalTestDirector(selectedIds) {
  return processProposalTest_(selectedIds, true);
}

function processProposalTest_(selectedIds, asDirector) {
  var allData = getAllData();
  var grouped = {};
  allData.forEach(function(r) {
    if (selectedIds.indexOf(r.proposalId) !== -1 && r.pic === TEST_NAME && isRowComplete(r)) {
      if (!grouped[r.proposalId]) grouped[r.proposalId] = [];
      grouped[r.proposalId].push(r);
    }
  });
  var pids = Object.keys(grouped);
  if (!pids.length) return "No matching data found.";

  var recipientName = asDirector ? ACCOUNTANT_NAME : "HOD";
  var body = buildProposalEmailBody(TEST_NAME, grouped, asDirector, recipientName);
  var tag = asDirector ? "Approved" : "Proposal";
  var subject = "[" + tag + "] Equipment - Assets Approval_" + pids.join(", ");

  GmailApp.sendEmail(TEST_EMAIL, subject, "", { htmlBody: body, cc: TEST_CC });

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  var newStatus = asDirector ? "Approved" : "Already sent proposal Email";
  for (var p = 0; p < pids.length; p++) {
    var items = grouped[pids[p]];
    for (var i = 0; i < items.length; i++) {
      sheet.getRange(items[i].row, 11).setValue(newStatus);
    }
  }
  return "Test email sent successfully for " + pids.length + " proposal(s)!";
}

function processApprovalTest(decisions) {
  if (getCurrentPIC() !== TEST_NAME) return "No permission.";
  return executeApproval(decisions, true, TEST_NAME);
}

// ============================================================
// BUILD PROPOSAL DIALOG HTML
// ============================================================
function buildProposalDialogHtml(picName, callbackFn) {
  var allData = getAllData();
  var pending = allData.filter(function(r) {
    return r.pic === picName &&
      r.status !== "Approved" &&
      r.status !== "Already sent proposal Email" &&
      r.status.indexOf("Rejected") !== 0 &&
      isRowComplete(r);
  });

  if (pending.length === 0) return null;

  var grouped = {};
  pending.forEach(function(r) {
    if (!grouped[r.proposalId]) grouped[r.proposalId] = [];
    grouped[r.proposalId].push(r);
  });

  var html = '';
  html += '<style>';
  html += 'body{font-family:Calibri,sans-serif;font-size:13px;padding:12px;color:#333}';
  html += 'h3{color:#2c5f7c;margin:0 0 8px}';
  html += 'table{border-collapse:collapse;width:100%;margin-bottom:12px}';
  html += 'th{background:#e8f0f5;color:#2c5f7c;padding:5px 8px;text-align:left;border:1px solid #c5d3dc;font-size:12px}';
  html += 'td{padding:4px 8px;border:1px solid #d0d0d0;font-size:12px}';
  html += '.btn{background:#3a7595;color:#fff;border:none;padding:8px 22px;cursor:pointer;border-radius:3px;font-size:13px;margin-top:8px}';
  html += '.btn:hover{background:#2c5f7c}';
  html += '.btn-all{background:#5a9bb5;color:#fff;border:none;padding:4px 12px;cursor:pointer;border-radius:3px;font-size:12px}';
  html += '</style>';
  html += '<h3>Equipment & Assets - Proposal</h3>';
  html += '<p>Hello <b>' + picName + '</b>, please select the proposals to submit:</p>';
  html += '<button class="btn-all" onclick="toggleAll()">Select / Deselect All</button><br><br>';

  var pids = Object.keys(grouped);
  for (var p = 0; p < pids.length; p++) {
    var pid = pids[p];
    var items = grouped[pid];
    var fromStr = fmtDate(items[0].fromDate);
    var toStr = fmtDate(items[0].toDate);
    var days = daysBetween(items[0].fromDate, items[0].toDate);

    html += '<div style="margin:6px 0"><label><input type="checkbox" name="proposal" value="' + pid + '" checked> ';
    html += '<b>' + pid + '</b> | ' + fromStr + ' &rarr; ' + toStr + ' (' + days + ' days) | ' + items[0].purpose + '</label></div>';
    html += '<table><tr><th>#</th><th>Proposal ID</th><th>Equipment - Assets</th><th>Qty</th></tr>';
    for (var j = 0; j < items.length; j++) {
      html += '<tr><td>' + items[j].row + '</td><td>' + pid + '</td><td>' + items[j].equipment + '</td><td>' + items[j].qty + '</td></tr>';
    }
    html += '</table>';
  }

  html += '<button class="btn" onclick="submitIt()">Submit Proposal</button>';
  html += '<script>';
  html += 'function toggleAll(){var c=document.querySelectorAll("input[name=proposal]");var a=true;for(var i=0;i<c.length;i++){if(!c[i].checked){a=false;break;}}for(var i=0;i<c.length;i++){c[i].checked=!a;}}';
  html += 'function submitIt(){var c=document.querySelectorAll("input[name=proposal]:checked");var s=[];for(var i=0;i<c.length;i++){s.push(c[i].value);}';
  html += 'if(s.length===0){alert("Please select at least 1 proposal.");return;}';
  html += 'document.querySelector(".btn").disabled=true;document.querySelector(".btn").textContent="Sending...";';
  html += 'google.script.run.withSuccessHandler(function(m){alert(m);google.script.host.close();}).withFailureHandler(function(e){alert("Error: "+e.message);document.querySelector(".btn").disabled=false;document.querySelector(".btn").textContent="Submit Proposal";}).' + callbackFn + '(s);}';
  html += '</script>';

  return html;
}

// ============================================================
// BUILD EMAIL BODY (English)
// ============================================================
function buildProposalEmailBody(picName, grouped, isDirectorMode, recipientName) {
  var pids = Object.keys(grouped);
  var b = '<div style="font-family:Calibri,sans-serif;font-size:13px;color:#333;line-height:1.6">';

  if (isDirectorMode) {
    b += '<p>Dear ' + recipientName + ' san,</p>';
    b += '<p>This email is to inform you that I will be taking the following assets and equipment out of the office:</p>';
  } else {
    b += '<p>Dear ' + recipientName + ' san,</p>';
    b += '<p>I would like to request approval to take the following assets out of the office:</p>';
  }

  for (var p = 0; p < pids.length; p++) {
    var pid = pids[p];
    var items = grouped[pid];
    var fromStr = fmtDate(items[0].fromDate);
    var toStr = fmtDate(items[0].toDate);
    var days = daysBetween(items[0].fromDate, items[0].toDate);

    b += '<p style="margin:14px 0 4px"><b>Proposal ID:</b> ' + pid + '</p>';
    b += '<p style="margin:4px 0"><b>Duration:</b> From ' + fromStr + ' to ' + toStr + ' (' + days + ' days)</p>';
    b += '<p style="margin:4px 0"><b>Purpose:</b> ' + items[0].purpose + '</p>';
    b += '<p style="margin:4px 0 6px"><b>List of equipment and assets:</b></p>';
    b += buildItemTableHtml(items, pid);
  }

  b += '<p style="margin:18px 0 6px">I hereby commit that:</p>';
  b += '<table style="font-family:Calibri,sans-serif;font-size:13px;color:#333;border:none;border-collapse:collapse">';
  b += '<tr><td style="vertical-align:top;padding:2px 8px 2px 0;border:none">1.</td>';
  b += '<td style="padding:2px 0;border:none">I will comply with all safety and information security regulations when using these equipment and assets outside the office.</td></tr>';
  b += '<tr><td style="vertical-align:top;padding:2px 8px 2px 0;border:none">2.</td>';
  b += '<td style="padding:2px 0;border:none">All assets and equipment will be returned to the company in accordance with the timeline stated in each proposal above.</td></tr>';
  b += '</table>';
  b += '<p style="margin:8px 0">I will take full responsibility for any loss, damage, or expenses incurred while these equipment and assets are outside the office.</p>';

  if (!isDirectorMode) {
    b += '<p style="margin:12px 0;font-style:italic">Please kindly review and approve this proposal.</p>';
  }

  b += '<p style="margin:20px 0 6px">';
  b += '<a href="' + SHEET_URL + '" style="display:inline-block;padding:8px 16px;background:#3a7595;color:#ffffff;text-decoration:none;border-radius:4px;font-family:Calibri,sans-serif;font-size:13px;font-weight:bold">';
  b += 'Access the tracking sheet</a></p>';

  b += '<p style="margin:20px 0 0">Thank you & Best Regards,</p>';
  b += '<p style="margin:2px 0;font-weight:bold">' + picName + '</p>';
  b += '</div>';
  return b;
}

function buildItemTableHtml(items, pid) {
  var t = '<table style="border-collapse:collapse;width:100%;font-family:Calibri,sans-serif;font-size:12px;margin:4px 0 16px">';
  t += '<tr style="background:#e8f0f5">';
  t += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c;text-align:center;width:40px">#</th>';
  t += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c">Proposal ID</th>';
  t += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c">Equipment - Assets</th>';
  t += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c;text-align:center;width:50px">Qty</th></tr>';
  for (var i = 0; i < items.length; i++) {
    t += '<tr>';
    t += '<td style="border:1px solid #d0d0d0;padding:5px 10px;text-align:center">' + items[i].row + '</td>';
    t += '<td style="border:1px solid #d0d0d0;padding:5px 10px">' + pid + '</td>';
    t += '<td style="border:1px solid #d0d0d0;padding:5px 10px">' + items[i].equipment + '</td>';
    t += '<td style="border:1px solid #d0d0d0;padding:5px 10px;text-align:center">' + items[i].qty + '</td>';
    t += '</tr>';
  }
  t += '</table>';
  return t;
}

// ============================================================
// BUILD APPROVAL DIALOG HTML
// ============================================================
function buildApprovalHtml(pending, callbackFn) {
  var html = '';
  html += '<style>';
  html += 'body{font-family:Calibri,sans-serif;font-size:13px;padding:12px;color:#333}';
  html += 'h3{color:#2c5f7c;margin:0 0 8px}';
  html += 'table{border-collapse:collapse;width:100%;margin-bottom:10px}';
  html += 'th{background:#e8f0f5;color:#2c5f7c;padding:5px 8px;text-align:left;border:1px solid #c5d3dc;font-size:11px}';
  html += 'td{padding:4px 8px;border:1px solid #d0d0d0;font-size:11px}';
  html += 'select{padding:2px;font-size:11px}';
  html += 'input[type=text]{padding:2px 4px;font-size:11px;width:130px}';
  html += '.btn{background:#3a7595;color:#fff;border:none;padding:8px 22px;cursor:pointer;border-radius:3px;font-size:13px;margin-top:8px}';
  html += '.btn:hover{background:#2c5f7c}';
  html += '</style>';
  html += '<h3>Approve / Reject Proposals</h3>';
  html += '<table>';
  html += '<tr><th>PIC</th><th>Proposal ID</th><th>Equipment</th><th>Qty</th><th>Purpose</th><th>Status</th><th>Comment (if Rejected)</th></tr>';

  var rowJson = [];
  for (var i = 0; i < pending.length; i++) {
    var r = pending[i];
    html += '<tr>';
    html += '<td>' + r.pic + '</td><td>' + r.proposalId + '</td><td>' + r.equipment + '</td><td>' + r.qty + '</td><td>' + r.purpose + '</td>';
    html += '<td><select id="s' + i + '" onchange="ck(' + i + ')"><option value="Approved" selected>Approved</option><option value="Rejected">Rejected</option></select></td>';
    html += '<td><input type="text" id="c' + i + '" placeholder="Reason..." disabled></td>';
    html += '</tr>';
    rowJson.push({
      row: r.row, pic: r.pic, proposalId: r.proposalId, equipment: r.equipment, qty: r.qty,
      purpose: r.purpose,
      fromDate: r.fromDate instanceof Date ? r.fromDate.toISOString() : String(r.fromDate),
      toDate: r.toDate instanceof Date ? r.toDate.toISOString() : String(r.toDate)
    });
  }

  html += '</table>';
  html += '<button class="btn" onclick="go()">Confirm</button>';
  html += '<script>';
  html += 'var D=' + JSON.stringify(rowJson) + ';';
  html += 'function ck(i){var s=document.getElementById("s"+i),c=document.getElementById("c"+i);';
  html += 'if(s.value==="Rejected"){c.disabled=false;c.style.border="1px solid #c0392b";}else{c.disabled=true;c.value="";c.style.border="";}}';
  html += 'function go(){var r=[];for(var i=0;i<D.length;i++){var st=document.getElementById("s"+i).value;var cm=document.getElementById("c"+i).value.trim();';
  html += 'if(st==="Rejected"&&!cm){alert("Please enter a reason for rejection on row "+(i+1)+" ("+D[i].equipment+")");return;}';
  html += 'r.push({row:D[i].row,pic:D[i].pic,proposalId:D[i].proposalId,equipment:D[i].equipment,qty:D[i].qty,purpose:D[i].purpose,fromDate:D[i].fromDate,toDate:D[i].toDate,status:st,comment:cm});}';
  html += 'document.querySelector(".btn").disabled=true;document.querySelector(".btn").textContent="Processing...";';
  html += 'google.script.run.withSuccessHandler(function(m){alert(m);google.script.host.close();}).withFailureHandler(function(e){alert("Error: "+e.message);document.querySelector(".btn").disabled=false;document.querySelector(".btn").textContent="Confirm";}).' + callbackFn + '(r);}';
  html += '</script>';
  return html;
}

// ============================================================
// EXECUTE APPROVAL (HOD, Director, or Test)
// ============================================================
function executeApproval(decisions, isTestMode, approverName) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);

  // Group by PIC then by proposalId
  var byPic = {};
  for (var i = 0; i < decisions.length; i++) {
    var d = decisions[i];
    if (!byPic[d.pic]) byPic[d.pic] = {};
    if (!byPic[d.pic][d.proposalId]) {
      byPic[d.pic][d.proposalId] = { items: [], fromDate: d.fromDate, toDate: d.toDate, purpose: d.purpose };
    }
    byPic[d.pic][d.proposalId].items.push(d);
  }

  var pics = Object.keys(byPic);
  for (var pi = 0; pi < pics.length; pi++) {
    var pic = pics[pi];
    var proposals = byPic[pic];
    var picEmail = EMAIL_MAP[pic];
    if (!picEmail) continue;

    // Determine overall tag
    var allSt = [];
    var propIds = Object.keys(proposals);
    for (var pp = 0; pp < propIds.length; pp++) {
      var pitems = proposals[propIds[pp]].items;
      for (var ii = 0; ii < pitems.length; ii++) { allSt.push(pitems[ii].status); }
    }
    var hasA = allSt.indexOf("Approved") !== -1;
    var hasR = allSt.indexOf("Rejected") !== -1;
    var tag = (hasA && hasR) ? "Approved / Rejected" : hasR ? "Rejected" : "Approved";
    var subject = "[" + tag + "] Equipment - Assets Approval_" + propIds.join(", ");

    // Build email body
    var body = '<div style="font-family:Calibri,sans-serif;font-size:13px;color:#333;line-height:1.6">';
    body += '<p>Dear ' + pic + ' san,</p>';
    if (hasA && hasR) body += '<p>Your proposal has been reviewed. Please see the details below:</p>';
    else if (hasR) body += '<p>Your proposal has been rejected. Please see the details below:</p>';
    else body += '<p>Your proposal has been approved. Please see the details below:</p>';

    for (var pp = 0; pp < propIds.length; pp++) {
      var pid = propIds[pp];
      var pr = proposals[pid];
      var fromStr = pr.fromDate ? fmtDate(new Date(pr.fromDate)) : "";
      var toStr = pr.toDate ? fmtDate(new Date(pr.toDate)) : "";
      var days = (pr.fromDate && pr.toDate) ? daysBetween(new Date(pr.fromDate), new Date(pr.toDate)) : "N/A";

      body += '<p style="margin:14px 0 4px"><b>Proposal ID:</b> ' + pid + '</p>';
      body += '<p style="margin:4px 0"><b>Duration:</b> From ' + fromStr + ' to ' + toStr + ' (' + days + ' days)</p>';
      body += '<p style="margin:4px 0"><b>Purpose:</b> ' + pr.purpose + '</p>';

      body += '<table style="border-collapse:collapse;width:100%;font-family:Calibri,sans-serif;font-size:12px;margin:4px 0 16px">';
      body += '<tr style="background:#e8f0f5">';
      body += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c;text-align:center;width:40px">#</th>';
      body += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c">Proposal ID</th>';
      body += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c">Equipment - Assets</th>';
      body += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c;text-align:center;width:50px">Qty</th>';
      body += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c">Status</th>';
      body += '<th style="border:1px solid #c5d3dc;padding:6px 10px;color:#2c5f7c">Comment</th></tr>';

      for (var ii = 0; ii < pr.items.length; ii++) {
        var item = pr.items[ii];
        var rej = (item.status === "Rejected");
        var rs = rej ? 'background:#fdecea;color:#c0392b;' : '';
        body += '<tr style="' + rs + '">';
        body += '<td style="border:1px solid #d0d0d0;padding:5px 10px;text-align:center">' + item.row + '</td>';
        body += '<td style="border:1px solid #d0d0d0;padding:5px 10px">' + pid + '</td>';
        body += '<td style="border:1px solid #d0d0d0;padding:5px 10px">' + item.equipment + '</td>';
        body += '<td style="border:1px solid #d0d0d0;padding:5px 10px;text-align:center">' + item.qty + '</td>';
        body += '<td style="border:1px solid #d0d0d0;padding:5px 10px;font-weight:bold">' + item.status + '</td>';
        body += '<td style="border:1px solid #d0d0d0;padding:5px 10px">' + (item.comment || "") + '</td>';
        body += '</tr>';
      }
      body += '</table>';
    }

    body += '<p style="margin:20px 0 6px">';
    body += '<a href="' + SHEET_URL + '" style="display:inline-block;padding:8px 16px;background:#3a7595;color:#ffffff;text-decoration:none;border-radius:4px;font-family:Calibri,sans-serif;font-size:13px;font-weight:bold">';
    body += 'Access the tracking sheet</a></p>';
    body += '<p style="margin:20px 0 0">Thank you & Best Regards,</p>';
    body += '<p style="margin:2px 0;font-weight:bold">' + approverName + '</p></div>';

    // Recipients
    var toEmail, ccStr;
    if (isTestMode) {
      toEmail = TEST_EMAIL;
      ccStr = TEST_CC;
    } else {
      toEmail = picEmail;
      // CC: Director + Accountant + Approver (HOD or Director)
      var ccList = [DIRECTOR_EMAIL, ACCOUNTANT_EMAIL, EMAIL_MAP[approverName], EMAIL_MAP["Dam Ha"]];
ccStr = buildCC(toEmail, ccList);
    }

    GmailApp.sendEmail(toEmail, subject, "", { htmlBody: body, cc: ccStr });
  }

  // Update column K
  for (var i = 0; i < decisions.length; i++) {
    var d = decisions[i];
    var val = (d.status === "Approved") ? "Approved" : "Rejected - " + d.comment;
    sheet.getRange(d.row, 11).setValue(val);
  }

  return "Processed and sent email(s) successfully!";
}