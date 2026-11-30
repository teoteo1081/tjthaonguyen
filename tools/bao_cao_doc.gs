/**
 * Báo cáo «Phân tích và đề xuất Chính sách thu nhập đại lý» — khách đọc phần nào, săm soi gì, khám phá ra sao.
 * Thêm vào CÙNG Apps Script của Sheet báo cáo GA4 portfolio (file riêng, không sửa mã portfolio).
 * Dùng chung dịch vụ AnalyticsData và tài sản GA4 565375502. Các tab mang tiền tố «BC · ».
 *
 * Cài đặt (một lần): chọn hàm caiDatBaoCao > Chạy. Hàm này đặt lịch 7–8h sáng mỗi ngày, thêm menu
 * «📖 Báo cáo đọc» khi mở Sheet, rồi cập nhật ngay. Chỉ ĐỌC GA4; không ghi gì lên trang web.
 */
const BC = {
  GROUP: 'bao_cao_thu_nhap_dai_ly',
  START: '2026-11-29',
  TZ: 'Asia/Ho_Chi_Minh',
  // Thứ tự các phần trên trang (dùng để tìm chỗ khách "rơi")
  MAIN: [['exec', 'Trả lời (tổng quan)'], ['t1', 'Các hãng & bài học'], ['t3', 'Đề xuất'], ['t2', 'ROI hôm nay'], ['pilot', 'Đo ROI thật'], ['lens', 'Hai góc nhìn']],
  EXTRA: {doc_reader: 'Đọc tài liệu (ngăn bên phải)', pdf_reader: 'Đọc PDF gốc (điện thoại)', other: 'Khác', appx: 'Tra cứu (mục lục)'},
  EV: {
    section_read: 'Đọc phần (≥3 giây)', section_time: 'Thời gian đọc phần', pdf_open: 'Mở PDF gốc', doc_open: 'Mở tài liệu',
    detail_open: 'Mở phần chi tiết', term_view: 'Xem giải thích thuật ngữ', chart_view: 'Rê/chạm biểu đồ',
    control_change: 'Thử bối cảnh / kịch bản', copy_text: 'Chép nội dung', print_page: 'In trang', glossary_search: 'Dùng ô tra thuật ngữ',
    appendix_open: 'Mở trang tra cứu', nav_click: 'Bấm điều hướng', scroll_depth: 'Cuộn tới', present_mode_on: 'Bật trình chiếu', visit_path: 'Đường đi',
    section_revisit: 'Quay lại đọc lại phần', block_time: 'Thời gian đọc khối', story_step: 'Bước câu chuyện', story_complete: 'Đọc hết câu chuyện'
  },
  VIA: {top_nav: 'Mục lục trên cùng', menu: 'Menu điện thoại', card: 'Thẻ chương ở trang đầu', appendix: 'Trang tra cứu', logo: 'Logo', close_view: 'Nút đóng ✕'}
};

