// Contact forms: tag the email subject with the chosen topic, then send through Formspree.
// While no Formspree ID is set in _data/site.yml, the forms stay in preview mode and send nothing.
document.querySelectorAll('form[data-form]').forEach(function (form) {
  var status = form.querySelector('[data-status]');
  var button = form.querySelector('button[type="submit"]');
  var topic = form.elements['project_type'];
  var message = form.elements['message'];
  var messageLabel = form.querySelector('[data-message-label]');
  var pdfMessage = form.dataset.pdfMessage || '';
  var certs = form.querySelector('[data-certs]');

  function show(text, kind) {
    status.textContent = text;
    status.className = 'form-status field-wide' + (kind ? ' is-' + kind : '');
  }

  function kind() {
    var option = topic.options[topic.selectedIndex];
    return (option && option.dataset.kind) || 'project';
  }

  // Show the extra questions for testimonials and job applications, and only those.
  function sync() {
    var k = kind();
    form.querySelectorAll('.subform').forEach(function (box) {
      var on = box.dataset.kind === k;
      box.hidden = !on;
      box.disabled = !on;
    });
    form.querySelectorAll('[data-hide-for]').forEach(function (el) {
      el.hidden = el.dataset.hideFor.split(' ').indexOf(k) !== -1;
    });
    message.required = k !== 'apply';
    if (messageLabel) {
      messageLabel.innerHTML = k === 'testimonial' ? 'Your testimonial'
        : k === 'apply' ? 'Anything else you would like us to know? <span class="optional">(optional)</span>'
        : 'Project details';
    }
    if (k === 'pdf' && !message.value.trim()) message.value = pdfMessage;
    if (k !== 'pdf' && message.value === pdfMessage) message.value = '';
    syncCerts();
  }
  topic.addEventListener('change', sync);

  // "None yet" and real certifications cannot both be checked. At least one box is required.
  function syncCerts() {
    if (!certs) return;
    var boxes = certs.querySelectorAll('input[type="checkbox"]');
    var picked = [];
    boxes.forEach(function (b) { if (b.checked) picked.push(b.value); });
    certs.querySelector('input[name="certifications"]').value = picked.join(', ');
    boxes[0].setCustomValidity(picked.length || certs.closest('fieldset.subform').disabled ? '' : 'Check at least one box, or "None yet".');
  }
  if (certs) {
    certs.addEventListener('change', function (e) {
      var none = certs.querySelector('[data-none]');
      if (e.target === none && none.checked) {
        certs.querySelectorAll('input[type="checkbox"]').forEach(function (b) { if (b !== none) b.checked = false; });
      } else if (e.target.checked) {
        none.checked = false;
      }
      syncCerts();
    });
  }

  // Links elsewhere on the site open the contact form on the right choice:
  // #request-pdf, #share-testimonial, #apply-<job id> (from the Careers page).
  function pick(k) {
    for (var i = 0; i < topic.options.length; i++) {
      if (topic.options[i].dataset.kind === k) { topic.selectedIndex = i; return true; }
    }
    return false;
  }
  function fromHash() {
    var h = decodeURIComponent((location.hash || '').slice(1));
    if (!h || !form.id) return;
    var ok = false;
    if (h === 'request-pdf') ok = pick('pdf');
    else if (h === 'share-testimonial') ok = pick('testimonial');
    else if (h.indexOf('apply') === 0) {
      ok = pick('apply');
      var id = h.slice(6);
      var position = form.elements['position'];
      if (ok && position) {
        for (var i = 0; i < position.options.length; i++) {
          if (position.options[i].dataset.id === (id || 'general')) { position.selectedIndex = i; break; }
        }
      }
    }
    if (ok) {
      sync();
      form.scrollIntoView({ block: 'start' });
      form.elements['name'].focus({ preventScroll: true });
    }
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();
  sync();

  // Leave out the attach box's file when that box is hidden (for example, on a job application).
  function formData() {
    var data = new FormData(form);
    form.querySelectorAll('input[type="file"]').forEach(function (input) {
      if (input.closest('[hidden]')) data.delete(input.name);
    });
    return data;
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    syncCerts();
    if (!form.reportValidity()) return;

    // Files: check the size before sending, and drop the attach box's file when it is hidden.
    var tooBig = false;
    form.querySelectorAll('input[type="file"]').forEach(function (input) {
      var holder = input.closest('[hidden], fieldset[disabled]');
      if (holder) return;
      var max = parseFloat(input.dataset.maxMb || '10') * 1024 * 1024;
      if (input.files[0] && input.files[0].size > max) tooBig = true;
    });
    if (tooBig) {
      show('That file is larger than 10 MB. Please attach a smaller file, or email it to us.', 'error');
      return;
    }

    var name = form.elements['name'].value.trim() || 'website visitor';
    var k = kind();
    if (k === 'apply') {
      form.elements['subject'].value = '[Application: ' + form.elements['position'].value + '] from ' + name;
    } else {
      form.elements['subject'].value = '[' + (topic.value || 'General') + '] Website inquiry from ' + name;
    }

    if (form.dataset.live !== 'true') {
      show('Preview only: this form is not connected yet, so nothing was sent.', 'error');
      return;
    }

    button.disabled = true;
    show('Sending…');
    fetch(form.action, {
      method: 'POST',
      body: formData(),
      headers: { 'Accept': 'application/json' }
    }).then(function (response) {
      if (response.ok) {
        form.reset();
        sync();
        show(k === 'apply' ? 'Thank you for applying. We will be in touch.' : 'Thank you. Your message was sent, and we will reply soon.', 'ok');
      } else {
        throw new Error('Send failed');
      }
    }).catch(function () {
      var email = form.dataset.email;
      show('The message did not send. Please email us' + (email ? ' at ' + email : '') + '.', 'error');
    }).finally(function () {
      button.disabled = false;
    });
  });
});
