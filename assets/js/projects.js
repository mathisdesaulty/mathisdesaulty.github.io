// Boutons < > du carrousel de projets : défile d'une carte.
document.querySelectorAll(".projects").forEach(function (box) {
  var track = box.querySelector(".projects-track");
  var btns = box.querySelectorAll(".projects-btn");
  if (!track) return;

  function update() {
    var max = track.scrollWidth - track.clientWidth - 2;
    btns[0].disabled = track.scrollLeft <= 2;
    btns[1].disabled = track.scrollLeft >= max;
  }

  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      var card = track.querySelector(".project-card");
      var step = card ? card.getBoundingClientRect().width + 16 : track.clientWidth;
      track.scrollBy({ left: step * Number(b.dataset.dir), behavior: "smooth" });
    });
  });

  track.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
});
