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

    var regions = document.querySelectorAll(".region");
    regions.forEach(function (region) {
      region.addEventListener("click", function () {
        region.setAttribute("aria-pressed", region.getAttribute("aria-pressed") !== "true");
        var left = document.querySelectorAll('.region[aria-pressed="false"]').length;
        document.getElementById("all-lit").hidden = left > 0;
      });
    });

    var canvas = document.querySelector(".opening canvas");
    if (canvas) opening(canvas);
  });
  addEventListener("hashchange", follow);

  // Oyunun açılış sahnesi (OpeningView.cs): hızlar piksel/saniye, gezginin ayağı yolda kaymaz.
  function opening(canvas) {
    var PACE = 60, calm = matchMedia("(prefers-reduced-motion: reduce)");
    var layers = [["peaks", PACE / 16], ["hills", PACE / 8], ["forest", PACE / 4], ["trees", PACE / 2], ["ground", PACE], ["bushes", PACE * 2]];
    var draw = canvas.getContext("2d"), art = {}, time = 0, last = 0, seen = true, scale, width, height, floor, running = false;
    var stars = Array.from({ length: 90 }, function (_, i) { return [spot(i, 3), spot(i, 4), i % 9 === 0]; });

    function spot(i, salt) { var v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.547; return v - Math.floor(v); }

    function fit() {
      var ratio = window.devicePixelRatio || 1, box = canvas.getBoundingClientRect();
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
      scale = Math.max(1, Math.round(ratio * (box.width < 700 ? 1.5 : box.height < 700 ? 2 : 2.6)));
      width = canvas.width / scale;
      height = canvas.height / scale;
      floor = Math.round(height * .76);
      paint();
    }

    // Kayma ekran pikseline oturur; çizim pikseline oturtulursa yavaş katmanlar sıçrar.
    function snap(v) { return Math.round(v * scale) / scale; }

    function paint() {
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

    function step(now) {
      if (!seen || calm.matches || document.hidden) { running = false; return; }
      time += Math.min(.05, (now - last) / 1000 || 0);
      last = now;
      paint();
      requestAnimationFrame(step);
    }

    function wake() {
      if (running) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(step);
    }

    Promise.all(layers.map(function (l) { return l[0]; }).concat("runner", "runner_fox").map(function (name) {
      art[name] = new Image();
      art[name].src = "img/" + name + ".webp";
      return art[name].decode();
    })).then(function () {
      fit();
      addEventListener("resize", fit);
      new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen) wake(); }).observe(canvas);
      document.addEventListener("visibilitychange", wake);
      calm.addEventListener("change", wake);
      wake();
    });
  }
})();
