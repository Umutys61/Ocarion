// Dil seçimi: adres #tr veya #en ile açar, yoksa tarayıcının dili. Hiçbir şey saklanmaz.
(function () {
  var root = document.documentElement;
  var asked = /^#(tr|en)$/.exec(location.hash);
  root.dataset.lang = root.lang = asked ? asked[1] : /^tr/i.test(navigator.language) ? "tr" : "en";

  function show(lang) {
    root.dataset.lang = root.lang = lang;
    document.title = root.getAttribute("data-title-" + lang);
    document.querySelectorAll("a[data-page]").forEach(function (a) { a.hash = lang; });
  }

  // #tr-silme gibi bir bölüm bağlantısı hangi dildeyse sayfa o dile geçer.
  function follow() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (id === "tr" || id === "en") { show(id); return; }
    var el = id && document.getElementById(id), part = el && el.closest("body [lang]");
    if (part) { show(part.lang); el.scrollIntoView(); }
  }

  document.addEventListener("DOMContentLoaded", function () {
    show(root.dataset.lang);
    follow();
    document.querySelector("[data-switch]").addEventListener("click", function () {
      var next = root.dataset.lang === "tr" ? "en" : "tr";
      history.replaceState(null, "", "#" + next);
      show(next);
    });

    road();
    team();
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

  // Takımda hep üç kahraman ve bir yol arkadaşı vardır: yeni gelen, en eskinin yerini alır.
  function team() {
    var stage = document.querySelector(".camp");
    if (!stage) return;
    var skills = document.querySelector(".skills");
    var chosen = Array.from(document.querySelectorAll('.card[aria-pressed="true"]'), function (c) { return c.dataset.hero; });
    var slots = chosen.slice();
    chosen.forEach(function (id) { slots[+stage.querySelector('[data-hero="' + id + '"]').style.getPropertyValue("--slot")] = id; });
    chosen = slots.slice();

    function stand(id, slot) {
      var body = stage.querySelector('[data-hero="' + id + '"]');
      body.hidden = slot < 0;
      if (slot < 0) body.style.removeProperty("--slot"); else body.style.setProperty("--slot", slot);
      body.setAttribute("style", body.getAttribute("style").replace(/--slot:\s+/, "--slot:")); // stil seçicisi boşluksuz arar
      body.classList.toggle("now", slot >= 0);
    }

    document.querySelectorAll(".card").forEach(function (card) {
      card.addEventListener("click", function () {
        var id = card.dataset.hero, cheer = stage.querySelector('[data-hero="' + id + '"]');
        if (slots.indexOf(id) >= 0) { // takımdaysa yalnız vuruşunu gösterir
          cheer.classList.remove("now");
          void cheer.offsetWidth;
          cheer.classList.add("now");
          return;
        }
        var out = chosen.shift(), slot = slots.indexOf(out);
        chosen.push(id);
        slots[slot] = id;
        stand(out, -1);
        stand(id, slot);
        document.querySelector('.card[data-hero="' + out + '"]').setAttribute("aria-pressed", "false");
        card.setAttribute("aria-pressed", "true");
        var old = skills.querySelector('[data-hero="' + out + '"]'), fresh = skills.querySelector('[data-hero="' + id + '"]');
        old.hidden = true;
        fresh.hidden = false;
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
      });
    });
  }

  function spot(i, salt) { var v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.547; return v - Math.floor(v); }

  function load(names, prefix) {
    var art = {};
    return Promise.all(names.map(function (name) {
      art[name] = new Image();
      art[name].src = "img/" + prefix + name + ".webp";
      return art[name].decode();
    })).then(function () { return art; });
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
    canvas.parentNode.addEventListener("click", function (e) { if (!e.target.closest("button, a")) happy = clock; });

    function phase(now, start, length) { return Math.max(0, Math.min(1, (now - start) / length)); }

    load(["scene", "halo", "fox", "hood", "scarf", "flame", "rays"], "open_").then(function (art) {
      function fit(box, ratio) {
        wide = box.width >= 900;
        var step = Math.max(1, ratio) >= 2 ? .25 : .5, room = canvas.height;
        var want = wide ? Math.min(room * .93 / (TABLE + 34), canvas.width * .5 / WIDE) : Math.max(canvas.width / WIDE, Math.min(room * .6 / TABLE, canvas.width / 215));
        scale = Math.max(1, (wide ? Math.floor : Math.ceil)(want / step) * step);
        left = Math.round(wide ? canvas.width * .725 - 135 * scale : (canvas.width - WIDE * scale) / 2);
        top = Math.round(wide ? room - (TABLE + 44) * scale : room * .8 - TABLE * scale);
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

  // Koşan gezgin: hızlar piksel/saniye, ayağı yolda kaymaz.
  function journey(canvas) {
    var PACE = 60;
    var layers = [["peaks", PACE / 16], ["hills", PACE / 8], ["forest", PACE / 4], ["trees", PACE / 2], ["ground", PACE], ["bushes", PACE * 2]];
    var draw = canvas.getContext("2d"), art, time = 0, scale, width, height, floor;
    var stars = Array.from({ length: 90 }, function (_, i) { return [spot(i, 3), spot(i, 4), i % 9 === 0]; });

    function fit(box, ratio) {
      scale = Math.max(1, Math.round(ratio * (box.width < 700 ? 1.5 : 2)));
      width = canvas.width / scale;
      height = canvas.height / scale;
      floor = Math.round(height * (box.width < 700 ? .76 : .8));
    }

    // Kayma ekran pikseline oturur; çizim pikseline oturtulursa yavaş katmanlar sıçrar.
    function snap(v) { return Math.round(v * scale) / scale; }

    function paint(now) {
      time = now;
      draw.setTransform(scale, 0, 0, scale, 0, 0);
      draw.imageSmoothingEnabled = false;
      draw.fillStyle = "#1d162e";
      draw.fillRect(0, 0, width, height);
      stars.forEach(function (s, i) {
        draw.globalAlpha = s[2] ? .6 + .4 * Math.sin(time * (1.6 + i * .02) + i) : .35;
        draw.fillStyle = s[2] ? "#ffc04a" : "#b9a6d8";
        var x = Math.round(s[0] * width), y = Math.round(s[1] * floor * .8);
        draw.fillRect(x, y, 1, 1);
        if (s[2]) { draw.fillRect(x - 1, y, 3, 1); draw.fillRect(x, y - 1, 1, 3); }
      });
      draw.globalAlpha = 1;
      layers.forEach(function (layer) {
        var image = art[layer[0]];
        var y = layer[0] === "ground" ? floor : layer[0] === "bushes" ? floor + 9 - image.height : floor - image.height;
        if (layer[0] === "bushes") travellers();
        for (var x = -snap(time * layer[1] % image.width); x < width; x += image.width) draw.drawImage(image, x, y);
        if (layer[0] === "ground") { draw.fillStyle = "#0d0921"; draw.fillRect(0, floor + image.height - 1, width, height); }
      });
    }

    function travellers() {
      var at = Math.round(width / 2 - 26), run = Math.floor(time * PACE / 3) % 12, trot = Math.floor(time * PACE / 4) % 8;
      var glow = draw.createRadialGradient(at + 65, floor - 18, 2, at + 65, floor - 18, 62);
      glow.addColorStop(0, "rgba(255,184,76,.34)");
      glow.addColorStop(1, "rgba(255,184,76,0)");
      draw.fillStyle = glow;
      draw.fillRect(at, floor - 82, 130, 128);
      for (var i = 0; i < 12; i++) {
        var age = (time * (.7 + i % 3 * .15) + i * .37) % 1;
        draw.globalAlpha = Math.min(1, age * 8) * (1 - age);
        draw.fillStyle = age < .5 ? "#ffc04a" : "#f47a20";
        draw.fillRect(Math.round(at + 66 - age * (60 + i % 4 * 14)), Math.round(floor - 14 - age * (8 + i % 5 * 5)), 1 + i % 2, 1);
      }
      draw.globalAlpha = 1;
      draw.drawImage(art.runner_fox, trot * 48, 0, 48, 40, snap(at - 50 + 3 * Math.sin(time * 1.9)), floor + 2 - 40, 48, 40);
      draw.drawImage(art.runner, run * 80, 0, 80, 40, at, floor + 2 - 40, 80, 40);
    }

    load(layers.map(function (l) { return l[0]; }).concat("runner", "runner_fox"), "").then(function (images) {
      art = images;
      play(canvas, fit, paint, 0);
    });
  }
})();