function caiDatBaoCao() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ScriptApp.getProjectTriggers().forEach(t => { if (['capNhatBaoCao', 'menuBaoCao'].includes(t.getHandlerFunction())) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('capNhatBaoCao').timeBased().everyDays(1).atHour(7).inTimezone(BC.TZ).create();
  ScriptApp.newTrigger('menuBaoCao').forSpreadsheet(ss).onOpen().create();
  capNhatBaoCao();
}
function menuBaoCao() {
  SpreadsheetApp.getUi().createMenu('📖 Báo cáo đọc').addItem('Cập nhật ngay', 'capNhatBaoCao').addToUi();
}

// ---------- truy vấn ----------
function bcRun_(dims, mets, extra) {
  const g = {filter: {fieldName: 'contentGroup', stringFilter: {matchType: 'EXACT', value: BC.GROUP}}};
  const res = AnalyticsData.Properties.runReport({
    dateRanges: [{startDate: BC.START, endDate: 'today'}],
    dimensions: dims.map(n => ({name: n})), metrics: mets.map(n => ({name: n})),
    dimensionFilter: extra ? {andGroup: {expressions: [g, extra]}} : g, limit: 10000
  }, 'properties/' + PROPERTY_ID);
  // Làm sạch: bỏ «(not set)», cắt khoảng trắng, mã nguồn viết thường; bỏ dòng mà mọi chỉ số = 0
  return (res.rows || []).map(r => ({
    d: r.dimensionValues.map((v, i) => {
      const x = String(v.value == null ? '' : v.value).trim();
      if (x === '(not set)' || x === '(data not available)') return '';
      return dims[i] === 'sessionSource' || dims[i] === 'sessionMedium' ? x.toLowerCase() : x;
    }),
    m: r.metricValues.map(v => Number(v.value) || 0)
  })).filter(r => r.m.some(x => x > 0));
}
const bcEv_ = names => ({filter: {fieldName: 'eventName', inListFilter: {values: names}}});
function bcSec_(id) {
  const m = BC.MAIN.find(s => s[0] === id);
  if (m) return m[1];
  if (BC.EXTRA[id]) return BC.EXTRA[id];
  if (/^appx_/.test(id)) return 'Tra cứu: ' + id.slice(5);
  return id || '—';
}
function bcHour_(h) { return h ? h.slice(6, 8) + '/' + h.slice(4, 6) + '/' + h.slice(0, 4) + ' ' + h.slice(8, 10) + 'h' : ''; }
function bcKenh_(src, med) { return med === 'client_link' ? 'Link gửi khách' : src === '(direct)' ? 'Mở trực tiếp (không mã)' : med || '—'; }

function bcSheet_(name, header, rows, note) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clear();
  let r = 1;
  if (note) { sh.getRange(1, 1).setValue(note).setFontStyle('italic').setFontColor('#475569'); r = 2; }
  sh.getRange(r, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#0f766e').setFontColor('#ffffff');
  if (rows.length) sh.getRange(r + 1, 1, rows.length, header.length).setValues(rows);
  else sh.getRange(r + 1, 1).setValue('Chưa có dữ liệu.');
  sh.setFrozenRows(r);
  sh.autoResizeColumns(1, header.length);
  return sh;
}

function bcDirectory_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('BC · Danh bạ mã');
  if (!sh) {
    sh = ss.insertSheet('BC · Danh bạ mã');
    sh.getRange(1, 1, 1, 4).setValues([['Mã (link …/?r=mã)', 'Khách hàng / người nhận', 'Ngày gửi', 'Ghi chú']]).setFontWeight('bold').setBackground('#334155').setFontColor('#ffffff');
    sh.getRange(2, 1, 3, 4).setValues([['kh01', '', '', 'Ví dụ link: …/?r=kh01'], ['kh02', '', '', ''], ['linkedin', 'Bài đăng LinkedIn', '', '']]);
    sh.setFrozenRows(1); sh.setColumnWidth(2, 260); sh.setColumnWidth(4, 320);
  }
  const dir = {};
  sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 2).getValues().forEach(v => { if (v[0]) dir[String(v[0]).toLowerCase()] = v[1]; });
  return dir;
}

