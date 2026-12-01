/**
 * Real Payosports · envío de avisos por correo.
 * Se ejecuta como el míster (su Gmail). La web llama a este script con el id del aviso recién publicado;
 * el script lee el aviso y los correos de los jugadores en Firestore y les manda un correo.
 * Cada aviso solo se envía una vez (se marca con emailed = true).
 */
var PROJECT = 'real-payosports';
var WEB = 'https://carlosrs97.github.io/real-payosports/#avisos';
var BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/';

function doPost(e) {
  try {
    var id = JSON.parse(e.postData.contents).id;
    if (!/^[A-Za-z0-9]{10,40}$/.test(id || '')) return out({ ok: false, error: 'id no válido' });
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      var doc = fs('GET', 'avisos/' + id);
      if (!doc || !doc.fields) return out({ ok: false, error: 'aviso no encontrado' });
      var f = plain(doc.fields);
      if (f.emailed) return out({ ok: true, sent: f.emailedTo || 0, already: true });
      var emails = listEmails();
      if (!emails.length) return out({ ok: false, error: 'ningún jugador ha guardado su correo todavía' });
      var subject = '[Real Payosports] ' + (f.tipo || 'Aviso') + ': ' + (f.titulo || '');
      MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail() || emails[0], bcc: emails.join(','),
        subject: subject, body: textBody(f), htmlBody: htmlBody(f), name: 'Real Payosports' });
      fs('PATCH', 'avisos/' + id + '?updateMask.fieldPaths=emailed&updateMask.fieldPaths=emailedTo',
        { fields: { emailed: { booleanValue: true }, emailedTo: { integerValue: String(emails.length) } } });
      return out({ ok: true, sent: emails.length });
    } finally { lock.releaseLock(); }
  } catch (err) { return out({ ok: false, error: String(err && err.message || err).slice(0, 200) }); }
}

function doGet() { return out({ ok: true, info: 'Envío de avisos del Real Payosports' }); }

function listEmails() {
  var res = fs('GET', 'emails?pageSize=300'); var seen = {}; var list = [];
  (res.documents || []).forEach(function (d) {
    var m = d.fields && d.fields.email && d.fields.email.stringValue;
    if (m && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m) && !seen[m.toLowerCase()]) { seen[m.toLowerCase()] = 1; list.push(m); }
  });
  return list;
}

function fs(method, path, body) {
  var r = UrlFetchApp.fetch(BASE + path, {
    method: method, contentType: 'application/json', muteHttpExceptions: true,
    payload: body ? JSON.stringify(body) : undefined,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROJECT }
  });
  var code = r.getResponseCode();
  if (code === 404) return null;
  if (code >= 300) throw new Error('Firestore ' + code + ': ' + r.getContentText().slice(0, 150));
  return JSON.parse(r.getContentText() || '{}');
}

function plain(fields) {
  var o = {}; Object.keys(fields).forEach(function (k) {
    var v = fields[k]; o[k] = v.stringValue !== undefined ? v.stringValue : v.booleanValue !== undefined ? v.booleanValue
      : v.integerValue !== undefined ? Number(v.integerValue) : v.doubleValue !== undefined ? v.doubleValue : null;
  }); return o;
}

function when(f) {
  if (!f.fecha) return '';
  var d; try { d = Utilities.parseDate(f.fecha, 'Europe/Madrid', "yyyy-MM-dd'T'HH:mm"); } catch (e) { return f.fecha; }
  return Utilities.formatDate(d, 'Europe/Madrid', "EEEE d 'de' MMMM, HH:mm").replace(/^./, function (c) { return c.toUpperCase(); });
}
var DIAS = { Monday: 'Lunes', Tuesday: 'Martes', Wednesday: 'Miércoles', Thursday: 'Jueves', Friday: 'Viernes', Saturday: 'Sábado', Sunday: 'Domingo' };
var MESES = { January: 'enero', February: 'febrero', March: 'marzo', April: 'abril', May: 'mayo', June: 'junio', July: 'julio', August: 'agosto', September: 'septiembre', October: 'octubre', November: 'noviembre', December: 'diciembre' };
function es(s) { return s.replace(/Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday/, function (m) { return DIAS[m]; }).replace(/January|February|March|April|May|June|July|August|September|October|November|December/, function (m) { return MESES[m]; }); }

function textBody(f) {
  var l = [(f.tipo || 'Aviso') + ': ' + (f.titulo || '')];
  if (f.fecha) l.push('Cuándo: ' + es(when(f)));
  if (f.lugar) l.push('Dónde: ' + f.lugar);
  if (f.texto) l.push('', f.texto);
  if ((f.tipo || '') !== 'Aviso') l.push('', 'Confirma si vas en la web: ' + WEB);
  else l.push('', 'Más en la web: ' + WEB);
  return l.join('\n');
}

function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function htmlBody(f) {
  var ask = (f.tipo || '') !== 'Aviso';
  return '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border-radius:14px;overflow:hidden;border:1px solid #d3dbf3">' +
    '<div style="background:#0a1660;color:#fff;padding:18px 22px;border-bottom:4px solid #f5c518">' +
    '<div style="font-size:13px;letter-spacing:.04em;color:#f5c518;font-weight:bold">REAL PAYOSPORTS · ' + esc((f.tipo || 'Aviso').toUpperCase()) + '</div>' +
    '<div style="font-size:24px;font-weight:bold;margin-top:4px">' + esc(f.titulo) + '</div></div>' +
    '<div style="padding:18px 22px;color:#0b1440;font-size:16px;line-height:1.5">' +
    (f.fecha ? '<p style="margin:0 0 6px"><b>Cuándo:</b> ' + esc(es(when(f))) + '</p>' : '') +
    (f.lugar ? '<p style="margin:0 0 6px"><b>Dónde:</b> ' + esc(f.lugar) + '</p>' : '') +
    (f.texto ? '<p style="margin:14px 0;white-space:pre-wrap">' + esc(f.texto) + '</p>' : '') +
    '<p style="margin:18px 0 4px"><a href="' + WEB + '" style="background:#f5c518;color:#050c3a;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:10px;display:inline-block">' +
    (ask ? 'Confirmar asistencia' : 'Ver en la web') + '</a></p></div>' +
    '<div style="background:#eef2fb;color:#4b5784;font-size:12px;padding:10px 22px">Te llega porque estás en la web del Real Payosports. Lo envía el míster.</div></div>';
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Ejecútalo una vez desde el editor para autorizar los permisos. */
function autorizar() { ScriptApp.getOAuthToken(); UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true }); MailApp.getRemainingDailyQuota(); Logger.log('Autorizado'); }
