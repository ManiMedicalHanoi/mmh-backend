// Máy chủ giả cho app (Report Hub, CRM): chạy ĐÚNG backends/training/RH_Meeting.gs trong vm, Sheet giả. Dùng ở mmh-report tools/guide/t247.js, MMH-CRM tools/t414.js.
import { ctx } from './gas_ctx.mjs';
const U = [['Giang', 'lead', 1], ['Tuyen', 'hod'], ['Hoa', 'hod'], ['Nguyen Ha', 'director'], ['Thuong', 'lead'], ['Minh Trang', 'pic'], ['Trang', 'pic'], ['Duc Anh', 'pic'], ['Viet', 'lead'], ['Vinh', 'pic'], ['Phuong', 'pic'], ['Viet Ha', 'pic'], ['Khang', 'pic'], ['Thang', 'pic'], ['Dam Ha', 'lead'], ['Hau', 'pic'], ['Ngoc', 'pic'], ['Dam Viet', 'pic'], ['Mai', 'pic']];
export function server() {
  const { c, book, run } = ctx('training'); c.USERS = U.map(x => ({ pic: x[0], level: x[1], admin: !!x[2], active: true, dept: 'VN', local: x[0].toLowerCase() }));
  run('hubSS = function(){ return book; }; hubEnsureHeader = function(sh, h){ sh.getRange(1, 1, 1, h.length).setValues([h]); return sh; }; hubSheet = function(nm){ return book.getSheetByName(nm) || book.insertSheet(nm); }; hubWithLock = function(f){ return f(); }; hubLog = function(){}; rhUsers = function(){ return USERS; }; rhCheck = function(tk){ var u = USERS.filter(function(x){ return x.pic === tk; })[0]; return u ? { u:u } : { err:"Chưa đăng nhập." }; };');
  return (pic, action, p) => JSON.parse(JSON.stringify(c.mtgRoute_(action, { ...p, tk: pic })));
}
