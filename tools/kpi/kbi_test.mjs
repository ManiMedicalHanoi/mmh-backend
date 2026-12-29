/* Thử KpiDeadlineKbi.gs với sổ quá hạn GIẢ (dữ liệu bịa): node tools/kpi/kbi_test.mjs */
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert';
const H = ['Key', 'First seen', 'No', 'Task', 'Key task', 'PIC', 'Due', 'Last seen', 'Days late', 'Done at', 'Không trừ KBI (lý do)'];
const RH = ['ID', 'At', 'No', 'Task', 'Key task', 'PIC', 'Requester', 'Old due', 'New due', 'Reason', 'Approver', 'Status'];
const m = (no, task, pic, due, a, b, why = '', key = 'K') => ['', a, no, task, key, pic, due, b, 1, '', why];
export function run(books, src = 'backends/kpi/KpiDeadlineKbi.gs') {
  const c = { Utilities: { formatDate: () => '2026-12-29' }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) } };
  vm.createContext(c); vm.runInContext(fs.readFileSync(src, 'utf8'), c);
  const k = {}; c.KDK.SRC.forEach(s => { k[s.id] = s.k; });
  const sh = V => V && { getLastRow: () => V.length, getLastColumn: () => H.length, getRange: () => ({ getValues: () => V.map(r => Array.from({ length: 16 }, (_, i) => r[i] ?? '')) }) };
  c.SpreadsheetApp = { openById: id => ({ getSheetByName: n => sh((books[k[id]] || {})[n]) || null }) };
  return c.kdkCollect_();
}
if (process.argv[1].endsWith('kbi_test.mjs')) {
  const D = '2026-12-', t = (name, rows, n, src = 'backoffice', req) => {
    const r = run({ [src]: { _DEADLINE_MISS: [H, ...rows], _DEADLINE_REQUESTS: req && [RH, ...req] } });
    assert.equal(r.list.length, n, name + ': ' + JSON.stringify(r.list.map(x => x.no))); console.log('✓', name);
  };
  t('đổi số, cùng hạn ⇒ 1 điểm', [m('8.1', 'A', 'An', D + '07', D + '08', D + '08'), m('9.1', 'A', 'An', D + '07', D + '09', D + '10')], 1);
  t('đổi số 3 lần ⇒ 1 điểm', [m('8', 'A', 'An', D + '07', D + '08', D + '08'), m('9', 'A', 'An', D + '07', D + '09', D + '10'), m('11', 'A', 'An', D + '07', D + '11', D + '14')], 1);
  t('đổi số + đổi hạn, cùng vị trí ⇒ 1 điểm', [m('8.7', 'A', 'An', D + '07', D + '08', D + '08'), m('9.7', 'A', 'An', D + '14', D + '15', D + '15')], 1);
  t('đổi hạn, khác vị trí ⇒ 2 việc', [m('8.7', 'A', 'An', D + '07', D + '08', D + '08'), m('9.2', 'A', 'An', D + '14', D + '15', D + '15')], 2);
  t('cùng quá hạn một ngày ⇒ 2 việc', [m('8.1', 'A', 'An', D + '07', D + '08', D + '10'), m('8.2', 'A', 'An', D + '07', D + '10', D + '11')], 2);
  t('đổi số đi rồi đổi lại ⇒ 1 điểm', [m('9.4', 'A', 'An', D + '10', D + '11', D + '25'), m('8.4', 'A', 'An', D + '10', D + '12', D + '17')], 1);
  t('hai Key task trùng tên cùng mở ⇒ 2 việc', [m('8', 'A', 'An', D + '10', D + '11', D + '14'), m('9', 'A', 'An', D + '10', D + '11', D + '14')], 2);
  t('khác người ⇒ 2 việc', [m('8.1', 'A', 'An', D + '07', D + '08', D + '08'), m('9.1', 'A', 'Binh', D + '07', D + '09', D + '10')], 2);
  t('khác Key task ⇒ 2 việc', [m('8.1', 'A', 'An', D + '07', D + '08', D + '08'), m('9.1', 'A', 'An', D + '07', D + '09', D + '10', '', 'K2')], 2);
  t('cùng số, đổi hạn ⇒ 1 điểm (luật cũ)', [m('8.1', 'A', 'An', D + '07', D + '08', D + '08'), m('8.1', 'A', 'An', D + '14', D + '15', D + '15')], 1);
  t('miễn trừ giữ khi đổi số', [m('8.1', 'A', 'An', D + '07', D + '08', D + '08', 'lý do'), m('9.1', 'A', 'An', D + '07', D + '09', D + '10')], 0);
  t('gia hạn đã duyệt giữ khi đổi số', [m('9.1', 'A', 'An', D + '07', D + '09', D + '10')], 0, 'backoffice', [['x', D + '05', '8.1', 'A', 'K', 'An', 'An', D + '07', D + '20', '', '', 'Approved']]);
  t('gia hạn của người khác không tính', [m('9.1', 'A', 'An', D + '07', D + '09', D + '10')], 1, 'backoffice', [['x', D + '05', '8.1', 'A', 'K', 'Binh', 'Binh', D + '07', D + '20', '', '', 'Approved']]);
  t('lượt đi khách CRM không gộp', [m('W1', 'Visiting · X', 'An', D + '16', D + '17', D + '17'), m('W9', 'Visiting · X', 'An', D + '16', D + '18', D + '18')], 2, 'crm-dental');
}
