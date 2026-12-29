// Tek dilli sayfada (/en/, /de/…) dil bellidir, seçince öteki sayfaya gidilir. Dil seçimi: adres #tr, #en, #de… ile açar, yoksa tarayıcının dili, o da yoksa İngilizce. Hiçbir şey saklanmaz.
(function () {
  var root = document.documentElement;
  var langs = ["tr", "en", "de", "fr", "es", "pt"];
  function known(name) { return langs.indexOf(name) >= 0; }
  var only = root.getAttribute("data-only"), base = only ? "../" : "";
  root.dataset.lang = root.lang = only || [location.hash.slice(1)].concat((navigator.languages || [navigator.language]).map(function (l) { return l.slice(0, 2).toLowerCase(); })).filter(known)[0] || "en";

  function show(lang) {
    root.dataset.lang = root.lang = lang;
    document.title = root.getAttribute("data-title-" + lang);
    document.querySelector("[data-switch]").value = lang;
    document.querySelectorAll("a[data-page]").forEach(function (a) { a.hash = lang; });
  }

  // #tr-silme gibi bir bölüm bağlantısı hangi dildeyse sayfa o dile geçer.
  function follow() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (known(id)) { if (!only) show(id); return; }
    var el = id && document.getElementById(id), part = el && el.closest("body [lang]");
    if (!part) return;
    // Yasal metnin İngilizcesini Almanca, Fransızca… ziyaretçi de okur; bölüme gidince dili değişmesin.
    if (part.lang === "tr" || root.dataset.lang === "tr") show(part.lang);
    el.scrollIntoView();
  }

  document.addEventListener("DOMContentLoaded", function () {
    show(root.dataset.lang);
    follow();
    document.querySelector("[data-switch]").addEventListener("change", function () {
      if (only) { location.href = "../" + this.value + "/" + (music.on ? "#ses" : ""); return; } // müzik açıksa öteki dilin sayfasında sürsün
      history.replaceState(null, "", "#" + this.value);
      show(this.value);
    });

    road();
    team();
    films();
    sound();
    var first = document.querySelector(".opening canvas"), last = document.querySelector(".last canvas");
    if (first) opening(first);
    if (last) journey(last);
  });
  addEventListener("hashchange", follow);

  // Ocak, ekranın ortasına gelince bir kez kendiliğinden yanar; dokununca söner ya da yanar.
  function road() {
    var regions = document.querySelectorAll(".region");
    function light(region, on) {
      region.setAttribute("aria-pressed", on);
      document.getElementById("all-lit").hidden = document.querySelector('.region[aria-pressed="false"]') !== null;
    }
    var near = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        near.unobserve(e.target);
        light(e.target.closest(".region"), true);
      });
    }, { rootMargin: "0px 0px -34% 0px" });
    regions.forEach(function (region) {
      var fire = region.querySelector(".fire");
      near.observe(fire);
      region.addEventListener("click", function () {
        near.unobserve(fire);
        light(region, region.getAttribute("aria-pressed") !== "true");
      });
    });
  }

  var music = { on: false, off: false, wake: function () {} }, greet = function () {}; // greet: açılıştaki tilki sevinir

  // Oyunun müziği. Site sessiz açılır: düğme ya da açılıştaki tilki başlatır, dosyalar ancak o zaman iner. Önce Ocarina çağrısı, sonra bütün sayfada kampın müziği.
  function sound() {
    var button = document.querySelector("[data-sound]"), Context = window.AudioContext || window.webkitAudioContext;
    if (!button) return;
    if (!Context) { button.hidden = true; return; }
    var PAD = .15, FADE = .6, CALL = 6.2; // PAD: tools/site-muzik.py'nin döngü payı. CALL: çağrı biterken kampın müziği girer
    var length = +button.dataset.sound, call = true, ready = null, playing = false, context, master, rest;

    function get(name) {
      return fetch(base + "sound/" + name + ".mp3").then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(function (data) {
        return new Promise(function (done, fail) { context.decodeAudioData(data, done, fail); });
      });
    }

    function begin(clips) {
      if (playing || !music.on) return;
      playing = true;
      if (scrollY > innerHeight * .5) clips[1] = null; // çağrı girişe aittir, aşağıda başlayan müzikte çalmaz
      var enter = context.createGain(), camp = context.createBufferSource(), start = context.currentTime + (clips[1] ? CALL : 0);
      enter.connect(master);
      enter.gain.value = 0;
      enter.gain.setValueAtTime(0, start);
      enter.gain.linearRampToValueAtTime(1, start + 2.4);
      camp.buffer = clips[0];
      camp.loop = true;
      camp.loopStart = PAD;
      camp.loopEnd = PAD + length;
      camp.connect(enter);
      camp.start(start, PAD);
      if (!clips[1]) return;
      var first = context.createBufferSource();
      first.buffer = clips[1];
      first.connect(master);
      first.start();
    }

    function open() {
      if (!context) {
        context = new Context();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
      }
      if (ready) return;
      ready = Promise.all([get("camp"), call ? get("call") : null]);
      ready.catch(function () { ready = null; if (music.on) turn(false); }); // inmedi: düğmeye yeniden basınca denenir
    }

    // Kapanınca ses yumuşar ve durur; açılınca kaldığı yerden sürer.
    function turn(on) {
      music.on = on;
      button.setAttribute("aria-pressed", on);
      clearTimeout(rest);
      open();
      var now = context.currentTime, gain = master.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(on ? .8 : 0, now + (on ? .15 : FADE));
      if (!on) { rest = setTimeout(function () { context.suspend(); }, FADE * 1000 + 100); return; }
      context.resume();
      greet();
      ready.then(begin, function () {});
    }

    music.wake = function () { if (!music.on && !music.off) turn(true); };
    button.addEventListener("click", function () { music.off = music.on; turn(!music.on); }); // düğmeyle kapatanın müziğini tilki yeniden açmaz
    function scrolled() { document.documentElement.classList.toggle("away", scrollY > 140); }
    addEventListener("scroll", scrolled, { passive: true });
    scrolled();
    document.addEventListener("visibilitychange", function () {
      if (!music.on) return;
      if (document.hidden) context.suspend(); else context.resume();
    });

    if (location.hash === "#ses") { // müzik açıkken dil değiştirildi: çağrı yeniden çalmaz
      history.replaceState(null, "", location.pathname + location.search);
      call = false;
      turn(true);
      setTimeout(function () { if (context.state !== "running" && music.on) turn(false); }, 400); // tarayıcı izin vermedi
    }
  }

  var crew = []; // takım seçiminde ateşin başındakiler, soldan sağa; sonuncusu yol arkadaşı

  // Takımda hep üç kahraman ve bir yol arkadaşı vardır: yeni gelen, en eskinin yerini alır.
  function team() {
    var stage = document.querySelector(".camp");
    if (!stage) return;
    var skills = document.querySelector(".skills");
    var chosen = Array.from(document.querySelectorAll('.card[aria-pressed="true"]'), function (c) { return c.dataset.hero; });
    var slots = chosen.slice();
    chosen.forEach(function (id) { slots[+stage.querySelector('[data-hero="' + id + '"]').style.getPropertyValue("--slot")] = id; });
    chosen = slots.slice();
    crew = slots.concat(document.querySelector('.pet[aria-pressed="true"]').dataset.pet);

    function stand(id, slot) {
      var body = stage.querySelector('[data-hero="' + id + '"]');
      body.hidden = slot < 0;
      if (slot < 0) body.style.removeProperty("--slot"); else body.style.setProperty("--slot", slot);
      body.setAttribute("style", body.getAttribute("style").replace(/--slot:\s+/, "--slot:")); // stil seçicisi boşluksuz arar
      body.classList.toggle("now", slot >= 0);
    }

    // Telefonda sahnenin altında yalnız son dokunulan kahramanın yeteneği yazar.
    function tell(id) {
      skills.querySelectorAll("li").forEach(function (li) { li.classList.toggle("fresh", li.dataset.hero === id); });
    }

    document.querySelectorAll(".card").forEach(function (card) {
      card.addEventListener("click", function () {
        var id = card.dataset.hero, cheer = stage.querySelector('[data-hero="' + id + '"]');
        if (slots.indexOf(id) >= 0) { // takımdaysa yalnız vuruşunu gösterir
          cheer.classList.remove("now");
          void cheer.offsetWidth;
          cheer.classList.add("now");
          tell(id);
          return;
        }
        var out = chosen.shift(), slot = slots.indexOf(out);
        chosen.push(id);
        slots[slot] = crew[slot] = id;
        stand(out, -1);
        stand(id, slot);
        document.querySelector('.card[data-hero="' + out + '"]').setAttribute("aria-pressed", "false");
        card.setAttribute("aria-pressed", "true");
        var old = skills.querySelector('[data-hero="' + out + '"]'), fresh = skills.querySelector('[data-hero="' + id + '"]');
        old.hidden = true;
        fresh.hidden = false;
        tell(id);
        slots.forEach(function (s) { skills.append(skills.querySelector('[data-hero="' + s + '"]')); });
      });
    });
    document.querySelectorAll(".pet").forEach(function (button) {
      button.addEventListener("click", function () {
        var old = document.querySelector('.pet[aria-pressed="true"]');
        if (old === button) return;
        old.setAttribute("aria-pressed", "false");
        button.setAttribute("aria-pressed", "true");
        stand(old.dataset.pet, -1);
        stand(button.dataset.pet, 3);
        crew[3] = button.dataset.pet;
      });
    });
  }

  function spot(i, salt) { var v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.547; return v - Math.floor(v); }

  function load(names, prefix) {
    var art = {};
    return Promise.all(names.map(function (name) {
      art[name] = new Image();
      art[name].src = base + "img/" + prefix + name + ".webp";
      return art[name].decode();
    })).then(function () { return art; });
  }

  // Tuvalde tıklanınca karşılık veren yerin üstünde imleç el olur. inside: tuvalin kendi pikseliyle.
  function hand(canvas, inside) {
    canvas.addEventListener("pointermove", function (e) {
      var box = canvas.getBoundingClientRect(), ratio = canvas.width / box.width;
      canvas.style.cursor = inside((e.clientX - box.left) * ratio, (e.clientY - box.top) * ratio) ? "pointer" : "";
    }, { passive: true });
  }

  // Tuval yalnız görünürken çizilir; hareketi azaltan ayarda tek kare durur.
  function play(canvas, fit, paint, still) {
    var calm = matchMedia("(prefers-reduced-motion: reduce)"), time = 0, last = 0, seen = false, running = false;
    function step(now) {
      if (!seen || calm.matches || document.hidden) { running = false; return; }
      time += Math.min(.05, (now - last) / 1000 || 0);
      last = now;
      paint(time);
      requestAnimationFrame(step);
    }
    function wake() {
      if (running) return;
      if (calm.matches) { paint(still); return; }
      running = true;
      last = performance.now();
      requestAnimationFrame(step);
    }
    function refit() {
      var ratio = window.devicePixelRatio || 1, box = canvas.getBoundingClientRect();
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
      fit(box, ratio);
      paint(calm.matches ? still : time);
    }
    refit();
    addEventListener("resize", refit);
    new MutationObserver(refit).observe(document.documentElement, { attributeFilter: ["data-lang"] }); // dil değişince yazının boyu da değişir
    document.fonts.ready.then(refit);
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen) wake(); }).observe(canvas);
    document.addEventListener("visibilitychange", wake);
    calm.addEventListener("change", wake);
  }

  // Oyunun açılışı (OpeningView.cs): karanlıkta gözler açılır, fener yanınca tilki ile gezgin görünür. Ölçüler sahnenin sol üstünden, çizim pikseli.
  function opening(canvas) {
    var WIDE = 270, TABLE = 288, TALL = 418, FX = 133, FY = 233;
    var draw = canvas.getContext("2d"), desk = document.createElement("canvas"), pen = desk.getContext("2d"), veil = document.createElement("canvas");
    var scale, left, top, wide, look = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, happy = -9, clock = 0;
    desk.width = veil.width = WIDE;
    desk.height = veil.height = TALL;

    // Geniş ekranda sahnenin kenarları fenerin ışığından uzaklaştıkça basamak basamak karanlığa karışır.
    (function () {
      var v = veil.getContext("2d"), data = v.createImageData(WIDE, TALL), grid = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      for (var y = 0; y < TALL; y++) for (var x = 0; x < WIDE; x++) {
        var far = Math.pow(Math.pow(Math.abs(x - 135) / 135, 2.6) + Math.pow(Math.abs(y - 165) / 225, 2.6), 1 / 2.6);
        var light = Math.max(0, Math.min(1, (1 - far) / .3)) * 5;
        var level = Math.floor(light) + (light % 1 > (grid[(y >> 1) % 4 * 4 + (x >> 1) % 4] + .5) / 16 ? 1 : 0);
        data.data[(y * WIDE + x) * 4 + 3] = Math.min(255, level * 51);
      }
      v.putImageData(data, 0, 0);
    })();

    addEventListener("pointermove", function (e) {
      if (!scale) return;
      var box = canvas.getBoundingClientRect(), ratio = canvas.width / box.width;
      var x = ((e.clientX - box.left) * ratio - left) / scale - 180, y = ((e.clientY - box.top) * ratio - top) / scale - 120;
      var far = Math.max(60, Math.hypot(x, y));
      aim = { x: x / far * 6, y: y / far * 5 };
    }, { passive: true });
    greet = function () { happy = clock; };
    function touched(x, y) { return scale && Math.abs(x - left - 135 * scale) < 125 * scale && y > top && y < top + TABLE * scale; }
    canvas.parentNode.addEventListener("click", function (e) {
      if (e.target.closest("button, a, select")) return;
      var box = canvas.getBoundingClientRect(), ratio = canvas.width / box.width;
      greet();
      if (touched((e.clientX - box.left) * ratio, (e.clientY - box.top) * ratio)) music.wake();
    });
    hand(canvas, touched);

    function phase(now, start, length) { return Math.max(0, Math.min(1, (now - start) / length)); }

    load(["scene", "halo", "fox", "hood", "scarf", "flame", "rays"], "open_").then(function (art) {
      function fit(box, ratio) {
        wide = box.width >= 900;
        var step = Math.max(1, ratio) >= 2 ? .25 : .5, room = canvas.height, table = (canvas.parentNode.querySelector(".lead").offsetTop - 14) * ratio; // dar ekranda yazı masanın üstünde durur
        var want = wide ? Math.min(room * .93 / (TABLE + 34), canvas.width * .5 / WIDE) : Math.max(canvas.width / WIDE, Math.min((table - 120 * ratio) / TABLE, canvas.width / 215));
        scale = Math.max(1, (wide ? Math.floor : Math.ceil)(want / step) * step);
        left = Math.round(wide ? canvas.width * .725 - 135 * scale : (canvas.width - WIDE * scale) / 2);
        top = Math.round(wide ? room - (TABLE + 44) * scale : table - TABLE * scale);
      }

      function paint(now) {
        clock = now;
        var lit = phase(now, .7, .75), beat = (now + 1.2) % 3.1, flicker = Math.sin(now * 11) * Math.sin(now * 4.3);
        var breath = Math.round(Math.sin(now * 2.6) * 1.2), sway = Math.round(Math.sin(now * 2.6 - 1.1) * 1.2);
        look.x += (aim.x - look.x) * .12;
        look.y += (aim.y - look.y) * .12;
        draw.setTransform(1, 0, 0, 1, 0, 0);
        draw.imageSmoothingEnabled = pen.imageSmoothingEnabled = false;
        var sky = draw.createLinearGradient(0, 0, 0, canvas.height);
        sky.addColorStop(0, "#100c18");
        sky.addColorStop(1, "#21152f");
        draw.fillStyle = sky;
        draw.fillRect(0, 0, canvas.width, canvas.height);
        var dot = Math.max(1, Math.round(scale)), i;
        for (i = 0; i < 120; i++) {
          var big = i % 11 === 0, sx = Math.round(spot(i, 3) * canvas.width / dot) * dot, sy = Math.round(spot(i, 4) * canvas.height * .7 / dot) * dot;
          draw.globalAlpha = (big ? .55 + .45 * Math.sin(now * (1.6 + i * .02) + i) : .4) * (.35 + .65 * lit);
          draw.fillStyle = big ? "#ffcf49" : "#b9a6d8";
          draw.fillRect(sx, sy, dot, dot);
          if (big) { draw.fillRect(sx - dot, sy, dot * 3, dot); draw.fillRect(sx, sy - dot, dot, dot * 3); }
        }
        draw.globalAlpha = lit * (.9 + .1 * flicker);
        draw.drawImage(art.halo, left + (FX - 220 - 30) * scale, top + (98 - 220 - 30) * scale, 500 * scale, 500 * scale);
        draw.globalAlpha = 1;

        pen.globalCompositeOperation = "source-over";
        pen.clearRect(0, 0, WIDE, TALL);
        pen.drawImage(art.scene, 0, 0);
        pen.drawImage(art.scarf, Math.floor(now * 8) % 6 * 80, 0, 80, 146, 190, 124, 80, 146);
        var face = now - happy < 1.6 ? 3 : beat < .05 || beat > .13 && beat < .18 ? 1 : beat < .13 ? 2 : beat > 1.2 && beat < 1.28 || beat > 1.36 && beat < 1.44 ? 4 : 0;
        pen.drawImage(art.fox, face * 128, 0, 128, 174, 0, -breath, 128, 174);
        pen.drawImage(art.hood, 120, -sway);
        var ray = Math.floor(now * 7) % 6;
        if (ray < 4) pen.drawImage(art.rays, 0, ray * 76, WIDE, 76, 0, 194, WIDE, 76);
        pen.drawImage(art.flame, Math.floor(now * 10) % 6 * 56, 0, 56, 56, FX - 28, FY - 28, 56, 56);
        if (wide) { pen.globalCompositeOperation = "destination-in"; pen.drawImage(veil, 0, 0); }

        // Işık fenerden iki halka hâlinde açılır.
        var reach = Math.pow(lit, 1.7) * 620 * scale;
        [[1, .4], [.78, 1]].forEach(function (ring) {
          if (!reach) return;
          draw.save();
          if (lit < 1) { draw.beginPath(); draw.arc(left + FX * scale, top + FY * scale, reach * ring[0], 0, 7); draw.clip(); }
          draw.globalAlpha = lit < 1 ? ring[1] : 1;
          if (lit < 1 || ring[1] === 1) draw.drawImage(desk, left, top, WIDE * scale, TALL * scale);
          draw.restore();
        });

        // Gezginin gözleri: önce karanlıkta açılır, sonra imleci izler, ara ara kırpar.
        var wink = (now + .6) % 2.7, open = phase(now, .15, .14) * (now > 2 && wink < .16 ? Math.abs(wink / .08 - 1) : 1);
        draw.fillStyle = "#fff1d0";
        [[156, 101, 9, 28], [184, 95, 10, 34]].forEach(function (eye) {
          var tall = Math.max(2, Math.round(eye[3] * open));
          if (open > 0) draw.fillRect(Math.round(left + (eye[0] + look.x) * scale), Math.round(top + (eye[1] + (eye[3] - tall) / 2 - sway + look.y) * scale), Math.round(eye[2] * scale), Math.round(tall * scale));
        });

        // Fenerden kalkan kıvılcımlar
        for (i = 0; i < 16; i++) {
          var age = (now * (.26 + i % 4 * .05) + i * .37) % 1, grain = Math.round((1 + i % 2) * scale);
          draw.globalAlpha = Math.min(1, age * 6) * (1 - age) * lit;
          draw.fillStyle = age < .45 ? "#ffcf49" : "#dd5717";
          draw.fillRect(Math.round(left + (FX + (spot(i, 7) - .5) * 150 + 7 * Math.sin(age * 8 + i)) * scale), Math.round(top + (FY - 20 - age * (170 + i % 5 * 30)) * scale), grain, grain);
        }
        draw.globalAlpha = 1;
      }

      play(canvas, fit, paint, 4.2);
    });
  }

  // Kapanış: ziyaretçinin seçtiği takım, oyunun kendi yürüyüş kareleriyle gece yolunda ilerler; yanından geçtiği ocak kendi bölgesinin renginde yanar.
  // Hız çizim pikseli/saniye. march.webp'nin satırları data-march sırasındadır (tools/site-gorsel.py).
  function journey(canvas) {
    var PACE = 46, FRAME = .09, GAP = 118, names = canvas.dataset.march.split(" ");
    var FLAMES = ["164,92,255", "88,216,72", "255,181,46", "74,168,255", "255,79,142", "47,216,196"];
    var draw = canvas.getContext("2d"), sky = document.createElement("canvas"), art, scale, width, height, floor, at, narrow, clock = 0, leap = -9;
    var stars = Array.from({ length: 110 }, function (_, i) { return [spot(i, 3), spot(i, 4), i % 9 === 0]; });

    function fit(box, ratio) {
      narrow = box.width < 700;
      scale = Math.max(1, Math.round(ratio * (narrow ? 2 : 3)));
      width = canvas.width / scale;
      height = canvas.height / scale;
      floor = Math.round(height * (narrow ? .74 : .79));
      at = Math.round(width / 2);
      night();
    }

    // Ufka doğru ısınan gökyüzü, piksel piksel karışan basamaklarla.
    function night() {
      var tones = [[29, 22, 46], [36, 24, 54], [47, 28, 64], [62, 33, 73], [82, 40, 81], [106, 50, 86]];
      sky.width = Math.ceil(width);
      sky.height = floor;
      var pen = sky.getContext("2d"), data = pen.createImageData(sky.width, floor);
      for (var y = 0; y < floor; y++) for (var x = 0; x < sky.width; x++) {
        var level = Math.max(0, (y / floor - .3) / .62) * 5, tone = tones[Math.min(5, Math.floor(level + (GRID[y % 4 * 4 + x % 4] + .5) / 16))];
        data.data.set([tone[0], tone[1], tone[2], 255], (y * sky.width + x) * 4);
      }
      pen.putImageData(data, 0, 0);
    }

    // Kayma ekran pikseline oturur; çizim pikseline oturtulursa yavaş katmanlar sıçrar.
    function snap(v) { return Math.round(v * scale) / scale; }

    function row(name, y, pace) {
      var image = art[name];
      for (var x = -snap(clock * pace % image.width); x < width; x += image.width) draw.drawImage(image, x, y);
    }

    // Fenerin ve ocakların ışığı: kenara doğru piksel piksel seyrelir. Her boy ve renk bir kez çizilir.
    var glows = {}, GRID = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    function glow(x, y, wide, tall, color, power) {
      var id = color + wide + "," + tall, light = glows[id];
      if (!light) {
        light = glows[id] = document.createElement("canvas");
        light.width = wide * 2;
        light.height = tall * 2;
        var pen = light.getContext("2d"), data = pen.createImageData(wide * 2, tall * 2), tone = color.split(",");
        for (var v = 0; v < tall * 2; v++) for (var u = 0; u < wide * 2; u++) {
          var near = 1 - Math.hypot((u + .5) / wide - 1, (v + .5) / tall - 1);
          if (near > 0) data.data.set([tone[0], tone[1], tone[2], Math.floor(near * near * 7 + (GRID[v % 4 * 4 + u % 4] + .5) / 16) * 36], (v * wide * 2 + u) * 4);
        }
        pen.putImageData(data, 0, 0);
      }
      draw.globalAlpha = Math.max(0, Math.min(1, power));
      draw.globalCompositeOperation = "screen";
      draw.drawImage(light, Math.round(x) - wide, Math.round(y) - tall);
      draw.globalCompositeOperation = "source-over";
      draw.globalAlpha = 1;
    }

    function hearths() {
      var gone = clock * PACE, first = Math.floor(gone / GAP) - 1;
      for (var i = first; i * GAP - gone < width + 40; i++) {
        var x = snap(i * GAP - gone), age = (at + 60 - x) / PACE, color = FLAMES[((i % 6) + 6) % 6];
        if (x < -90) continue;
        var frame = 0, line = 0;
        if (age > 0) {
          var swell = Math.min(1, age / .35), puff = age < .5 ? Math.sin(age / .5 * Math.PI) * .5 : 0;
          glow(x, floor - 14, 66, 60, color, (.5 + puff) * swell);
          glow(x, floor + 6, 84, 17, color, .6 * swell);
          frame = Math.floor(clock * 8 + i) % 4;
          line = 1 + ((i % 6) + 6) % 6;
        }
        draw.drawImage(art.fires, frame * 32, line * 40, 32, 40, x - 16, floor - 35, 32, 40);
        if (age > 0) for (var k = 0; k < 14; k++) { // yanarken fışkıran, sonra tek tük kalkan kıvılcımlar
          var life = k < 10 ? age / (.6 + spot(k, i) * .5) : (age * .7 + k * .29) % 1;
          if (life >= 1) continue;
          draw.globalAlpha = 1 - life;
          draw.fillStyle = life < .4 ? "#fff1d0" : "rgb(" + color + ")";
          draw.fillRect(Math.round(x + (spot(k, 5) - .5) * (k < 10 ? 70 * life + 8 : 18)), Math.round(floor - 16 - life * (24 + 40 * spot(k, 6))), 1 + k % 2, 1 + k % 2);
        }
        draw.globalAlpha = 1;
      }
    }

    function travellers() {
      var flicker = Math.sin(clock * 11) * Math.sin(clock * 4.3), room = narrow ? 41 : 52, i;
      glow(at, floor - 26, 120, 74, "255,150,60", .5 + .05 * flicker);
      glow(at, floor + 7, 130, 18, "255,150,60", .6 + .05 * flicker);
      var jump = (clock - leap) / .5, up = jump < 1 ? Math.round(4 * jump * (1 - jump) * 20) : 0;
      [3, 0, 1, 2].forEach(function (who, place) { // arkadan öne: yol arkadaşı, sonra ateşin başındaki sırayla kahramanlar
        var x = Math.round(at + (place - 1.5) * room), high = who === 3 ? up : 0, line = names.indexOf(crew[who]);
        draw.fillStyle = "rgba(13,9,33,.5)";
        draw.fillRect(x - 15 + (high >> 1), floor, 32 - high, 2);
        draw.fillRect(x - 11, floor + 2, 24 - high, 1);
        draw.drawImage(art.march, Math.floor(clock / FRAME + place * 2) % 6 * 96, line * 66, 96, 66, x - 47, floor + 1 - 64 - high, 96, 66);
      });
      for (i = 0; i < 14; i++) { // takımın ateşinden kalkan kıvılcımlar
        var age = (clock * (.3 + i % 3 * .08) + i * .37) % 1;
        draw.globalAlpha = Math.min(1, age * 8) * (1 - age) * .9;
        draw.fillStyle = age < .45 ? "#ffcf49" : "#f47a20";
        draw.fillRect(Math.round(at + (spot(i, 8) - .5) * 190 - age * 34 + 3 * Math.sin(age * 7 + i)), Math.round(floor - 6 - age * (40 + i % 5 * 9)), 1, 1);
      }
      draw.globalAlpha = 1;
    }

    function paint(now) {
      clock = now;
      draw.setTransform(scale, 0, 0, scale, 0, 0);
      draw.imageSmoothingEnabled = false;
      draw.fillStyle = "#0d0921";
      draw.fillRect(0, 0, width, height);
      draw.drawImage(sky, 0, 0);
      stars.forEach(function (s, i) {
        var x = Math.round(s[0] * width), y = Math.round(s[1] * floor * .62);
        if (y > floor * .1 && y < floor * (narrow ? .5 : .58) && Math.abs(s[0] - .5) * width < (narrow ? width : 150)) return; // yazının üstüne yıldız düşmesin
        draw.globalAlpha = s[2] ? .6 + .4 * Math.sin(clock * (1.6 + i * .02) + i) : .4;
        draw.fillStyle = s[2] ? "#ffcf49" : "#b9a6d8";
        draw.fillRect(x, y, 1, 1);
        if (s[2]) { draw.fillRect(x - 1, y, 3, 1); draw.fillRect(x, y - 1, 1, 3); }
      });
      draw.globalAlpha = 1;
      var sink = narrow ? 0 : 1; // geniş ekranda dağlar yazının altında kalsın
      row("peaks", floor - art.peaks.height + 52 * sink, PACE / 26);
      row("hills", floor - art.hills.height + 26 * sink, PACE / 13);
      row("forest", floor - art.forest.height + 8 * sink, PACE / 7);
      row("trees", floor - art.trees.height + 34 * sink, PACE / 3.4);
      row("road", floor - 9, PACE);
      hearths();
      travellers();
      row("bushes", floor + 23, PACE * 1.6);
    }

    canvas.addEventListener("click", function () { if (clock - leap > .6) leap = clock; }); // yol arkadaşı sıçrar
    hand(canvas, function (x, y) { return scale && Math.abs(x / scale - at) < 125 && y / scale > floor - 66 && y / scale < floor + 8; });

    load(["peaks", "hills", "forest", "trees", "bushes", "road", "fires", "march"], "").then(function (images) {
      art = images;
      play(canvas, fit, paint, 5.6);
    });
  }

  // Savaş filmi: yalnız ekrandayken oynar (öteki dilinki gizli, hiç inmez). Hareketi azaltan ziyaretçide kendisi başlamaz.
  function films() {
    var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelectorAll("video").forEach(function (film) {
      var held = calm, seen = false;
      function sync() {
        if (seen && !held) film.play().catch(function () { film.controls = true; }); // tarayıcı izin vermezse düğmesi görünsün
        else film.pause();
      }
      function toggle(event) { event.preventDefault(); held = !film.paused; sync(); }
      film.addEventListener("click", toggle);
      film.addEventListener("keydown", function (event) { if (event.key === "Enter" || event.key === " ") toggle(event); });
      new IntersectionObserver(function (entries) { seen = entries[entries.length - 1].isIntersecting; sync(); }, { threshold: .25 }).observe(film);
    });
  }
})();