// ---------- cập nhật ----------
function capNhatBaoCao() {
  const dir = bcDirectory_();
  const order = BC.MAIN.map(s => s[0]);

  // 1) Tổng theo nguồn (mã khách)
  const who = {};
  const W = (s, m) => who[s + '|' + m] || (who[s + '|' + m] = {s, m, ses: 0, users: 0, eng: 0, last: '', secT: {}, read: new Set(), pdf: new Set(), doc: new Set(), dev: {}});
  bcRun_(['sessionSource', 'sessionMedium'], ['sessions', 'activeUsers', 'userEngagementDuration']).forEach(r => { const o = W(r.d[0], r.d[1]); o.ses += r.m[0]; o.users += r.m[1]; o.eng += r.m[2]; });
  bcRun_(['sessionSource', 'sessionMedium', 'dateHour'], ['sessions']).forEach(r => { const o = W(r.d[0], r.d[1]); if (r.d[2] > o.last) o.last = r.d[2]; });
  bcRun_(['sessionSource', 'sessionMedium', 'deviceCategory'], ['sessions']).forEach(r => { const o = W(r.d[0], r.d[1]); o.dev[r.d[2]] = (o.dev[r.d[2]] || 0) + r.m[0]; });
  bcRun_(['sessionSource', 'sessionMedium', 'customEvent:section_id'], ['customEvent:read_secs'], bcEv_(['section_time'])).forEach(r => { const o = W(r.d[0], r.d[1]); o.secT[r.d[2]] = (o.secT[r.d[2]] || 0) + r.m[0]; });
  bcRun_(['sessionSource', 'sessionMedium', 'eventName', 'customEvent:section_id', 'customEvent:doc_id', 'customEvent:page_no'], ['eventCount'],
    bcEv_(['section_read', 'pdf_open', 'doc_open'])).forEach(r => {
    const [s, m, ev, sec, doc, page] = r.d, o = W(s, m);
    if (ev === 'section_read') o.read.add(sec);
    if (ev === 'pdf_open') o.pdf.add(doc + (page ? ' tr.' + page : ''));
    if (ev === 'doc_open') o.doc.add(doc);
  });
  const whoRows = Object.values(who).sort((a, b) => (b.last > a.last ? 1 : -1)).map(o => {
    const top = Object.entries(o.secT).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => bcSec_(k) + ' ' + Math.round(v / 6) / 10 + 'p').join(' · ');
    const read = order.filter(k => o.read.has(k));
    return [o.s, dir[String(o.s).toLowerCase()] || '', bcKenh_(o.s, o.m), o.ses, o.users, Math.round(o.eng / 6) / 10, bcHour_(o.last),
      top, read.length ? bcSec_(read[read.length - 1]) : '', read.length + '/' + order.length, Array.from(o.pdf).join(', '), Array.from(o.doc).join(', '),
      Object.entries(o.dev).map(([k, v]) => k + ' ' + v).join(', ')];
  });
  bcSheet_('BC · Theo khách', ['Mã', 'Khách hàng (Danh bạ mã)', 'Kênh', 'Lượt mở', 'Người xem', 'Thời gian tương tác (phút)', 'Lần mở gần nhất',
    'Xem lâu nhất (3 phần)', 'Đọc xa nhất', 'Số phần đã đọc', 'PDF gốc đã mở', 'Tài liệu đã mở', 'Thiết bị'], whoRows,
    'Mỗi dòng = một mã link (?r=…) hoặc một kênh. "p" = phút. Lượt xem của chủ trang đã bị loại.');

  // 2) Phần được xem nhiều nhất
  const totalUsers = bcRun_([], ['activeUsers']).reduce((a, r) => a + r.m[0], 0);
  const secTime = {}, secUsers = {}, secReach = {};
  bcRun_(['customEvent:section_id'], ['customEvent:read_secs', 'activeUsers'], bcEv_(['section_time'])).forEach(r => { if (r.d[0]) { secTime[r.d[0]] = r.m[0]; secUsers[r.d[0]] = r.m[1]; } });
  bcRun_(['customEvent:section_id'], ['activeUsers'], bcEv_(['section_read'])).forEach(r => { if (r.d[0]) secReach[r.d[0]] = r.m[0]; });
  const ids = Array.from(new Set(order.concat(Object.keys(secTime))));
  const secRows = ids.map(k => {
    const t = secTime[k] || 0, u = secUsers[k] || 0, reach = secReach[k] || 0;
    return [bcSec_(k), Math.round(t / 6) / 10, u, u ? Math.round(t / u) : 0, totalUsers ? Math.round(reach / totalUsers * 100) : 0, k];
  }).filter(r => r[1] > 0 || order.includes(r[5])).sort((a, b) => b[1] - a[1]);
  bcSheet_('BC · Phần được xem', ['Phần', 'Tổng thời gian đọc (phút)', 'Số người đọc', 'TB giây / người', '% người xem có đọc phần này', 'Mã phần'], secRows,
    'Thời gian chỉ tính khi phần đó nằm giữa màn hình, tab đang mở và người xem còn thao tác (bỏ qua lúc treo máy). Tổng người xem: ' + totalUsers);

  // 3) Chỗ khách săm soi
  const scr = bcRun_(['eventName', 'customEvent:section_id', 'customEvent:item_id', 'customEvent:doc_id', 'customEvent:page_no', 'customEvent:control_id', 'customEvent:ctl_value'],
    ['eventCount', 'activeUsers'], bcEv_(['detail_open', 'term_view', 'chart_view', 'control_change', 'pdf_open', 'doc_open', 'copy_text', 'print_page', 'glossary_search', 'appendix_open', 'present_mode_on', 'section_revisit']));
  const scrRows = scr.map(r => {
    const [ev, sec, item, doc, page, ctl, val] = r.d;
    const what = ev === 'pdf_open' ? doc + (page ? ' trang ' + page : '') : ev === 'doc_open' ? doc : ev === 'control_change' ? ctl + ' = ' + val : item;
    return [BC.EV[ev] || ev, bcSec_(sec), what || '', r.m[0], r.m[1]];
  }).sort((a, b) => b[3] - a[3]);
  bcSheet_('BC · Chỗ săm soi', ['Hành động', 'Ở phần', 'Cụ thể', 'Số lần', 'Số người'], scrRows,
    'Thuật ngữ = khách dừng xem giải thích ≥0,6 giây. Biểu đồ = rê/chạm để xem số. Thử bối cảnh = bấm đổi bối cảnh/kịch bản để chạy lại mô hình.');

  // 4) Cách khám phá
  const nav = bcRun_(['customEvent:nav_via', 'customEvent:target_id'], ['eventCount', 'activeUsers'], bcEv_(['nav_click']))
    .map(r => ['Bấm điều hướng', BC.VIA[r.d[0]] || r.d[0], bcSec_(r.d[1]), r.m[0], r.m[1]]);
  // Một lượt xem có thể gửi đường đi nhiều lần (mỗi lần dài thêm): bỏ đường đi là phần đầu của đường đi dài hơn
  const rawPaths = bcRun_(['customEvent:visit_path'], ['eventCount'], bcEv_(['visit_path'])).filter(r => r.d[0]);
  const paths = rawPaths.filter(r => !rawPaths.some(o => o !== r && o.d[0].indexOf(r.d[0] + '-') === 0))
    .map(r => ['Đường đi', '', r.d[0].split('-').map(x => bcSec_(x.replace(/^a_/, 'appx_'))).join(' → '), r.m[0], '']);
  const depth = bcRun_(['customEvent:percent'], ['activeUsers'], bcEv_(['scroll_depth']))
    .map(r => ['Cuộn trang tới', '', r.d[0] + '% chiều dài', '', r.m[0]]);
  const dev = bcRun_(['deviceCategory'], ['activeUsers', 'userEngagementDuration'])
    .map(r => ['Thiết bị', r.d[0], 'TB ' + (r.m[0] ? Math.round(r.m[1] / r.m[0]) : 0) + ' giây tương tác', '', r.m[0]]);
  bcSheet_('BC · Cách khám phá', ['Loại', 'Cách', 'Tới / chi tiết', 'Số lần', 'Số người'],
    nav.sort((a, b) => b[3] - a[3]).concat(paths.sort((a, b) => b[3] - a[3]).slice(0, 20), depth, dev),
    'Đường đi = thứ tự các phần khách dừng ≥3 giây trong một lần xem.');

  // 5) Khối nội dung có giá trị: đọc lâu + nhiều người + bị chép / mở chi tiết trong khối đó
  const blk = bcRun_(['customEvent:section_id', 'customEvent:block_id'], ['customEvent:read_secs', 'activeUsers', 'eventCount'], bcEv_(['block_time'])).filter(r => r.d[0] && r.d[1])
    .map(r => [bcSec_(r.d[0]), r.d[1].replace(/_/g, ' '), Math.round(r.m[0] / 6) / 10, r.m[1], r.m[1] ? Math.round(r.m[0] / r.m[1]) : 0, r.m[2]])
    .sort((a, b) => b[2] - a[2]);
  bcSheet_('BC · Khối nội dung', ['Phần', 'Khối (theo tiêu đề mục nhỏ)', 'Tổng phút đọc', 'Số người', 'TB giây / người', 'Số lượt'], blk,
    'Khối = đoạn nằm dưới một tiêu đề mục nhỏ. Khối được đọc lâu và nhiều người = nội dung có giá trị, nên phát huy.');

  // 6) Mạch kể chuyện: phễu theo thứ tự các phần
  const steps = bcRun_(['customEvent:step_no', 'customEvent:section_id', 'customEvent:story_order'], ['activeUsers', 'eventCount'], bcEv_(['story_step']));
  const stepAgg = {};
  steps.forEach(r => {
    const k = r.d[0] + '|' + r.d[1], o = stepAgg[k] || (stepAgg[k] = {step: Number(r.d[0]), sec: r.d[1], users: 0, in_order: 0, skip_ahead: 0, go_back: 0});
    o.users += r.m[0]; o[r.d[2]] = (o[r.d[2]] || 0) + r.m[1];
  });
  const done = bcRun_(['customEvent:story_order'], ['activeUsers'], bcEv_(['story_complete']));
  const storyRows = Object.values(stepAgg).sort((a, b) => a.step - b.step).map(o =>
    ['Bước ' + o.step, bcSec_(o.sec), o.users, totalUsers ? Math.round(o.users / totalUsers * 100) : 0, o.in_order, o.skip_ahead, o.go_back])
    .concat(done.map(r => ['Đọc hết', r.d[0] === 'in_order' ? 'đúng thứ tự từ đầu tới cuối' : 'đủ mọi phần nhưng không theo thứ tự', r.m[0], totalUsers ? Math.round(r.m[0] / totalUsers * 100) : 0, '', '', '']));
  bcSheet_('BC · Mạch kể chuyện', ['Bước', 'Phần', 'Số người tới', '% người xem', 'Đúng thứ tự', 'Nhảy cóc tới', 'Quay lại'], storyRows,
    'Thứ tự câu chuyện = thứ tự các phần trên trang. Nhảy cóc = bỏ qua phần trước để tới phần này; quay lại = đọc phần trước sau khi đã đọc phần sau.');

  // 7) Nhận định tự động
  bcInsights_(totalUsers, secRows, scrRows, nav, order, secReach, blk, storyRows);

  SpreadsheetApp.getActiveSpreadsheet().toast('Đã cập nhật báo cáo đọc · ' + Utilities.formatDate(new Date(), BC.TZ, 'dd/MM HH:mm'));
}

