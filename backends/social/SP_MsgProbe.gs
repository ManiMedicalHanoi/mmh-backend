/**
 * MMH SOCIAL PULSE — dò nguồn cuộc trò chuyện (chẩn đoán, chỉ đọc) · 06/12/2026
 * spDiag op=msgsrc: thử các trường Meta có thể cho biết khách nhắn từ quảng cáo / bài đăng nào (tags, shares, attachments, referral).
 * Chỉ trả cấu trúc + đếm; chữ của khách đã ẩn tên / SĐT và cắt ngắn, không trả tên.
 */
function spMsgSrcProbe_(p) {
  const cfg = spCfg_(), out = {}, n = Math.min(25, Number(p.n) || 15);
  Object.keys(cfg.pages).forEach(function (id) {
    if (p.pg && p.pg !== id) return;
    const tok = spPageToken_(id), o = out[id] = { name: cfg.pages[id], tries: {} };
    const sets = {
      tags: 'id,created_time,from{id},tags',
      shares: 'id,created_time,from{id},shares{link,name,description}',
      att: 'id,created_time,from{id},attachments{mime_type,name,image_data{url},file_url,video_data{url}}',
      story: 'id,created_time,from{id},story',
      ref: 'id,created_time,from{id},referral'
    };
    Object.keys(sets).forEach(function (k) {
      const r = spGraph_(id + '/conversations', { fields: 'id,updated_time,messages.limit(25){' + sets[k] + '}', limit: n }, tok);
      if (r.error) { o.tries[k] = { error: r.error.message }; return; }
      const cnt = {}, samp = [];
      (r.data || []).forEach(function (c) {
        const ms = ((c.messages && c.messages.data) || []);
        ms.forEach(function (m) {
          if (m.tags && m.tags.data) m.tags.data.forEach(function (t) { cnt['tag:' + t.name] = (cnt['tag:' + t.name] || 0) + 1; });
          if (m.shares && m.shares.data) m.shares.data.forEach(function (s) { cnt.share = (cnt.share || 0) + 1; if (samp.length < 8) samp.push({ who: m.from && m.from.id === id ? 'p' : 'k', link: spS_(s.link).slice(0, 160), name: spS_(s.name).slice(0, 80), d: spS_(s.description).slice(0, 80) }); });
          if (m.attachments && m.attachments.data) m.attachments.data.forEach(function (a) { cnt['att:' + (a.mime_type || '?')] = (cnt['att:' + (a.mime_type || '?')] || 0) + 1; });
          if (m.story) { cnt.story = (cnt.story || 0) + 1; if (samp.length < 8) samp.push({ story: JSON.stringify(m.story).slice(0, 300) }); }
          if (m.referral) { cnt.referral = (cnt.referral || 0) + 1; if (samp.length < 8) samp.push({ ref: JSON.stringify(m.referral).slice(0, 300) }); }
        });
      });
      o.tries[k] = { conv: (r.data || []).length, cnt: cnt, samp: samp };
    });
    // 6 cuộc trò chuyện: 4 tin cũ nhất đọc được (vai trò, chữ của trang, chữ khách đã ẩn + cắt)
    const r = spGraph_(id + '/conversations', { fields: 'id,message_count,messages.limit(25){created_time,from{id,name},message,tags}', limit: 6 }, tok);
    if (!r.error) o.first = (r.data || []).map(function (c) {
      const ms = ((c.messages && c.messages.data) || []).slice().reverse(), hide = [];
      ms.forEach(function (m) { if (m.from && m.from.id !== id && m.from.name) spMsgNames_(m.from.name).forEach(function (x) { hide.push(x); }); });
      return { total: c.message_count, got: ms.length, head: ms.slice(0, 4).map(function (m) { const own = m.from && m.from.id === id;
        return [own ? 'p' : 'k', spMsgTime_(m.created_time), spMsgHide_(spS_(m.message), hide).slice(0, own ? 140 : 70), ((m.tags && m.tags.data) || []).map(function (t) { return t.name; }).join(',')]; }) };
    });
    else o.first = { error: r.error.message };
  });
  return out;
}
