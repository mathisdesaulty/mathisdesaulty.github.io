// Agrandissement des images d'article au clic (clic ou Échap pour fermer)
(function () {
  var imgs = document.querySelectorAll('.content img');
  if (!imgs.length) return;

  var dialog = document.createElement('dialog');
  dialog.className = 'img-zoom';
  var big = document.createElement('img');
  dialog.appendChild(big);
  document.body.appendChild(dialog);

  // Un clic n'importe où ferme l'aperçu ; Échap est géré nativement par <dialog>
  dialog.addEventListener('click', function () { dialog.close(); });

  imgs.forEach(function (img) {
    img.classList.add('zoomable');
    img.addEventListener('click', function () {
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      dialog.showModal();
    });
  });
})();