function bcInsights_(n, secRows, scrRows, nav, order, reach, blk, storyRows) {
  const out = [];
  const add = (a, b) => out.push([a, b]);
  add('Cập nhật', Utilities.formatDate(new Date(), BC.TZ, 'dd/MM/yyyy HH:mm') + ' · dữ liệu từ ' + BC.START + ' (GA4 trễ vài giờ tới ~1 ngày)');
  add('Số người xem', String(n));
  if (n < 5) add('⚠ Lưu ý', 'Chưa tới 5 người xem — các nhận định dưới đây chỉ là tín hiệu ban đầu, chưa đủ để kết luận.');
  const main = secRows.filter(r => order.includes(r[5]));
  const byAvg = main.filter(r => r[2] > 0).slice().sort((a, b) => b[3] - a[3]);
  if (main.length && main[0][1] > 0) add('Phần được xem nhiều nhất', main.slice(0, 3).filter(r => r[1] > 0).map(r => r[0] + ' (' + r[1] + ' phút, ' + r[4] + '% người xem)').join(' · '));
  if (byAvg.length) add('Điểm mạnh — giữ chân lâu nhất', byAvg.slice(0, 2).map(r => r[0] + ' (TB ' + r[3] + ' giây/người)').join(' · '));
  const weak = main.filter(r => n >= 1 && (r[4] < 40 || (r[2] > 0 && r[3] < 15)));
  if (weak.length) add('Điểm yếu — ít người tới hoặc lướt nhanh', weak.map(r => r[0] + ' (' + r[4] + '% người tới, TB ' + r[3] + ' giây)').join(' · '));
  let drop = null, prev = null;
  order.forEach(k => { const v = n ? (reach[k] || 0) / n : 0; if (prev !== null && prev - v > (drop ? drop.gap : 0.15)) drop = {k, gap: prev - v}; prev = v; });
  if (drop) add('Chỗ khách bỏ đi nhiều nhất', 'Trước phần «' + bcSec_(drop.k) + '»: giảm ' + Math.round(drop.gap * 100) + ' điểm % người đọc so với phần liền trước');
  if (blk && blk.length) add('Khối nội dung có giá trị nhất (nên phát huy)', blk.slice(0, 5).map(r => '«' + r[1] + '» @ ' + r[0] + ' (' + r[2] + ' phút, ' + r[3] + ' người)').join(' · '));
  const thin = (blk || []).filter(r => r[3] >= 2 && r[4] < 5);
  if (thin.length) add('Khối bị lướt qua (≤5 giây/người)', thin.slice(0, 5).map(r => '«' + r[1] + '» @ ' + r[0]).join(' · '));
  const finish = (storyRows || []).filter(r => r[0] === 'Đọc hết').reduce((a, r) => a + r[2], 0);
  if (storyRows && storyRows.length) add('Mạch kể chuyện', 'Đọc hết câu chuyện: ' + finish + '/' + n + ' người. ' +
    storyRows.filter(r => r[0] !== 'Đọc hết').map(r => r[0] + ' ' + r[1] + ': ' + r[3] + '%' + (r[5] ? ' (nhảy cóc ×' + r[5] + ')' : '')).join(' → '));
  const pick = (ev, k) => scrRows.filter(r => r[0] === BC.EV[ev]).slice(0, k);
  const lines = [['term_view', 'Thuật ngữ khách hay tra'], ['detail_open', 'Phần chi tiết hay được mở'], ['pdf_open', 'PDF gốc hay được kiểm'], ['control_change', 'Bối cảnh / kịch bản hay được thử'], ['copy_text', 'Phần hay bị chép'], ['section_revisit', 'Phần khách quay lại đọc lại']];
  lines.forEach(([ev, label]) => { const t = pick(ev, 3); if (t.length) add(label, t.map(r => r[2] + (r[1] ? ' @ ' + r[1] : '') + ' ×' + r[3]).join(' · ')); });
  if (nav.length) {
    const via = nav.reduce((m, r) => { m[r[1]] = (m[r[1]] || 0) + r[3]; return m; }, {});
    add('Khách khám phá chủ yếu bằng', Object.entries(via).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + ' ×' + v).join(' · '));
  }
  add('Cách đọc', 'Điểm mạnh/yếu ở đây là TÍN HIỆU hành vi (thời gian, tỉ lệ tới, thao tác), không phải đánh giá nội dung. Nên đối chiếu thêm với phản hồi trực tiếp của khách.');
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('BC · Nhận định') || ss.insertSheet('BC · Nhận định', 0);
  sh.clear();
  sh.getRange(1, 1, out.length, 2).setValues(out);
  sh.getRange(1, 1, out.length, 1).setFontWeight('bold');
  sh.setColumnWidth(1, 300); sh.setColumnWidth(2, 900);
  sh.getRange(1, 2, out.length, 1).setWrap(true);
}

