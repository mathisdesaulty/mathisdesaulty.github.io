// Envoi du formulaire de feedback sans quitter la page.
(function () {
  document.querySelectorAll(".feedback-form").forEach(function (form) {
    var button = form.querySelector("button[type=submit]");
    var status = form.querySelector(".feedback-status");
    var label = button.textContent;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.querySelector(".feedback-hp").checked) return;

      button.disabled = true;
      button.textContent = button.dataset.sending;
      status.textContent = "";
      status.classList.remove("is-ok", "is-error");

      var data = new FormData(form);
      // L'email du lecteur (s'il est donné) sert d'adresse de réponse.
      if (data.get("email")) data.set("replyto", data.get("email"));

      fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: data,
      })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res.success) throw new Error(res.message);
          form.reset();
          status.textContent = status.dataset.ok;
          status.classList.add("is-ok");
        })
        .catch(function () {
          status.textContent = status.dataset.error;
          status.classList.add("is-error");
        })
        .finally(function () {
          button.disabled = false;
          button.textContent = label;
        });
    });
  });
})();
