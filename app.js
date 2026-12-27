/* صور إلى PDF — تحويل صور لملف PDF جوه المتصفح.
   مكتبة الـPDF: pdf-lib (MIT © 2019 Andrew Dillon) — التفاصيل فى NOTICE وlicenses.html */
(function () {
  'use strict';

  var AR = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  function toAr(v) { return String(v).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function $(id) { return document.getElementById(id); }

  var A4 = [595.28, 841.89], A5 = [419.53, 595.28];
  var MAX = 40;
  var items = [];          // { file, url, w, h, rot, ok }
  var last = { pages: 0, bytes: 0 };

  function setStatus(msg, kind) {
    var s = $('status');
    s.textContent = msg || '';
    s.className = 'status' + (kind ? ' ' + kind : '');
  }

  function renderCount() {
    var n = items.length;
    $('count').textContent = n ? (toAr(n) + ' صورة') : 'مفيش صور لسه';
    $('makeBtn').disabled = n === 0;
    $('clearBtn').disabled = n === 0;
  }

  /* مصدر واحد للحقيقة: الأبعاد المعروضة بعد تطبيق EXIF (دوران الموبايل) */
  function displayBitmap(file) {
    if (!window.createImageBitmap) return Promise.reject(new Error('المتصفح مش بيدعم قراءة الصور'));
    return createImageBitmap(file, { imageOrientation: 'from-image' })
      .catch(function () { return createImageBitmap(file); })
      .catch(function () { throw new Error('الصيغة مش مدعومة — حوّلها لـJPG أو PNG'); });
  }

  /* نحوّل الصورة لبايتات مطابقة للاتجاه الظاهرى (EXIF متطبّق على البكسلات) */
  function normalise(bitmap, file) {
    var c = document.createElement('canvas');
    c.width = bitmap.width; c.height = bitmap.height;
    c.getContext('2d').drawImage(bitmap, 0, 0);
    var isJpg = /jpe?g/i.test(file.type || '') || /\.jpe?g$/i.test(file.name || '');
    var type = isJpg ? 'image/jpeg' : 'image/png';
    return new Promise(function (resolve, reject) {
      c.toBlob(function (blob) {
        if (!blob) { reject(new Error('مش قادر أقرا الصورة')); return; }
        blob.arrayBuffer().then(function (buf) {
          resolve({ bytes: new Uint8Array(buf), type: type, w: bitmap.width, h: bitmap.height });
        });
      }, type, 0.92);
    });
  }

  function render() {
    var list = $('list');
    list.innerHTML = '';
    items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.className = 'item';

      var th = document.createElement('div');
      th.className = 'thumb';
      th.style.backgroundImage = 'url("' + it.url + '")';
      th.style.transform = 'rotate(' + it.rot + 'deg)';
      li.appendChild(th);

      var meta = document.createElement('div');
      meta.className = 'meta';
      var nm = document.createElement('div');
      nm.className = 'name';
      nm.textContent = it.file.name || 'صورة';
      var dim = document.createElement('div');
      dim.className = 'dim';
      dim.textContent = 'صفحة ' + toAr(i + 1) + ' · عرض ' + toAr(it.w) + ' · طول ' + toAr(it.h) + (it.rot ? ' · ملفوفة ' + toAr(it.rot) + '\u00B0' : '');
      meta.appendChild(nm); meta.appendChild(dim);
      li.appendChild(meta);

      var btns = document.createElement('div');
      btns.className = 'btns';
      function mk(label, aria, fn, disabled) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ghost';
        b.textContent = label;
        b.setAttribute('aria-label', aria);
        if (disabled) b.disabled = true;
        b.addEventListener('click', fn);
        return b;
      }
      btns.appendChild(mk('↑', 'حرّك الصورة لفوق', function () { move(i, -1); }, i === 0));
      btns.appendChild(mk('↓', 'حرّك الصورة لتحت', function () { move(i, 1); }, i === items.length - 1));
      btns.appendChild(mk('لف', 'لف الصورة ٩٠ درجة', function () { rotate(i); }, false));
      btns.appendChild(mk('شيل', 'شيل الصورة', function () { remove(i); }, false));
      li.appendChild(btns);
      list.appendChild(li);
    });
    renderCount();
  }

  function move(i, dir) {
    var j = i + dir;
    if (j < 0 || j >= items.length) return;
    var t = items[i]; items[i] = items[j]; items[j] = t;
    render();
  }
  function rotate(i) { items[i].rot = (items[i].rot + 90) % 360; render(); }
  function remove(i) {
    URL.revokeObjectURL(items[i].url);
    items.splice(i, 1);
    render();
  }

  function addFiles(files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    if (items.length + list.length > MAX) {
      setStatus('الحد الأقصى ' + toAr(MAX) + ' صورة فى المرة', 'err');
      list = list.slice(0, Math.max(0, MAX - items.length));
      if (!list.length) return;
    }
    var bad = 0;
    var chain = Promise.resolve();
    list.forEach(function (f) {
      chain = chain.then(function () {
        var url = URL.createObjectURL(f);
        return displayBitmap(f).then(function (bmp) {
          var w = bmp.width, h = bmp.height;
          if (bmp.close) bmp.close();
          items.push({ file: f, url: url, w: w, h: h, rot: 0, ok: true });
        }).catch(function () {
          bad++;
          URL.revokeObjectURL(url);
        });
      });
    });
    chain.then(function () {
      render();
      if (bad) setStatus(toAr(bad) + ' صورة مش مدعومة واتشالت — الصيغة مش مقروءة فى المتصفح ده (HEIC من آيفون مثلًا). حوّلها لـJPG أو PNG وجرّب تانى.', 'err');
      else setStatus('اتضافت ' + toAr(list.length) + ' صورة — رتّبهم وبعدها دوس «اعمل PDF»', 'ok');
    });
  }

  function pageSize(img, rot, opt) {
    var mg = opt.margin;
    if (opt.size === 'fit') {
      var w = (rot % 180 === 0) ? img.width : img.height;
      var h = (rot % 180 === 0) ? img.height : img.width;
      return [w + mg * 2, h + mg * 2];
    }
    var base = opt.size === 'a5' ? A5 : A4;
    var pw = base[0], ph = base[1];
    if (opt.orient === 'landscape') { var t = pw; pw = ph; ph = t; }
    return [pw, ph];
  }

  function place(img, rot, pw, ph, mg) {
    var boxW = Math.max(1, pw - mg * 2), boxH = Math.max(1, ph - mg * 2);
    var iw = (rot % 180 === 0) ? img.width : img.height;
    var ih = (rot % 180 === 0) ? img.height : img.width;
    var k = Math.min(boxW / iw, boxH / ih);
    var W = iw * k, H = ih * k;               // المقاس المرئى على الصفحة
    var cx = pw / 2, cy = ph / 2;
    var w = W, h = H, x = cx - W / 2, y = cy - H / 2;
    if (rot === 90) { w = H; h = W; x = cx + W / 2; y = cy - H / 2; }
    else if (rot === 180) { x = cx + W / 2; y = cy + H / 2; }
    else if (rot === 270) { w = H; h = W; x = cx - W / 2; y = cy + H / 2; }
    return { x: x, y: y, width: w, height: h };
  }

  async function toPngBytes(file) {
    var bmp = await createImageBitmap(file);
    var c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    var blob = await new Promise(function (res) { c.toBlob(res, 'image/png'); });
    return new Uint8Array(await blob.arrayBuffer());
  }

  async function build() {
    if (!items.length) return;
    var PDFLib = window.PDFLib;
    if (!PDFLib) { setStatus('المكتبة مش محمّلة — أعِد تحميل الصفحة', 'err'); return; }
    $('makeBtn').disabled = true;
    $('dl').hidden = true;
    var opt = { size: $('size').value, orient: $('orient').value, margin: +$('margin').value };
    try {
      var doc = await PDFLib.PDFDocument.create();
      for (var i = 0; i < items.length; i++) {
        setStatus('بجهّز الصورة ' + toAr(i + 1) + ' من ' + toAr(items.length));
        await new Promise(function (r) { setTimeout(r, 0); });   // نسيب الواجهة تتنفّس
        var it = items[i];
        var bmp = await displayBitmap(it.file);
        var norm = await normalise(bmp, it.file);
        if (bmp.close) bmp.close();
        var img = norm.type === 'image/jpeg' ? await doc.embedJpg(norm.bytes) : await doc.embedPng(norm.bytes);
        var shown = { width: norm.w, height: norm.h };   // الأبعاد المعروضة (بعد EXIF) — نفس اللى الليبل بيحسبها

        var dims = pageSize(shown, it.rot, opt);
        var page = doc.addPage([dims[0], dims[1]]);
        var pos = place(shown, it.rot, dims[0], dims[1], opt.margin);
        page.drawImage(img, {
          x: pos.x, y: pos.y, width: pos.width, height: pos.height,
          rotate: PDFLib.degrees(it.rot)
        });
      }
      var out = await doc.save();
      last.pages = doc.getPageCount();
      last.bytes = out.length;
      var blob = new Blob([out], { type: 'application/pdf' });
      var url = URL.createObjectURL(blob);
      var a = $('dl');
      a.href = url;
      a.download = 'sowar-' + new Date().toISOString().slice(0, 10) + '.pdf';
      a.hidden = false;
      setStatus('الملف جاهز — ' + toAr(last.pages) + ' صفحة · ' + toAr(Math.round(last.bytes / 1024)) + ' كيلوبايت. دوس «تنزيل الملف»', 'ok');
    } catch (e) {
      setStatus('حصلت مشكلة وأنا بجهّز الملف: ' + (e && e.message ? e.message : 'خطأ غير معروف'), 'err');
    }
    $('makeBtn').disabled = items.length === 0;
  }

  $('pickBtn').addEventListener('click', function () { $('files').click(); });
  $('files').addEventListener('change', function (e) { addFiles(e.target.files); e.target.value = ''; });
  $('makeBtn').addEventListener('click', build);
  $('clearBtn').addEventListener('click', function () {
    items.forEach(function (it) { URL.revokeObjectURL(it.url); });
    items = [];
    $('dl').hidden = true;
    setStatus('');
    render();
  });

  /* خطّاف فحص داخلى (مش بيغيّر السلوك) */
  window.__sowarDebug = function () {
    return {
      items: items.length,
      rotations: items.map(function (it) { return it.rot; }),
      dims: items.map(function (it) { return [it.w, it.h]; }),
      pages: last.pages,
      bytes: last.bytes,
      hasLink: !$('dl').hidden
    };
  };

  /* أوفلاين: تسجيل الـservice worker */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  render();
})();
