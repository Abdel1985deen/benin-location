(function () {
  // Pour les logos : placez ces deux images à côté de ce fichier.
  var PUBS = [
    { nom: "ALTECH INNOV", texte: "Découvrez nos services et nos projets.",
      lien: "https://altechinnov.netlify.app/", logo: "/logo-altechinnov.png", fond: "#10275c" },
    { nom: "Agro connect", texte: "Découvrez la plateforme Agro connect.",
      lien: "https://agro-connect-a5ds.onrender.com/", logo: "/logo-agroconnect.png", fond: "#14532d" }
  ];

  function demarrer() {
    if (document.getElementById("pubx")) return;
    var zone = document.getElementById("pub-partenaires");
    var style = document.createElement("style");
    style.textContent =
      "#pubx{position:relative;max-width:420px;margin:16px auto;border-radius:14px;overflow:hidden;color:#fff;font-family:system-ui,sans-serif;box-shadow:0 8px 24px #0005}" +
      "#pubx.flottant{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));margin:0 auto;z-index:9999}" +
      "#pubx a{display:flex;gap:12px;align-items:center;padding:14px 44px 30px 14px;color:#fff;text-decoration:none;min-height:64px}" +
      "#pubx .logo{width:64px;height:64px;flex:none;border-radius:10px;background:#fff;color:#111;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px;overflow:hidden}" +
      "#pubx img{width:100%;height:100%;object-fit:contain}" +
      "#pubx b{display:block;font-size:17px}#pubx span{font-size:14px}" +
      "#pubx button{position:absolute;border:0;cursor:pointer;color:#fff}" +
      "#pubx .fermer{top:6px;right:6px;width:32px;height:32px;background:#0004;border-radius:50%;font-size:18px}" +
      "#pubx .points{position:absolute;bottom:6px;left:0;right:0;display:flex;justify-content:center;gap:4px}" +
      "#pubx .points button{position:static;width:24px;height:8px;border-radius:4px;background:#fff5;padding:0}" +
      "#pubx .points button.actif{background:#fff}";
    document.head.appendChild(style);

    var boite = document.createElement("aside");
    boite.id = "pubx";
    boite.setAttribute("aria-label", "Publicité");
    if (!zone) boite.className = "flottant";
    boite.innerHTML = '<a target="_blank" rel="noopener"><div class="logo"></div><div><b></b><span></span></div></a>' +
      '<button class="fermer" aria-label="Fermer la publicité">×</button><div class="points"></div>';
    (zone || document.body).appendChild(boite);

    var actuel = 0, pause = false;
    var lien = boite.querySelector("a"), logo = boite.querySelector(".logo");
    var points = boite.querySelector(".points");

    function afficher(i) {
      actuel = i;
      var p = PUBS[i];
      boite.style.background = p.fond;
      lien.href = p.lien;
      boite.querySelector("b").textContent = p.nom;
      boite.querySelector("span").textContent = p.texte;
      var img = new Image();
      img.alt = "Logo " + p.nom;
      img.onerror = function () { img.replaceWith(p.nom.slice(0, 2).toUpperCase()); };
      img.src = p.logo;
      logo.textContent = "";
      logo.appendChild(img);
      Array.prototype.forEach.call(points.children, function (b, n) {
        b.className = n === i ? "actif" : "";
      });
    }

    PUBS.forEach(function (p, i) {
      var b = document.createElement("button");
      b.setAttribute("aria-label", p.nom);
      b.onclick = function () { afficher(i); };
      points.appendChild(b);
    });

    boite.onmouseenter = function () { pause = true; };
    boite.onmouseleave = function () { pause = false; };
    var calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var minuterie = calme ? null : setInterval(function () {
      if (!pause) afficher((actuel + 1) % PUBS.length);
    }, 4000);
    boite.querySelector(".fermer").onclick = function () {
      clearInterval(minuterie);
      boite.remove();
    };
    afficher(0);
  }

  if (document.readyState === "complete") demarrer();
  else window.addEventListener("load", demarrer);
})();
