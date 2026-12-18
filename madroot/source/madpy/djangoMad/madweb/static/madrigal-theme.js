/* Header menus, tooltips, copy buttons, and table scrolling */
(function () {
  'use strict';

  var $ = window.jQuery;
  var toggle = document.querySelector('.mh-menu-toggle');
  var nav = document.getElementById('mh-nav');

  function setMenu(open) {
    if (!toggle || !nav) return;
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      setMenu(!nav.classList.contains('is-open'));
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setMenu(false);
        toggle.focus();
      }
    });

    document.addEventListener('click', function (event) {
      if (nav.classList.contains('is-open') && !nav.contains(event.target) && !toggle.contains(event.target)) {
        setMenu(false);
      }
    });

    window.matchMedia('(min-width: 1100px)').addEventListener('change', function (mq) {
      if (mq.matches) setMenu(false);
    });
  }

  // An open menu can obscure the focused element (WCAG 2.4.11).
  document.addEventListener('focusin', function (event) {
    var target = event.target;
    if (nav && nav.classList.contains('is-open') && !nav.contains(target) && !toggle.contains(target)) {
      setMenu(false);
    }
    var open = document.querySelectorAll('.mh-nav .dropdown.open');
    for (var i = 0; i < open.length; i++) {
      // Opening one menu closes the others.
      if ($ && open[i].classList.contains('open') && !open[i].contains(target)) {
        $(open[i]).children('[data-toggle="dropdown"]').dropdown('toggle');
      }
    }
  });

  // In Bootstrap 3, tooltips close when the cursor moves over them and do not respond to the Escape key (WCAG 1.4.13).
  if ($ && $.fn.tooltip) {
    $(document).on('shown.bs.tooltip', function (event) {
      var tip = $(event.target).data('bs.tooltip');
      if (!tip || tip.mhHoverable) return;
      tip.mhHoverable = true;
      var show = tip.options.delay && tip.options.delay.show ? tip.options.delay.show : 0;
      tip.options.delay = { show: show, hide: 200 };
      tip.tip().on('mouseenter', function () {
        tip.hoverState = 'in';
        window.clearTimeout(tip.timeout);
      }).on('mouseleave', function () {
        tip.leave(tip);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      $('[aria-describedby^="tooltip"]').tooltip('hide');
      if ($.fn.popover) $('[aria-describedby^="popover"]').popover('hide');
    });
  }

  // Tables that load later via AJAX are not wrapped.
  var main = document.getElementById('main');
  var scrollers = [];

  function tableLabel(table) {
    if (table.caption && table.caption.textContent.trim()) return table.caption.textContent.trim();
    var headings = main.querySelectorAll('h1, h2, h3, h4, h5, h6');
    var label = 'Table';
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING && headings[i].textContent.trim()) {
        label = headings[i].textContent.trim();
      }
    }
    return label;
  }

  // Only a scrollable region needs keyboard focus.
  function updateScrollers() {
    for (var i = 0; i < scrollers.length; i++) {
      var box = scrollers[i];
      if (box.scrollWidth > box.clientWidth + 1) {
        box.setAttribute('tabindex', '0');
        box.setAttribute('role', 'region');
        box.setAttribute('aria-label', box.mhLabel);
      } else {
        box.removeAttribute('tabindex');
        box.removeAttribute('role');
        box.removeAttribute('aria-label');
      }
    }
  }

  if (main) {
    var tables = main.querySelectorAll('table');
    for (var t = 0; t < tables.length; t++) {
      var table = tables[t];
      if (table.parentElement.closest('table, .table-responsive, .mh-table-scroll')) continue;
      var box = document.createElement('div');
      box.className = 'mh-table-scroll';
      box.mhLabel = tableLabel(table);
      table.parentNode.insertBefore(box, table);
      box.appendChild(table);
      scrollers.push(box);
    }
    var pending = false;
    window.addEventListener('resize', function () {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(function () { pending = false; updateScrollers(); });
    });
    updateScrollers();
    window.addEventListener('load', updateScrollers);
  }

  var live = document.getElementById('mh-live');

  function announce(message) {
    if (!live) return;
    live.textContent = '';
    window.setTimeout(function () { live.textContent = message; }, 50);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      // Embedded frames and some browsers block the clipboard API
      return navigator.clipboard.writeText(text).catch(function () { return copyWithSelection(text); });
    }
    return copyWithSelection(text);
  }

  function copyWithSelection(text) {
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(area);
      if (ok) { resolve(); } else { reject(new Error('copy failed')); }
    });
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-copy-target]');
    if (!button) return;
    var source = document.querySelector(button.getAttribute('data-copy-target'));
    if (!source) return;
    copyText(source.textContent.trim()).then(function () {
      button.classList.add('is-done');
      announce('Copied to clipboard');
      window.clearTimeout(button._mhTimer);
      button._mhTimer = window.setTimeout(function () { button.classList.remove('is-done'); }, 2000);
    }, function () {
      announce('Copy failed. Please select the text and copy it manually.');
    });
  });

  function clearErrors(form) {
    var notes = form.querySelectorAll('[data-mh-error]');
    for (var i = 0; i < notes.length; i++) notes[i].parentNode.removeChild(notes[i]);
    var groups = form.querySelectorAll('.has-error');
    for (var j = 0; j < groups.length; j++) groups[j].classList.remove('has-error');
    var fields = form.querySelectorAll('[aria-invalid="true"]');
    for (var k = 0; k < fields.length; k++) {
      var field = fields[k];
      field.removeAttribute('aria-invalid');
      if (field.getAttribute('data-mh-describedby')) {
        field.setAttribute('aria-describedby', field.getAttribute('data-mh-describedby'));
      } else {
        field.removeAttribute('aria-describedby');
      }
      field.removeAttribute('data-mh-describedby');
    }
  }

  // Displays a message below the field, adds it to the field's aria-describedby, and moves focus to the field.
  function showError(field, message) {
    if (typeof field === 'string') field = document.querySelector(field);
    if (!field) {
      announce(message);
      return false;
    }
    var form = field.form || field.closest('form');
    if (form) clearErrors(form);
    var group = field.closest('.form-group') || field.parentNode;
    var note = document.createElement('p');
    note.className = 'mh-error';
    note.id = (field.id || field.name) + '_error';
    note.setAttribute('data-mh-error', '');
    note.textContent = message;
    group.classList.add('has-error');
    group.appendChild(note);
    var describedBy = field.getAttribute('aria-describedby') || '';
    field.setAttribute('data-mh-describedby', describedBy);
    field.setAttribute('aria-describedby', (describedBy + ' ' + note.id).trim());
    field.setAttribute('aria-invalid', 'true');
    var details = field.closest('details');
    if (details) details.open = true;
    field.focus();
    announce(message);
    return false;
  }

  window.madrigalForms = { error: showError, clear: clearErrors };

  // Replaces a results area's content with an error notice.
  function showResultError(target, message) {
    var area = typeof target === 'string' ? document.querySelector(target) : target;
    if (!area) {
      announce(message);
      return;
    }
    var notice = document.createElement('div');
    notice.className = 'mh-notice mh-notice--error';
    notice.setAttribute('role', 'alert');
    var text = document.createElement('p');
    text.textContent = message;
    notice.appendChild(text);
    area.innerHTML = '';
    area.appendChild(notice);
  }

  function setStatus(target, message) {
    var line = typeof target === 'string' ? document.querySelector(target) : target;
    if (line) line.textContent = message;
    announce(message);
  }

  // When a panel loads into a [data-mh-panel] area, this moves focus to its title so keyboard and screen reader users land on it.
  function watchPanels() {
    if (!window.MutationObserver) return;
    var areas = document.querySelectorAll('[data-mh-panel]');
    for (var i = 0; i < areas.length; i++) {
      new MutationObserver(function (records) {
        for (var r = 0; r < records.length; r++) {
          for (var n = 0; n < records[r].addedNodes.length; n++) {
            var node = records[r].addedNodes[n];
            if (node.nodeType !== 1) continue;
            var title = node.matches('.mh-panel__title') ? node : node.querySelector('.mh-panel__title');
            if (title) {
              title.setAttribute('tabindex', '-1');
              title.focus();
              return;
            }
          }
        }
      }).observe(areas[i], { childList: true, subtree: true });
    }
  }
  watchPanels();

  window.madrigalResults = { error: showResultError, status: setStatus };
})();
