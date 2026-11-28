/* ============================================================
   Tour Package Registration — client side (jQuery)
   Validates the form, sends it to process.php with AJAX and
   displays the styled receipt returned by the server.
   ============================================================ */

(function ($) {
  'use strict';

  var PACKAGES = {
    himalaya: { name: 'Himalayan Escape', price: 14999, emoji: '🏔️' },
    beach:    { name: 'Coastal Bliss',    price: 11999, emoji: '🌴' },
    heritage: { name: 'Heritage Trail',   price: 13499, emoji: '🏛️' },
    safari:   { name: 'Wildlife Safari',  price: 18999, emoji: '🦁' }
  };

  var ROOMS = {
    shared:  { label: 'Twin sharing', extra: 0 },
    private: { label: 'Private room', extra: 2500 },
    suite:   { label: 'Suite upgrade', extra: 5000 }
  };

  var FIELD_LABELS = {
    fullname: 'Full name', email: 'Email address', phone: 'Mobile number',
    dob: 'Date of birth', package: 'Tour package', departure: 'Departure date',
    travelers: 'Number of travellers', emergency: 'Emergency contact', terms: 'Terms'
  };

  var TAX_RATE = 0.05;
  var inr = new Intl.NumberFormat('en-IN');

  function money(value) { return '₹' + inr.format(value); }

  function todayISO() {
    var d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function dateValue(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
    var parts = iso.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (d.getFullYear() !== parts[0] || d.getMonth() !== parts[1] - 1 || d.getDate() !== parts[2]) return null;
    return d;
  }

  function calcTotal() {
    var key = $('input[name="package"]:checked').val();
    var pkg = PACKAGES[key];
    var room = ROOMS[$('#room').val()] || ROOMS.shared;
    var travelers = parseInt($('#travelers').val(), 10);
    if (isNaN(travelers) || travelers < 1) travelers = 1;
    if (!pkg) return 0;
    return Math.round((pkg.price + room.extra) * travelers * (1 + TAX_RATE));
  }

  function updateSummary() {
    var key = $('input[name="package"]:checked').val();
    var pkg = PACKAGES[key];
    var room = ROOMS[$('#room').val()] || ROOMS.shared;
    var travelers = parseInt($('#travelers').val(), 10);
    if (isNaN(travelers) || travelers < 1) travelers = 1;

    $('.package-card').each(function () {
      $(this).toggleClass('selected', $(this).find('input').is(':checked'));
    });

    $('#sumEmoji').text(pkg ? pkg.emoji : '🧳');
    $('#sumPackage').text(pkg ? pkg.name : 'No package selected');
    $('#sumMeta').text(pkg ? ($('input[name="package"]:checked').attr('data-meta') || pkg.name) : 'Choose a package to begin');
    $('#sumTravelers').text(travelers);
    $('#sumRoom').text(room.label);
    $('#sumDate').text(dateValue($('#departure').val()) ? $('#departure').val() : '—');
    $('#sumTotal').text(money(calcTotal()));
  }

  function setError(input, errorId, message) {
    if (errorId) $('#' + errorId).text(message || '');
    if (input) $(input).toggleClass('invalid', !!message);
  }

  function clearErrors() {
    $('.error').text('');
    $('.invalid').removeClass('invalid');
    $('.package-grid').removeClass('invalid');
  }

  function validate() {
    clearErrors();
    var errors = [];
    var labels = [];

    function check(id, errorId, condition, message) {
      if (!condition) {
        setError(document.getElementById(id), errorId, message);
        errors.push(document.getElementById(id));
        labels.push(FIELD_LABELS[id] || id);
      }
    }

    var name = $.trim($('#fullname').val());
    var email = $.trim($('#email').val());
    var phone = $.trim($('#phone').val()).replace(/[\s\-()]/g, '');
    if (phone.indexOf('+91') === 0) {
      phone = phone.slice(3);
    } else if (phone.length === 12 && phone.indexOf('91') === 0) {
      phone = phone.slice(2);
    } else if (phone.length === 11 && phone.indexOf('0') === 0) {
      phone = phone.slice(1);
    }
    var dob = dateValue($('#dob').val());
    var departure = dateValue($('#departure').val());
    var travelers = parseInt($('#travelers').val(), 10);
    var emergency = $.trim($('#emergency').val());

    check('fullname', 'fullnameError', name.length >= 2 && /^[\p{L} .'-]+$/u.test(name), 'Enter your full name (at least 2 characters).');
    check('email', 'emailError', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'Enter a valid email address.');
    check('phone', 'phoneError', /^[6-9]\d{9}$/.test(phone), 'Enter a valid 10-digit Indian mobile number.');

    if (!dob) {
      check('dob', 'dobError', false, 'Select your date of birth.');
    } else {
      var age = (Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
      check('dob', 'dobError', age >= 5 && age <= 100, 'Age must be between 5 and 100 years.');
    }

    if (!$('input[name="package"]:checked').length) {
      $('#packageError').text('Please choose a tour package.');
      $('.package-grid').addClass('invalid');
      errors.push($('input[name="package"]').first()[0]);
      labels.push(FIELD_LABELS.package);
    }

    if (!departure) {
      check('departure', 'departureError', false, 'Select a departure date.');
    } else {
      var today = new Date(); today.setHours(0, 0, 0, 0);
      check('departure', 'departureError', departure >= today, 'Departure must be today or a future date.');
    }

    check('travelers', 'travelersError', travelers >= 1 && travelers <= 10, 'Choose between 1 and 10 travellers.');
    check('emergency', 'emergencyError', emergency.length >= 3, 'Enter an emergency contact name and number.');
    check('terms', 'termsError', $('#terms').is(':checked'), 'Please accept the terms to continue.');

    if (errors.length) {
      var $first = $(errors[0]);
      var $target = $first.is(':visible') ? $first : $first.closest('.package-card');
      if ($target.length) {
        $target.trigger('focus');
        $('html, body').animate({ scrollTop: Math.max(0, $target.offset().top - 140) }, 300);
      }
      var summary = labels.slice(0, 4).join(', ');
      if (labels.length > 4) summary += ' and ' + (labels.length - 4) + ' more';
      showToast('Please fix: ' + summary + '.', true);
      return false;
    }
    return true;
  }

  function showToast(message, isError) {
    var $toast = $('#toast');
    $toast.text(message).toggleClass('error', !!isError).prop('hidden', false);
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(function () { $toast.prop('hidden', true); }, 4200);
  }

  function escapeHtml(value) {
    return $('<div>').text(value == null ? '' : String(value)).html();
  }

  function prettyDate(iso) {
    var d = dateValue(iso);
    if (!d) return '—';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  }

  /** Client-side receipt used by demo.html (GitHub Pages has no PHP). */
  function buildDemoReceipt() {
    var key = $('input[name="package"]:checked').val();
    var pkg = PACKAGES[key];
    var room = ROOMS[$('#room').val()] || ROOMS.shared;
    var travelers = parseInt($('#travelers').val(), 10);
    var meta = ($('input[name="package"]:checked').attr('data-meta') || '').split(' · ');
    var base = pkg.price * travelers;
    var roomCost = room.extra * travelers;
    var subtotal = base + roomCost;
    var tax = Math.round(subtotal * TAX_RATE * 100) / 100;
    var total = Math.round(subtotal + tax);
    var id = 'TPR-' + todayISO().replace(/-/g, '') + '-' + Math.random().toString(16).slice(2, 7).toUpperCase();
    var now = new Date().toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    var notes = $.trim($('#notes').val());
    var row = function (label, value) {
      return '<div class="receipt-row"><span>' + label + '</span><strong>' + value + '</strong></div>';
    };

    return '<article class="receipt">'
      + '<div class="receipt-top">'
        + '<span class="success-badge">✔ Registration confirmed</span>'
        + '<h3>Thank you, ' + escapeHtml($('#fullname').val()) + '!</h3>'
        + '<p>Your seat on the <strong>' + escapeHtml(pkg.name) + '</strong> is reserved. Keep this receipt for your records.</p>'
        + '<div class="receipt-id">Booking ID &nbsp;<strong>' + id + '</strong> &nbsp;·&nbsp; ' + escapeHtml(now) + '</div>'
      + '</div>'
      + '<div class="receipt-body"><div class="receipt-grid">'
        + '<section class="receipt-block"><h4>Traveller details</h4>'
          + row('Full name', escapeHtml($('#fullname').val()))
          + row('Email', escapeHtml($('#email').val()))
          + row('Mobile', escapeHtml($('#phone').val()))
          + row('Date of birth', prettyDate($('#dob').val()))
          + row('Gender', escapeHtml($('#gender').val()))
          + row('City & state', $.trim($('#address').val()) ? escapeHtml($('#address').val()) : '—')
          + row('Emergency contact', escapeHtml($('#emergency').val()))
        + '</section>'
        + '<section class="receipt-block"><h4>Trip details</h4>'
          + row('Package', escapeHtml(pkg.name))
          + row('Destination', escapeHtml(meta[1] || '—'))
          + row('Duration', escapeHtml(meta[0] || '—'))
          + row('Departure', prettyDate($('#departure').val()))
          + row('Travellers', String(travelers))
          + row('Accommodation', escapeHtml(room.label))
          + row('Meal preference', escapeHtml($('#meals option:selected').text()))
        + '</section>'
        + '<section class="receipt-cost"><h4>Payment summary</h4>'
          + row('Package rate (' + money(pkg.price) + ' × ' + travelers + ')', money(base))
          + row('Room upgrade', roomCost > 0 ? money(roomCost) : 'Included')
          + row('Subtotal', money(subtotal))
          + row('Taxes & fees (5%)', money(tax))
          + '<div class="receipt-total"><span>Amount payable at boarding</span><strong>' + money(total) + '</strong></div>'
        + '</section>'
        + (notes ? '<div class="receipt-note"><strong>Special requests:</strong> ' + escapeHtml(notes) + '</div>' : '')
        + '<section class="receipt-next"><h4>What happens next?</h4><ol>'
          + '<li>Our travel desk will call you within 24 hours to confirm your itinerary.</li>'
          + '<li>Complete the payment at the boarding point or online using your booking ID.</li>'
          + '<li>Carry a valid photo ID and arrive 45 minutes before departure.</li>'
        + '</ol></section>'
      + '</div></div>'
      + '<div class="receipt-footer"><span>Wanderly Travels · support@wanderly.example · +91 1800 123 4567</span>'
      + '<span>Cancellation: free up to 15 days before departure.</span></div>'
      + '</article>';
  }

  $(function () {
    var $form = $('#registrationForm');
    var $submit = $('#submitBtn');

    function showReceipt(receipt, message) {
      $form.prop('hidden', true);
      $('.summary').prop('hidden', true);
      $('#receipt-output').html(receipt);
      $('#success-panel').prop('hidden', false);
      showToast(message);
      $('html, body').animate({ scrollTop: $('#registration').offset().top - 90 }, 400);
    }

    // Sensible date limits
    $('#dob').attr('max', todayISO());
    $('#departure').attr('min', todayISO());

    updateSummary();
    $form.on('change input', updateSummary);

    // Keep package card styling working in browsers without :has() support
    $form.on('change', 'input[name="package"]', function () {
      $('.package-card').removeClass('selected');
      $(this).closest('.package-card').addClass('selected');
      $('#packageError').text('');
      $('.package-grid').removeClass('invalid');
    });

    $form.on('submit', function (e) {
      e.preventDefault();
      if (!validate()) return;

      if ($form.attr('data-mode') === 'demo') {
        showReceipt(buildDemoReceipt(), 'Demo registration confirmed! Your receipt is ready.');
        return;
      }

      $submit.prop('disabled', true).addClass('is-loading').find('.btn-label').text('Confirming…');

      $.ajax({
        url: $form.attr('action'),
        type: 'POST',
        data: $form.serialize(),
        dataType: 'json',
        timeout: 20000
      }).done(function (response) {
        if (response && response.success) {
          showReceipt(response.receipt, 'Registration confirmed! Your receipt is ready.');
        } else {
          var errs = (response && response.errors) || {};
          $.each(errs, function (field, message) {
            var id = field + 'Error';
            if ($('#' + id).length) {
              $('#' + id).text(message);
              $form.find('[name="' + field + '"]').first().addClass('invalid');
            }
          });
          var badFields = Object.keys(errs).map(function (key) { return FIELD_LABELS[key] || key; });
          showToast(badFields.length
            ? 'Please check: ' + badFields.join(', ') + '.'
            : ((response && response.message) || 'Please check the highlighted fields.'), true);
        }
      }).fail(function (xhr, status) {
        var message = status === 'timeout'
          ? 'The server took too long. Please try again.'
          : 'Could not reach the server. Make sure PHP is running.';
        showToast(message, true);
      }).always(function () {
        $submit.prop('disabled', false).removeClass('is-loading').find('.btn-label').text('Confirm Registration');
      });
    });

    $('#resetBtn').on('click', function () {
      setTimeout(function () {
        clearErrors();
        $('#dob').attr('max', todayISO());
        $('#departure').attr('min', todayISO());
        updateSummary();
      }, 0);
    });

    $('#printBtn').on('click', function () { window.print(); });

    $('#newBtn').on('click', function () {
      $form[0].reset();
      clearErrors();
      $('#success-panel').prop('hidden', true);
      $('#receipt-output').empty();
      $form.prop('hidden', false);
      $('.summary').prop('hidden', false);
      $('#departure').attr('min', todayISO());
      updateSummary();
      $('html, body').animate({ scrollTop: $('#registration').offset().top - 90 }, 350);
      $('#fullname').trigger('focus');
    });
  });
})(jQuery);