/** Tab «Link theo kênh»: thêm/làm mới cột «Báo cáo chính sách thu nhập» (link ?r=mã theo kênh, cùng mã với portfolio)
 *  và sửa dòng Threads (CV/Portfolio dùng UTM riêng vì portfolio chưa có mã ?r=threads). Chạy lại bao nhiêu lần cũng được. */
function taoCotLinkBaoCao() {
  const BASE = 'https://teoteo1081.github.io/tjnguyenthao/chinh-sach-thu-nhap-dai-ly/';
  const SITE = 'https://teoteo1081.github.io/tjnguyenthao/';
  const CODE = {'facebook group': 'facebook', 'instagram': 'instagram', 'threads': 'threads', 'linkedin': 'linkedin', 'zalo': 'zalo',
    'email': 'email', 'bạn bè giới thiệu': 'ban_be', 'upwork': 'upwork', 'freelancer.com': 'freelancer', 'fiverr': 'fiverr',
    'vlance': 'vlance', 'topcv': 'topcv', 'vietnamworks': 'vietnamworks', 'khác': 'other', 'link gốc': ''};
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Link theo kênh');
  const link = (url, text) => SpreadsheetApp.newRichTextValue().setText(text).setLinkUrl(url).build();
  const last = sh.getLastRow();
  const names = sh.getRange(1, 1, last, 1).getValues().map(r => String(r[0]).trim());
  let col = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].indexOf('Báo cáo chính sách thu nhập') + 1;
  if (!col) { col = sh.getLastColumn() + 1; sh.getRange(1, col).setValue('Báo cáo chính sách thu nhập').setFontWeight('bold'); }
  names.forEach((n, i) => {
    if (i === 0) return;
    const key = n.toLowerCase(), r = i + 1;
    if (key === 'threads') {
      const utm = 'utm_source=threads&utm_medium=social&utm_campaign=tim_viec_2026';
      sh.getRange(r, 2).setRichTextValue(link(SITE + 'cv.html?' + utm, 'Mở CV'));
      sh.getRange(r, 3).setRichTextValue(link(SITE + '?' + utm, 'Mở Portfolio'));
      sh.getRange(r, 4).setValue('UTM riêng cho Threads (portfolio chưa có mã ?r=threads)');
    }
    if (Object.prototype.hasOwnProperty.call(CODE, key)) {
      sh.getRange(r, col).setRichTextValue(link(BASE + (CODE[key] ? '?r=' + CODE[key] : ''), 'Mở báo cáo'));
    } else if (/^tạo link/.test(key)) {
      sh.getRange(r, col).setValue('Thêm .tên_bài sau mã: ' + BASE + '?r=linkedin.bai_roi');
    }
  });
  sh.autoResizeColumn(col);
}

/** Tab «Link theo kênh»: 2 cột cuối = link web MỚI tjthaonguyen (KHÔNG ngày tháng), lấy từ link cột CV/Portfolio
 *  (web cũ tjnguyenthao, CÓ ngày tháng) và chỉ đổi tên web — giữ nguyên mã ?r= / UTM. Chạy lại bao nhiêu lần cũng được. */
function taoCotWebMoi() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Link theo kênh');
  const last = sh.getLastRow();
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const OLD_CV = 'CV (web cũ — CÓ ngày tháng)', OLD_PF = 'Portfolio (web cũ — CÓ ngày tháng)';
  const NEW_CV = 'CV mới (KHÔNG ngày tháng)', NEW_PF = 'Portfolio mới (KHÔNG ngày tháng)';
  sh.getRange(1, 2).setValue(OLD_CV); sh.getRange(1, 3).setValue(OLD_PF);
  const colOf = (name) => { let c = head.indexOf(name) + 1; if (!c) { c = sh.getLastColumn() + 1; sh.getRange(1, c).setValue(name).setFontWeight('bold'); } return c; };
  const cCv = colOf(NEW_CV), cPf = colOf(NEW_PF);
  for (let r = 2; r <= last; r++) {
    [[2, cCv], [3, cPf]].forEach(([from, to]) => {
      const rt = sh.getRange(r, from).getRichTextValue();
      const url = rt && (rt.getLinkUrl() || (rt.getRuns().find(x => x.getLinkUrl()) || {getLinkUrl: () => null}).getLinkUrl());
      if (!url) { sh.getRange(r, to).clearContent(); return; }
      const nu = url.replace(/tjnguyenthao/g, 'tjthaonguyen');
      sh.getRange(r, to).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(rt.getText()).setLinkUrl(nu).build());
    });
  }
  sh.getRange(1, 2, 1, sh.getLastColumn()).setFontWeight('bold');
  sh.autoResizeColumn(cCv); sh.autoResizeColumn(cPf);
}
